"""Exercise the production Vision OCR CLI offline with fixture sources."""
import hashlib
import json
from pathlib import Path
import tempfile
import threading
import unittest
from unittest.mock import patch

import vision_ocr as ocr


class VisionQueueTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.dest = self.root / "docs/text"
        self.dest.mkdir(parents=True)
        self.manifest_file = self.dest / "manifest.json"
        self.manifest = {}

    def add(self, name, count=1, stale=False):
        rel = f"grade-5/science/sources/{name}.pdf"
        src = self.root / rel
        src.parent.mkdir(parents=True, exist_ok=True)
        src.write_bytes(name.encode())
        md = self.dest / f"{name}.md"
        md.write_text(ocr.render_markdown(rel, True, count, {i: "native" for i in range(1, count + 1)}))
        self.manifest[rel] = {
            "sha256": "0" * 64 if stale else hashlib.sha256(name.encode()).hexdigest(),
            "textPath": md.relative_to(self.root).as_posix(),
            "quality": "check",
            "pages": [{"page": i, "method": "native", "quality": "check", "reasons": ["sparse"]}
                      for i in range(1, count + 1)],
        }
        return rel

    def invoke(self, cli, *extra, expected_exit=None):
        self.manifest_file.write_text(json.dumps(self.manifest))
        with (patch.object(ocr, "ROOT", self.root), patch.object(ocr, "DEST", self.dest),
              patch.object(ocr, "load_policy", return_value={}),
              patch.object(ocr, "collect_upcoming_targets", return_value={}),
              patch.object(ocr.sys, "argv", ["vision_ocr.py", "--provider", "claude-cli",
                                             "--concurrency", "2", *extra]),
              patch.object(ocr, "extract_page_image",
                           side_effect=lambda path, page, **kw: (f"{path.stem}:{page}".encode(), "image/jpeg")),
              patch.object(ocr, "call_claude_cli", side_effect=cli) as request):
            if expected_exit is None:
                ocr.main()
            else:
                with self.assertRaises(SystemExit) as exit_error:
                    ocr.main()
                self.assertEqual(exit_error.exception.code, expected_exit)
        return json.loads(self.manifest_file.read_text()), request.call_count

    def test_two_sources_use_workers_in_parallel(self):
        a, b = self.add("a"), self.add("b")
        barrier = threading.Barrier(2)

        def cli(image, *_):
            barrier.wait(timeout=3)
            return "Lesson content from " + image.decode()

        result, calls = self.invoke(cli)
        self.assertEqual(calls, 2)
        for rel in (a, b):
            self.assertEqual(result[rel]["ocrPages"], [1])
            section = self.root / result[rel]["textPath"]
            self.assertIn(f"Lesson content from {Path(rel).stem}:1", section.read_text())

    def test_limit_counts_success_and_limits_in_flight_work(self):
        a, b = self.add("a"), self.add("b")
        result, calls = self.invoke(lambda *_: "Lesson content", "--limit", "1")
        self.assertEqual(calls, 1)
        self.assertEqual(result[a]["ocrPages"], [1])
        self.assertEqual(result[b], self.manifest[b])

    def test_partial_cli_failure_checkpoints_completed_source(self):
        a, b, c = self.add("a"), self.add("b"), self.add("c")
        barrier = threading.Barrier(2)

        def cli(image, *_):
            barrier.wait(timeout=3)
            if image == b"a:1":
                raise RuntimeError("provider unavailable")
            # Simulate successful work completing after the failure was observed.
            self.wait_for_error.wait(timeout=3)
            return "Lesson content"

        self.wait_for_error = threading.Event()
        original_print = print

        def watch_log(*args, **kwargs):
            if "ERROR on" in str(args[0]):
                self.wait_for_error.set()
            return original_print(*args, **kwargs)

        with patch.object(ocr, "print", watch_log, create=True):
            result, calls = self.invoke(cli, expected_exit=1)
        self.assertEqual(calls, 2)
        self.assertEqual(result[a], self.manifest[a])
        self.assertEqual(result[b]["ocrPages"], [1])
        self.assertEqual(result[c], self.manifest[c])

    def test_stale_sources_never_call_provider(self):
        a = self.add("a", stale=True)
        result, calls = self.invoke(lambda *_: "Lesson content", expected_exit=1)
        self.assertEqual(calls, 0)
        self.assertEqual(result[a], self.manifest[a])

    def test_soft_stop_drains_in_flight_work_and_checkpoints_partial_file(self):
        a = self.add("a", count=3)
        barrier = threading.Barrier(2)
        expired = threading.Event()

        def cli(*_):
            barrier.wait(timeout=3)
            expired.set()
            return "Lesson content"

        with patch.object(ocr.time, "monotonic", side_effect=lambda: 61 if expired.is_set() else 0):
            result, calls = self.invoke(cli, "--max-minutes", "1")
        self.assertEqual(calls, 2)
        self.assertEqual(result[a]["ocrPages"], [1, 2])
        self.assertEqual(result[a]["pages"][2], self.manifest[a]["pages"][2])


if __name__ == "__main__":
    unittest.main()
