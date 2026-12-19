"""Regression tests for the attachment size cap and announcement retention."""
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import sync

MIB = 1024 * 1024


class FakeResponse(io.BytesIO):
    headers = {}

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False


class SizeCapTests(unittest.TestCase):
    def test_cap_stays_below_githubs_100_mib_file_limit(self):
        self.assertEqual(sync.GITHUB_FILE_LIMIT_BYTES, 100 * MIB)
        self.assertLess(sync.MAX_PDF_BYTES, sync.GITHUB_FILE_LIMIT_BYTES)
        self.assertGreater(sync.MAX_PDF_BYTES, sync.LEGACY_SKIP_LIMIT_BYTES)

    def test_size_skip_is_final_only_for_the_cap_it_was_measured_against(self):
        self.assertFalse(sync.is_final_record({"status": "skipped_large", "sourcePath": None}))
        self.assertFalse(sync.is_final_record({"status": "skipped_large", "maxBytes": 15 * MIB}))
        self.assertTrue(sync.is_final_record({"status": "skipped_large", "maxBytes": sync.MAX_PDF_BYTES}))
        for status in ("not_pdf", "invalid_office", "invalid_doc", "invalid_png", "invalid_webp", "removed"):
            self.assertTrue(sync.is_final_record({"status": status}), status)
        self.assertFalse(sync.is_final_record({"status": "archived"}))
        self.assertFalse(sync.is_final_record(None))

    def test_legacy_size_skip_is_downloaded_after_the_cap_is_raised(self):
        body = b"%PDF-1.4 " + b"x" * 64
        manifest = {"1": {"status": "skipped_large", "sourcePath": None}}
        with tempfile.TemporaryDirectory() as tmp, \
                patch.object(sync, "ROOT", Path(tmp)), \
                patch.object(sync.urllib.request, "urlopen", return_value=FakeResponse(body)):
            rec, added = sync.archive_pdf(
                "grade-6", "social-studies", "week-09", "1",
                "https://example.invalid/big.pdf", "Lesson", manifest, {},
            )
            self.assertTrue(added, rec)
            self.assertEqual(rec["status"], "archived")
            self.assertEqual((Path(tmp) / rec["sourcePath"]).read_bytes(), body)

    def test_new_size_skip_records_the_cap_and_is_not_retried(self):
        manifest = {}
        with tempfile.TemporaryDirectory() as tmp, \
                patch.object(sync, "ROOT", Path(tmp)), \
                patch.object(sync, "MAX_PDF_BYTES", 16), \
                patch.object(sync.urllib.request, "urlopen", return_value=FakeResponse(b"%PDF" + b"x" * 40)):
            rec, added = sync.archive_pdf("grade-6", "science", "general", "2",
                                          "https://example.invalid/2.pdf", "Binder", manifest, {})
            self.assertFalse(added)
            self.assertEqual(rec["maxBytes"], 16)
            self.assertTrue(sync.is_final_record(rec))
            with patch.object(sync.urllib.request, "urlopen", side_effect=AssertionError("re-downloaded")):
                again, _ = sync.archive_pdf("grade-6", "science", "general", "2",
                                            "https://example.invalid/2.pdf", "Binder", manifest, {})
            self.assertIs(again, rec)

    def test_summary_heading_uses_the_current_cap(self):
        md = sync.build_summary_md({
            "grade-6": {"announcements": [], "courses": [{"title": "Science", "items": [
                {"title": "Binder", "pdfStatus": "skipped_large"}]}]},
            "grade-5": {"announcements": [], "courses": []},
        })
        self.assertIn(f">{sync.MAX_PDF_BYTES // MIB} MB", md)
        self.assertNotIn(">15 MB", md)


class AnnouncementRetentionTests(unittest.TestCase):
    def test_merge_keeps_old_posts_and_prefers_the_fresh_copy(self):
        previous = [
            {"id": "old", "title": "Week 1 homework", "publishedAt": "2026-10-01T08:00:00Z"},
            {"id": "both", "title": "Stale title", "publishedAt": "2026-12-01T08:00:00Z"},
        ]
        fresh = [
            {"id": "new", "title": "Week 13", "publishedAt": "2026-12-18T08:00:00Z"},
            {"id": "both", "title": "Edited title", "publishedAt": "2026-12-01T08:00:00Z"},
        ]
        merged = sync.merge_announcements(fresh, previous)
        self.assertEqual([a["id"] for a in merged], ["new", "both", "old"])
        self.assertEqual(merged[1]["title"], "Edited title")
        self.assertEqual(sync.merge_announcements(fresh, None), sorted(fresh, key=lambda a: a["publishedAt"], reverse=True))

    def test_corrupt_previous_updates_fail_loudly(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "grade-5").mkdir()
            with patch.object(sync, "ROOT", root):
                self.assertEqual(sync.load_previous_updates("grade-5"), {})
                (root / "grade-5" / "updates.json").write_text("[]", encoding="utf-8")
                with self.assertRaises(ValueError):
                    sync.load_previous_updates("grade-5")
                (root / "grade-5" / "updates.json").write_text("{bad", encoding="utf-8")
                with self.assertRaises(ValueError):
                    sync.load_previous_updates("grade-5")

    def test_sync_run_keeps_announcements_that_left_the_15_post_window(self):
        old = {"id": "ann-old", "course": "prim6 G Arabic", "subject": "arabic",
               "title": "Text-only homework note", "description": "Pages 10-12",
               "publishedAt": "2026-10-08T09:00:00Z", "attachments": []}
        fresh = [{"id": "ann-new", "course": "prim6 G Arabic", "subject": "arabic",
                  "title": "Revision", "description": "", "publishedAt": "2026-12-18T09:00:00Z",
                  "attachments": []}]

        def fake_courses(_client, sid):
            if sid == sync.STUDENTS["grade-6"]:
                return [{"id": "c-ar-6", "title": "prim6 G Arabic"}]
            return []

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "grade-5").mkdir()
            (root / "grade-6").mkdir()
            (root / "grade-6" / "updates.json").write_text(json.dumps({
                "grade": "grade-6", "academicYear": "2026-2027",
                "announcements": [old],
                "courses": [{"id": "c-ar-6", "title": "prim6 G Arabic", "classAnnouncements": [old], "items": []}],
                "syncedAt": "2026-12-17T00:00:00Z",
            }), encoding="utf-8")
            with patch.object(sync, "ROOT", root), \
                    patch.object(sync, "ToddleClient", return_value=object()), \
                    patch.object(sync, "load_tracked_paths", return_value=set()), \
                    patch.object(sync, "fetch_courses", side_effect=fake_courses), \
                    patch.object(sync, "fetch_class_announcements", return_value=[dict(a) for a in fresh]), \
                    patch.object(sync, "fetch_course_plan", return_value=[]):
                sync.main()
            updates = json.loads((root / "grade-6" / "updates.json").read_text(encoding="utf-8"))
        self.assertEqual([a["id"] for a in updates["announcements"]], ["ann-new", "ann-old"])
        self.assertEqual(updates["announcements"][1]["description"], "Pages 10-12")
        self.assertEqual([a["id"] for a in updates["courses"][0]["classAnnouncements"]], ["ann-new", "ann-old"])


if __name__ == "__main__":
    unittest.main()
