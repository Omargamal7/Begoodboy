"""Exercise the production Vision OCR CLI offline with fixture sources."""
import hashlib
import io
from contextlib import redirect_stdout
import json
from pathlib import Path
import tempfile
import threading
import unittest
from unittest.mock import patch

import vision_ocr as ocr
import extract


class VisionQueueTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.dest = self.root / "docs/text"
        self.dest.mkdir(parents=True)
        self.manifest_file = self.dest / "manifest.json"
        self.manifest = {}

    def add(self, name, count=1, stale=False, grade="grade-5", subject="science"):
        rel = f"{grade}/{subject}/sources/{name}.pdf"
        src = self.root / rel
        src.parent.mkdir(parents=True, exist_ok=True)
        src.write_bytes(name.encode())
        md = src.with_name(src.name + ".md")
        md.write_text(ocr.render_markdown(rel, True, count, {i: "native" for i in range(1, count + 1)}))
        self.manifest[rel] = {
            "sha256": "0" * 64 if stale else hashlib.sha256(name.encode()).hexdigest(),
            "textPath": md.relative_to(self.root).as_posix(),
            "quality": "check",
            "pages": [{"page": i, "method": "native", "quality": "check", "reasons": ["sparse"]}
                      for i in range(1, count + 1)],
        }
        return rel

    def invoke(self, cli, *extra, expected_exit=None, policy=None):
        self.manifest_file.write_text(json.dumps(self.manifest))
        with (patch.object(ocr, "ROOT", self.root), patch.object(ocr, "DEST", self.dest),
              patch.object(extract, "ROOT", self.root), patch.object(extract, "DEST", self.dest),
              patch.object(ocr, "load_policy", return_value=policy or {}),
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

    def test_deferred_sources_only_reenter_queue_on_exact_request(self):
        first, second, other = (self.add(x) for x in ("one", "two", "other"))
        policy = {"deferredSources": {first: "Deferred", second: "Deferred"}}
        for options, queued, deferred in (
            ((), 1, 2),
            (("--force",), 1, 2),
            (("--source", "one.pdf"), 0, 1),
            (("--source", first), 1, 0),
        ):
            with self.subTest(options=options):
                out = io.StringIO()
                with redirect_stdout(out):
                    result, calls = self.invoke(None, "--dry-run", *options, policy=policy)
                self.assertIn(f"deferred={deferred}", out.getvalue())
                if queued:
                    self.assertIn(f"Queued: {queued} files, {queued} pages", out.getvalue())
                else:
                    self.assertNotIn("Queued: 1 files", out.getvalue())
                self.assertEqual(calls, 0)
                self.assertEqual(result, self.manifest)

    def review_policy(self, rel, *, source_sha=None, text="native"):
        return {"sourceReviewedPages": {rel: {
            "sourceSha256": source_sha or self.manifest[rel]["sha256"],
            "pageTextSha256": {"1": hashlib.sha256(text.encode()).hexdigest()},
        }}}

    def test_source_reviewed_page_survives_even_targeted_force(self):
        rel = self.add("a", count=2)
        result, calls = self.invoke(lambda *_: "New transcription", "--source", rel,
                                    "--pages", "1-2", "--force", "--no-image-check",
                                    policy=self.review_policy(rel))
        self.assertEqual(calls, 1)
        self.assertEqual(result[rel]["ocrPages"], [2])
        sections = ocr.parse_sections(self.root / result[rel]["textPath"])
        self.assertEqual(sections[1], "native")
        self.assertEqual(sections[2], "New transcription")
        self.assertEqual(result[rel]["pages"][0], self.manifest[rel]["pages"][0])

    def test_changed_review_pin_fails_closed(self):
        rel = self.add("a")
        md = self.root / self.manifest[rel]["textPath"]
        before = md.read_bytes()
        for policy in (self.review_policy(rel, source_sha="f" * 64),
                       self.review_policy(rel, text="previous corrected text")):
            with self.subTest(policy=policy):
                result, calls = self.invoke(lambda *_: "Fresh transcription",
                                            "--no-image-check", policy=policy, expected_exit=1)
                self.assertEqual(calls, 0)
                self.assertEqual(result[rel], self.manifest[rel])
                self.assertEqual(md.read_bytes(), before)

    def test_reviewed_non_arabic_pages_survive_targeted_force_with_unresolved_neighbor(self):
        for grade, subject, provenance in (
                ("grade-5", "science", {"ocrStatus": "source-reviewed"}),
                ("grade-6", "mathematics", {"verifiedBy": "image"}),
                ("grade-6", "english", {"reasons": ["direct-visual-transcription"]}),
                ("grade-5", "social-studies", {"reasons": ["listed-corrections-applied"]}),
        ):
            with self.subTest(grade=grade, subject=subject, provenance=provenance):
                rel = self.add(f"review-{subject}", count=2, grade=grade, subject=subject)
                page = self.manifest[rel]["pages"][0]
                page.update(method="vision-llm", quality="ok", **provenance)
                md = self.root / self.manifest[rel]["textPath"]
                md.write_text(md.read_text().replace("\n\n## PDF page 1", "\n\nReviewed note.\n\n## PDF page 1", 1))
                result, calls = self.invoke(lambda *_: "Fresh transcription",
                                            "--source", rel, "--pages", "1-2", "--force",
                                            "--no-image-check", policy=self.review_policy(rel))
                self.assertEqual(calls, 1)
                self.assertEqual(result[rel]["pages"][0], page)
                self.assertEqual(ocr.parse_sections(md)[1], "native")
                self.assertEqual(ocr.parse_sections(md)[2], "Fresh transcription")
                self.assertIn("Reviewed note.", md.read_text())

    def test_explicit_review_without_pin_does_not_run_ocr(self):
        rel = self.add("manual", grade="grade-6", subject="english")
        self.manifest[rel]["pages"][0].update(ocrStatus="source-reviewed", quality="check")
        result, calls = self.invoke(lambda *_: "Replacement", "--force", expected_exit=1)
        self.assertEqual(calls, 0)
        self.assertEqual(result[rel], self.manifest[rel])

    def test_review_only_can_compare_pinned_text_without_replacing_it(self):
        rel = self.add("review", grade="grade-6", subject="science")
        self.manifest[rel]["pages"][0].update(method="vision-llm", quality="ok", ocrStatus="verified")
        md = self.root / self.manifest[rel]["textPath"]
        original = md.read_bytes()
        def compare(image, mime, model, transcription=None):
            self.assertEqual(transcription, "native")
            return "NONE"
        result, calls = self.invoke(compare, "--source", rel, "--pages", "1", "--force",
                                    "--check-only", policy=self.review_policy(rel))
        self.assertEqual(calls, 1)
        self.assertEqual(md.read_bytes(), original)
        self.assertEqual(result[rel]["pages"][0]["imageCheck"]["result"], "none")

    def test_checkpoint_refuses_intervening_review_edit(self):
        rel = self.add("racing", count=2)
        policy = self.review_policy(rel)
        md = self.root / self.manifest[rel]["textPath"]
        def cli(*_):
            md.write_text(md.read_text().replace("native", "New human correction", 1))
            return "Fresh transcription"
        with self.assertRaisesRegex(ValueError, "Reviewed transcription protected"):
            self.invoke(cli, "--force", "--no-image-check", policy=policy)
        self.assertEqual(ocr.parse_sections(md)[1], "New human correction")
        self.assertEqual(ocr.parse_sections(md)[2], "native")
        self.assertEqual(json.loads(self.manifest_file.read_text())[rel], self.manifest[rel])

    def test_stale_materialized_source_is_not_hidden_by_review_pin(self):
        rel = self.add("a")
        policy = self.review_policy(rel)
        (self.root / rel).write_bytes(b"new PDF")
        result, calls = self.invoke(lambda *_: "New transcription",
                                    policy=policy, expected_exit=1)
        self.assertEqual(calls, 0)
        self.assertEqual(result[rel], self.manifest[rel])

    def test_repository_reviewed_transcripts_stay_out_of_the_queue(self):
        """Every explicit review and existing pin must match source and text."""
        manifest = json.loads((ocr.DEST / "manifest.json").read_text(encoding="utf-8"))
        policy = ocr.load_policy()
        for rel in policy.get("sourceReviewedPages", {}):
            self.assertIn(rel, manifest, "Reviewed source needs explicit reconciliation")
        for rel, record in manifest.items():
            with self.subTest(source=rel):
                claimed = extract.review_claims(policy, rel, record)
                self.assertEqual(ocr.source_reviewed_pages(policy, rel, record), claimed)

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


    PAGE_TEXT = "This lesson explains how green plants make their own food using sunlight, water and air."

    def test_targeted_force_replays_verified_pages_and_keeps_clipped_flag(self):
        source = self.add("pilot", count=3)
        one, two, three = self.manifest[source]["pages"]
        one.update(method="vision-llm", quality="ok", ocrStatus="verified", reasons=[])
        two.update(method="vision-llm", ocrStatus="needs-review", reasons=["source-text-clipped"])
        three.update(quality="ok", reasons=[])
        def cli(image, mime, model, transcription=None):
            return self.PAGE_TEXT if transcription is None else "NONE"
        result, count = self.invoke(cli, "--source", source, "--pages", "1-3", "--force")
        self.assertEqual(count, 4)
        self.assertEqual(result[source]["ocrPages"], [1, 2])
        self.assertEqual(result[source]["pages"][1]["ocrStatus"], "needs-review")
        self.assertIn("source-text-clipped", result[source]["pages"][1]["reasons"])
        for args in (("--force",), ("--force", "--source", source),
                     ("--force", "--source", "pilot.pdf", "--pages", "1"), ("--pages", "1")):
            with self.subTest(args=args):
                result, _ = self.invoke(cli, *args)
                self.assertEqual(result[source]["pages"][0], one)

    def test_image_check_none_promotes_page_to_verified(self):
        a = self.add("a")
        calls = []

        def cli(image, mime, model, transcription=None):
            calls.append(transcription)
            return self.PAGE_TEXT if transcription is None else "NONE"

        result, count = self.invoke(cli)
        self.assertEqual(count, 2)
        self.assertEqual(calls, [None, self.PAGE_TEXT])
        page = result[a]["pages"][0]
        self.assertEqual(page["ocrStatus"], "verified")
        self.assertEqual(page["imageCheck"], {"engine": "claude-cli", "model": "sonnet", "result": "none", "differences": []})

    def test_image_check_differences_keep_page_in_review(self):
        a = self.add("a")
        diff = "line 1 / plants | plants | plant | letter"

        def cli(image, mime, model, transcription=None):
            return self.PAGE_TEXT if transcription is None else diff

        result, _ = self.invoke(cli)
        page = result[a]["pages"][0]
        self.assertEqual(page["ocrStatus"], "needs-review")
        self.assertEqual(page["quality"], "check")
        self.assertIn("image-diff", page["reasons"])
        self.assertEqual(page["imageCheck"]["differences"], [diff])

    def test_image_check_error_is_reported_and_page_not_verified(self):
        a = self.add("a")

        def cli(image, mime, model, transcription=None):
            if transcription is not None:
                raise RuntimeError("quota")
            return self.PAGE_TEXT

        result, _ = self.invoke(cli, expected_exit=1)
        page = result[a]["pages"][0]
        self.assertEqual(page["ocrStatus"], "needs-review")
        self.assertIn("image-check-error", page["reasons"])
        self.assertNotIn("imageCheck", page)

    def test_no_image_check_keeps_shape_only_promotion(self):
        a = self.add("a")
        result, count = self.invoke(lambda *_: self.PAGE_TEXT, "--no-image-check")
        self.assertEqual(count, 1)
        self.assertEqual(result[a]["pages"][0]["ocrStatus"], "verified")
        self.assertNotIn("imageCheck", result[a]["pages"][0])

    def test_check_only_rechecks_verified_pages_without_retranscribing(self):
        a = self.add("a", count=2)
        md = self.root / self.manifest[a]["textPath"]
        md.write_text(ocr.render_markdown(a, True, 2, {1: self.PAGE_TEXT, 2: self.PAGE_TEXT}))
        for page in self.manifest[a]["pages"]:
            page.update(method="vision-llm", engine="claude-cli", model="haiku", quality="ok",
                        ocrStatus="verified", reasons=[])
        self.manifest[a]["pages"][1]["ocrStatus"] = "needs-review"
        seen = []

        def cli(image, mime, model, transcription=None):
            self.assertIsNotNone(transcription)
            seen.append((image, model))
            return "p1 / food | food | foods | letter"

        result, count = self.invoke(cli, "--check-only")
        self.assertEqual(count, 1)
        self.assertEqual(seen, [(b"a:1", "haiku")])
        first, second = result[a]["pages"]
        self.assertEqual(first["ocrStatus"], "needs-review")
        self.assertEqual(first["reasons"], ["image-diff", "verify-ocr"])
        self.assertEqual(second, self.manifest[a]["pages"][1])
        self.assertIn(self.PAGE_TEXT, md.read_text())

    def test_school_dialogue_is_not_a_model_refusal(self):
        passages = [
            "Now, I can't find it.",
            "I can't wait until summer.",
            "I cannot swim.",
            "I'm unable to read without my glasses.",
            "I apologize, but I was late.",
            "My friend said, ‘I can’t go.’",
        ]
        for passage in passages:
            with self.subTest(passage=passage):
                self.assertEqual(ocr.validate_ocr_output(passage, "english"), (True, []))
        batch = "=== PAGE 86 ===\n" + passages[0] + "\n=== PAGE 87 ===\n" + passages[1]
        self.assertEqual(ocr.split_batch(batch, [86, 87]),
                         {86: passages[0], 87: passages[1]})

    def test_model_refusal_remains_rejected(self):
        refusals = [
            "I cannot transcribe this page.",
            "I can't read the attached image.",
            "Unable to read this document.",
            "As an AI language model, I am unable to access the provided image.",
            "I apologize, but I cannot provide a transcription.",
            "I'm sorry, but I can’t fulfill this request.",
            "I'm sorry, but I can't provide the full copyrighted text.",
            "I cannot reproduce this copyrighted passage.",
            "I’m unable to provide the requested transcription.",
        ]
        for refusal in refusals:
            with self.subTest(refusal=refusal):
                self.assertEqual(ocr.validate_ocr_output(refusal, "english"),
                                 (False, ["refusal-boilerplate"]))
                batch = "=== PAGE 1 ===\nSchool dialogue\n=== PAGE 2 ===\n" + refusal
                self.assertIsNone(ocr.split_batch(batch, [1, 2]))

    def test_structured_provider_refusal_is_not_accepted(self):
        gemini = {"candidates": [{"finishReason": "SAFETY",
                                  "content": {"parts": [{"text": "partial text"}]}}]}
        claude = {"stop_reason": "refusal", "content": [{"type": "text", "text": "partial text"}]}
        for caller, response in ((ocr.call_gemini, gemini), (ocr.call_claude, claude)):
            with self.subTest(caller=caller), patch.object(ocr, "_post_json_with_retry",
                                                        return_value=response):
                with self.assertRaises(RuntimeError):
                    caller(b"image", "image/png", "test-model", "test-key")
        with self.assertRaises(RuntimeError):
            ocr.parse_cli_result(json.dumps({"type": "result", "subtype": "error",
                                            "is_error": True, "result": "partial text"}))

    def test_cli_accepts_single_object_or_one_terminal_result(self):
        ok = {"type": "result", "subtype": "success", "is_error": False, "result": "page text"}
        event = {"type": "assistant", "result": "never copy this"}
        for reply in (ok, [event, ok]):
            self.assertEqual(ocr.parse_cli_result(json.dumps(reply)), "page text")
        for reply in ([], [event], [ok, event], [ok, ok], [None, ok],
                      [event, dict(ok, is_error=True)], [dict(ok, result="")],
                      dict(ok, subtype="error"), [dict(ok, result=12)]):
            with self.subTest(reply=reply), self.assertRaises(RuntimeError):
                ocr.parse_cli_result(json.dumps(reply))
        with self.assertRaises(RuntimeError):
            ocr.parse_cli_result("not JSON")

    def test_batched_transcription_respects_limit_and_checks_each_image(self):
        a = self.add("a", 5)
        b = self.add("b")
        seen = []
        def review(image, mime, model, transcription=None):
            seen.append((image, transcription))
            return "NONE"
        def batch(images, model):
            return "\n".join(f"=== PAGE {n} ===\n{self.PAGE_TEXT} {n}" for n in images)
        with patch.object(ocr, "_transcribe_batch", side_effect=batch) as send:
            result, calls = self.invoke(review, "--batch-size", "4", "--limit", "3")
        self.assertEqual(send.call_count, 1)
        self.assertEqual(calls, 3)
        self.assertEqual(seen, [(f"a:{n}".encode(), f"{self.PAGE_TEXT} {n}") for n in (1, 2, 3)])
        self.assertEqual(result[a]["ocrPages"], [1, 2, 3])
        self.assertEqual(result[b], self.manifest[b])

    def test_rejects_uncertain_boundaries_and_falls_back_to_single_pages(self):
        a = self.add("a", 2)
        for broken in ("no markers", "=== PAGE 1 ===\nx", "=== PAGE 1 ===\nx\n=== PAGE 1 ===\ny",
                       "=== PAGE 2 ===\nx\n=== PAGE 1 ===\ny", "=== PAGE 1 ===\n=== PAGE 2 ===\ny",
                       "=== PAGE 1 ===\nx\n=== PAGE 2 ===\ny\n=== PAGE 3 ===\nz"):
            self.assertIsNone(ocr.split_batch(broken, [1, 2]))
        with patch.object(ocr, "_transcribe_batch", return_value="mixed output"):
            result, calls = self.invoke(lambda img, *_: img.decode(), "--batch-size", "2")
        self.assertEqual(calls, 2)
        self.assertEqual(ocr.parse_sections(self.root / result[a]["textPath"]), {1: "a:1", 2: "a:2"})

    def test_batch_quota_error_never_fans_out_to_retries(self):
        a = self.add("a", 2)
        with patch.object(ocr, "_transcribe_batch", side_effect=RuntimeError("quota")):
            result, calls = self.invoke(lambda *_: "unexpected", "--batch-size", "2", expected_exit=1)
        self.assertEqual(calls, 0)
        self.assertEqual(result[a], self.manifest[a])

    def test_batch_fallback_keeps_success_and_retries_only_pending_pages(self):
        a = self.add("a", 3)
        def single(img, *_):
            if img == b"a:2":
                raise RuntimeError("quota")
            return img.decode()
        with patch.object(ocr, "_transcribe_batch", return_value="bad boundary"):
            result, count = self.invoke(single, "--batch-size", "3", expected_exit=1)
        self.assertEqual(count, 2)
        self.assertEqual(result[a]["ocrPages"], [1])
        self.manifest = result
        resumed, count = self.invoke(lambda img, *_: img.decode())
        self.assertEqual(count, 2)
        self.assertEqual(resumed[a]["ocrPages"], [1, 2, 3])

    def test_multisource_batches_do_not_mix_documents(self):
        self.add("a", 2)
        self.add("b", 2)
        def batch(images, model):
            self.assertEqual(len({img.split(b":")[0] for img in images.values()}), 1)
            return "\n".join(f"=== PAGE {n} ===\n{img.decode()}" for n, img in images.items())
        with patch.object(ocr, "_transcribe_batch", side_effect=batch) as send:
            result, count = self.invoke(lambda *_: "unexpected", "--batch-size", "4")
        self.assertEqual(send.call_count, 2)
        self.assertEqual(count, 0)
        for source, rec in result.items():
            self.assertEqual(ocr.parse_sections(self.root / rec["textPath"])[2], Path(source).stem + ":2")

    def test_full_review_survives_summary_limits(self):
        source = self.add("long")
        lines = [f"line {n} | old | new | mark" for n in range(45)] + ["x" * 350]
        def cli(image, mime, model, transcription=None):
            return self.PAGE_TEXT if transcription is None else "\n".join(lines)
        with tempfile.TemporaryDirectory() as folder:
            result, calls = self.invoke(cli, "--review-dir", folder)
            self.assertEqual(calls, 2)
            page = result[source]["pages"][0]
            self.assertEqual(page["ocrStatus"], "needs-review")
            summary = page["imageCheck"]
            self.assertTrue(summary["truncated"])
            self.assertEqual(summary["reportLineCount"], len(lines))
            self.assertEqual(summary["differences"], lines[:40])
            file, = Path(folder).glob("*.json")
            report = json.loads(file.read_text())
            self.assertEqual(report["differences"], lines)
            self.assertEqual(report["source"], source)
            self.assertEqual(report["sha256"], result[source]["sha256"])

    def test_review_summary_marks_long_lines_and_accepts_exact_limit(self):
        check = dict(engine="claude-cli", model="sonnet", result="differences", differences=["x" * 301])
        summary = ocr.manifest_image_check(check)
        self.assertTrue(summary["truncated"])
        self.assertEqual(summary["differences"], ["x" * 300])
        check["differences"] = ["ok"] * 40
        self.assertEqual(ocr.manifest_image_check(check), check)
        self.add("unsafe")
        _, calls = self.invoke(lambda *_: "unused", "--review-dir", str(self.dest), expected_exit=2)
        self.assertEqual(calls, 0)

    def test_parse_image_check(self):
        self.assertEqual(ocr.parse_image_check("NONE"), ("none", []))
        self.assertEqual(ocr.parse_image_check("```\nNONE.\n```"), ("none", []))
        result, diffs = ocr.parse_image_check("| a | b |\n|---|---|\nl2 / w | x | y | mark\n")
        self.assertEqual(result, "differences")
        self.assertEqual(diffs, ["| a | b |", "l2 / w | x | y | mark"])
        with self.assertRaises(RuntimeError):
            ocr.parse_image_check("  ")

    def test_prompts_carry_harakat_rule_and_part_c(self):
        self.assertIn("copy only the diacritics you can see printed", ocr.OCR_PROMPT)
        self.assertIn("If there are no differences, write NONE.", ocr.image_check_prompt("x"))


if __name__ == "__main__":
    unittest.main()
