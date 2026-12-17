"""Regression tests for sparse source provenance without cloud OCR or system tools."""
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
from zipfile import ZipFile

from science_benchmark import render_summary


class SparseCacheTest(unittest.TestCase):
    source = "grade-5/arabic/sources/sample.docx"
    extracted = "docs/text/grade-5/arabic/sample.docx.md"

    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        tools = self.root / "tools/text"
        tools.mkdir(parents=True)
        for script in ("extract.py", "arabic_qa.py", "validate_extraction.py", "vision_ocr.py"):
            shutil.copyfile(Path(__file__).with_name(script), tools / script)
        toddle = self.root / "tools/toddle"
        toddle.mkdir()
        shutil.copyfile(Path(__file__).parents[1] / "toddle/refresh-rebased-text.sh",
                        toddle / "refresh-rebased-text.sh")
        overrides = self.root / "docs/indexes/overrides.json"
        overrides.parent.mkdir(parents=True)
        overrides.write_text('{"grade-5":[],"grade-6":[]}')
        (self.root / self.source).parent.mkdir(parents=True)
        self.git("init", "-q")
        self.git("config", "user.name", "Fixture")
        self.git("config", "user.email", "fixture@example.invalid")
        self.set_source("Original text")
        self.git("add", ".")
        self.git("commit", "-qm", "Original source")

    def cmd(self, *args, check=True):
        return subprocess.run(args, cwd=self.root, capture_output=True, text=True, check=check)

    def git(self, *args):
        return self.cmd("git", *args)

    def run_script(self, name, *args, check=True):
        return self.cmd(sys.executable, "-B", f"tools/text/{name}.py", *args, check=check)

    def set_source(self, text):
        with ZipFile(self.root / self.source, "w") as docx:
            docx.writestr("word/document.xml", f'<document xmlns:w="urn:test"><w:t>{text}</w:t></document>')

    def cache(self):
        self.run_script("extract")
        path = self.root / "docs/text/manifest.json"
        return path, json.loads(path.read_text())

    def sparsify(self):
        self.git("sparse-checkout", "set", "--no-cone", "/*", "!/grade-5/*/sources/")
        self.assertFalse((self.root / self.source).exists())

    def test_missed_update_is_detected_without_a_push_baseline(self):
        self.cache()
        self.set_source("Updated text")
        self.git("add", self.source)
        self.git("commit", "-qm", "Updated source without regenerating text")
        self.sparsify()

        self.assertNotEqual(self.run_script("validate_extraction", check=False).returncode, 0)
        self.assertEqual(self.run_script("extract", "--needs-tools").stdout.strip(), "true")
        self.cache()
        self.assertIn("Updated text", (self.root / self.extracted).read_text())
        self.run_script("validate_extraction")

        self.sparsify()
        self.assertEqual(self.run_script("extract", "--needs-tools").stdout.strip(), "false")
        self.assertIn("1 sparse-reused", self.run_script("extract").stdout)
        self.run_script("validate_extraction")
        self.assertFalse((self.root / self.source).exists())

    def test_staged_attachments_survive_sparse_extraction(self):
        other = "grade-6/english/sources/unchanged.docx"
        new = "grade-5/arabic/sources/new attachment.docx"
        (self.root / other).parent.mkdir(parents=True)
        shutil.copyfile(self.root / self.source, self.root / other)
        for grade in ("grade-5", "grade-6"):
            (self.root / grade / "updates.json").write_text("[]")
        self.git("add", "grade-5", "grade-6")
        self.cache()
        self.git("add", "docs/text")
        self.git("commit", "-qm", "Baseline with cached sources")
        self.git("sparse-checkout", "set", "--no-cone", "/tools/", "/docs/text/manifest.json", "/grade-*/updates.json")
        (self.root / self.source).parent.mkdir(parents=True, exist_ok=True)
        self.set_source("New attachment")
        shutil.copyfile(self.root / self.source, self.root / new)
        self.set_source("Replacement text")
        self.git("add", "--sparse", "--", "grade-5", "grade-6")
        expected = self.git("write-tree").stdout
        self.git("sparse-checkout", "set", "--no-cone", "/*", "!/grade-*/**/sources/")
        for source in (self.source, new, other):
            self.assertFalse((self.root / source).exists())
        _, records = self.cache()
        self.assertEqual(self.git("write-tree").stdout, expected)
        self.assertIn("Replacement text", (self.root / self.extracted).read_text())
        self.assertIn("New attachment", (self.root / records[new]["textPath"]).read_text())
        self.assertFalse((self.root / other).exists())
        self.run_script("validate_extraction")

    def test_toddle_refreshes_text_after_a_conflict_free_rebase(self):
        self.cache()
        self.git("add", "docs/text")
        self.git("commit", "-qm", "Baseline generated text")
        before = self.git("rev-parse", "HEAD").stdout.strip()
        self.git("switch", "-qc", "upstream-replacement")
        self.set_source("Upstream replacement")
        self.git("add", self.source)
        self.git("commit", "-qm", "Replace original source")
        self.git("switch", "-qc", "toddle-sync", before)
        new_source = self.root / "grade-5/arabic/sources/new-attachment.docx"
        shutil.copyfile(self.root / self.source, new_source)
        self.git("add", "grade-5")
        self.cache()
        self.git("add", "docs/text")
        self.git("commit", "-qm", "Sync new attachment and text")
        self.assertEqual(self.cmd("bash", "tools/toddle/refresh-rebased-text.sh", before).stdout, "")
        self.git("rebase", "upstream-replacement")
        self.assertNotEqual(self.run_script("validate_extraction", check=False).returncode, 0)
        refresh = self.cmd("bash", "tools/toddle/refresh-rebased-text.sh", before)
        self.assertIn("refreshing before publication", refresh.stdout)
        self.run_script("validate_extraction")
        self.assertIn("Upstream replacement", (self.root / self.extracted).read_text())

    def test_vision_ocr_rejects_stale_material_before_rendering(self):
        source = "grade-5/arabic/sources/sample.png"
        png = self.root / source
        png.write_bytes(b"original fixture image")
        self.git("add", source)
        self.git("commit", "-qm", "Add image source")
        self.cache()
        png.write_bytes(b"changed fixture image")
        self.git("add", source)
        self.git("commit", "-qm", "Update image without regenerating text")
        self.sparsify()

        result = self.run_script("vision_ocr", "--provider", "claude-cli", "--source", source,
                                 "--force", check=False)
        self.assertEqual(result.returncode, 1, result.stderr)
        self.assertIn("stale text manifest", result.stderr)
        self.assertIn("processed=0 pages", result.stdout)

    def test_legacy_entry_and_dirty_worktree_never_bless_stale_text(self):
        manifest, entries = self.cache()
        self.assertIn("sourceBlob", entries[self.source])
        entries[self.source].pop("sourceBlob")
        manifest.write_text(json.dumps(entries))
        self.sparsify()
        self.assertEqual(self.run_script("extract", "--needs-tools").stdout.strip(), "true")
        self.cache()

        self.set_source("Uncommitted text")
        _, entries = self.cache()
        self.assertNotIn("sourceBlob", entries[self.source])
        self.git("restore", "--ignore-skip-worktree-bits", self.source)
        self.sparsify()
        self.assertNotEqual(self.run_script("validate_extraction", check=False).returncode, 0)
        self.cache()
        self.assertIn("Original text", (self.root / self.extracted).read_text())


class BenchmarkSummaryTest(unittest.TestCase):
    def test_total_failure_still_gets_a_summary_row(self):
        summary = render_summary([{"engines": {}, "errors": {"docling": "RuntimeError"}}])
        self.assertIn("| docling | 0 | 1 | 0 | 0 | 0.0 |", summary)


if __name__ == "__main__":
    unittest.main()
