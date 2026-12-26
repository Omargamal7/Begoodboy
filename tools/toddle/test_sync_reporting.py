"""Regression tests: the sync reports what it does not save, saves JPEGs and
does not read the English word "may" as the month of May."""
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import sync


class FakeResponse(io.BytesIO):
    headers = {}

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False


class FakeClient:
    def __init__(self, data):
        self.data = data

    def gql(self, op_name, variables):
        return self.data[op_name]


class MonthBucketTests(unittest.TestCase):
    def test_may_as_a_verb_is_not_the_month(self):
        for title in ("Students may bring calculators", "May I remind you of the trip", "Mein Haus mai"):
            self.assertEqual(sync.detect_temporal_bucket(title), "", title)

    def test_real_month_mentions_still_bucket(self):
        cases = {
            "May 2027 revision": "revision-2027-05",
            "Primary 5 May": "revision-2027-05",
            "Revision for March test": "revision-2027-03",
            "March Monthly Test": "revision-2027-03",
            "Test im Mai": "revision-2027-05",
            "May": "revision-2027-05",
            "Primary 5 November": "revision-2026-11",
            "مراجعة شهر مايو": "revision-2027-05",
        }
        for title, bucket in cases.items():
            self.assertEqual(sync.detect_temporal_bucket(title), bucket, title)


class JpegTests(unittest.TestCase):
    def test_jpeg_mime_and_extension_are_saved(self):
        self.assertEqual(sync.detect_ext("image/jpeg", "crossword", ""), ".jpg")
        self.assertEqual(sync.detect_ext("", "crossword.JPEG", ""), ".jpeg")
        body = b"\xff\xd8\xff\xe0" + b"x" * 32
        manifest = {}
        with tempfile.TemporaryDirectory() as tmp, \
                patch.object(sync, "ROOT", Path(tmp)), \
                patch.object(sync.urllib.request, "urlopen", return_value=FakeResponse(body)):
            rec, added = sync.archive_pdf("grade-6", "mathematics", "week-01", "9",
                                          "https://example.invalid/c.jpg", "Crosswords", manifest, {}, ext=".jpg")
            self.assertTrue(added, rec)
            self.assertTrue(rec["sourcePath"].endswith(".jpg"))
            self.assertEqual((Path(tmp) / rec["sourcePath"]).read_bytes(), body)

    def test_fake_jpeg_is_rejected_and_never_retried(self):
        manifest = {}
        with tempfile.TemporaryDirectory() as tmp, \
                patch.object(sync, "ROOT", Path(tmp)), \
                patch.object(sync.urllib.request, "urlopen", return_value=FakeResponse(b"<html>nope</html>")):
            rec, added = sync.archive_pdf("grade-6", "mathematics", "week-01", "10",
                                          "https://example.invalid/c.jpg", "Crosswords", manifest, {}, ext=".jpg")
        self.assertFalse(added)
        self.assertEqual(rec["status"], "invalid_jpeg")
        self.assertTrue(sync.is_final_record(rec))


class UnsupportedFlagTests(unittest.TestCase):
    def test_fetchers_flag_typed_files_they_cannot_save_but_not_text_notes(self):
        ann_data = {"getAnnouncementsFeed": {"node": {"circularFeedV3": {"pageInfo": {"hasNextPage": False, "endCursor": None}, "edges": [{"node": {
            "id": "a1", "title": "Dictation", "description": "", "publishedAt": "2026-12-01T00:00:00Z",
            "attachments": [
                {"id": "x1", "name": "dictation.m4a", "mimeType": "audio/x-m4a", "signedUrl": "https://e.invalid/1"},
                {"id": "x2", "name": "sheet.pdf", "mimeType": "application/pdf", "signedUrl": "https://e.invalid/2"},
            ]}}]}}}}
        anns = sync.fetch_class_announcements(FakeClient(ann_data), "s", "c", "Prim5 A English AL")
        atts = {a["id"]: a for a in anns[0]["attachments"]}
        self.assertTrue(atts["x1"].get("_unsupported"))
        self.assertNotIn("_unsupported", atts["x2"])

        plan_data = {
            "getEntireCourseFlowFeed": {"node": {"classFlowFeedWrapper": {"learningCourseFlowFeed": {
                "edges": [{"node": {"id": "n1"}}, {"node": {"id": "n2"}}]}}}},
            "getCourseFlowMultiNode": {"multiNode": [
                {"id": "n1", "resourceType": "FILE", "label": "Crossing the Creek",
                 "item": {"id": "v1", "name": "creek.mp4", "mimeType": "video/mp4", "signedUrl": "https://e.invalid/v"}},
                {"id": "n2", "resourceType": "FILE", "label": "Weekly Math Material Covered Week 3",
                 "item": {"id": "t1", "url": "https://e.invalid/note"}},
            ]},
        }
        items = {it["id"]: it for it in sync.fetch_course_plan(FakeClient(plan_data), "c", "s")}
        self.assertTrue(items["n1"].get("_unsupported"))
        self.assertNotIn("_unsupported", items["n2"])


class RunReportTests(unittest.TestCase):
    def run_sync(self, announcements, course_items, urlopen):
        def fake_courses(_client, sid):
            return [{"id": "c-en-5", "title": "Prim5 A English AL"}] if sid == sync.STUDENTS["grade-5"] else []

        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        root = Path(tmp.name)
        (root / "grade-5").mkdir()
        (root / "grade-6").mkdir()
        out = io.StringIO()
        with patch.object(sync, "ROOT", root), \
                patch.object(sync, "ToddleClient", return_value=object()), \
                patch.object(sync, "load_tracked_paths", return_value=set()), \
                patch.object(sync, "fetch_courses", side_effect=fake_courses), \
                patch.object(sync, "fetch_class_announcements", return_value=announcements), \
                patch.object(sync, "fetch_course_plan", return_value=course_items), \
                patch.object(sync.urllib.request, "urlopen", side_effect=urlopen), \
                patch("sys.stdout", out):
            sync.main()
        return root, json.loads(out.getvalue().strip().splitlines()[-1])

    def test_unsupported_files_and_download_errors_are_reported(self):
        announcements = [{
            "id": "a1", "title": "Home dictation", "subject": "english", "publishedAt": "2026-12-15T10:00:00Z",
            "attachments": [{"id": "au1", "name": "Dictation 3.m4a", "mimeType": "audio/x-m4a", "_unsupported": True}],
        }]
        course_items = [
            {"id": "n1", "type": "FILE", "title": "Crossing the Creek", "mimeType": "video/mp4",
             "attachmentId": "v1", "_unsupported": True},
            {"id": "n2", "type": "FILE", "title": "Unit 3 sheet", "fileName": "sheet.pdf", "mimeType": "application/pdf",
             "attachmentId": "p1", "_signedUrl": "https://e.invalid/broken", "_ext": ".pdf"},
        ]

        def urlopen(req, timeout=30):
            raise OSError("connection reset")

        root, out = self.run_sync(announcements, course_items, urlopen)
        self.assertEqual(out["unsupported_count"], 2)
        self.assertEqual([e["title"] for e in out["errors"]], ["Unit 3 sheet"])
        self.assertTrue(out["errors"][0]["status"].startswith("error:"))

        updates = json.loads((root / "grade-5" / "updates.json").read_text(encoding="utf-8"))
        self.assertEqual(updates["announcements"][0]["attachments"][0]["pdfStatus"], "unsupported_type")
        statuses = {it["id"]: it.get("pdfStatus") for it in updates["courses"][0]["items"]}
        self.assertEqual(statuses["n1"], "unsupported_type")
        self.assertTrue(statuses["n2"].startswith("error:"))

        summary = (root / "latest-summary.md").read_text(encoding="utf-8")
        self.assertIn("### Download Errors (retried next run)", summary)
        self.assertIn("Unit 3 sheet (error:", summary)
        self.assertIn("### Attachments Not Saved (file type not archived)", summary)
        self.assertIn("Dictation 3.m4a (audio/x-m4a)", summary)
        self.assertIn("Crossing the Creek (video/mp4)", summary)
        manifest = json.loads((root / "grade-5" / "toddle-pdfs.json").read_text(encoding="utf-8"))
        self.assertNotIn("p1", manifest)  # an error is retried, not recorded as final

    def test_clean_run_reports_nothing(self):
        root, out = self.run_sync([], [], lambda *a, **k: None)
        self.assertEqual(out["unsupported_count"], 0)
        self.assertEqual(out["errors"], [])
        summary = (root / "latest-summary.md").read_text(encoding="utf-8")
        self.assertNotIn("Download Errors", summary)
        self.assertNotIn("Not Saved", summary)


if __name__ == "__main__":
    unittest.main()
