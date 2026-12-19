"""Regression tests for Toddle sync manifest loading, skip statuses, and subject routing."""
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


class ManifestAndSkipTests(unittest.TestCase):
    def test_load_manifest_fails_loudly_on_corrupt_or_non_dict_json(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "grade-5").mkdir()
            manifest_path = root / "grade-5" / "toddle-pdfs.json"
            with patch.object(sync, "ROOT", root):
                self.assertEqual(sync.load_manifest("grade-5"), {})
                manifest_path.write_text("{corrupt", encoding="utf-8")
                with self.assertRaises(json.JSONDecodeError):
                    sync.load_manifest("grade-5")
                manifest_path.write_text("[]", encoding="utf-8")
                with self.assertRaises(ValueError):
                    sync.load_manifest("grade-5")

    def test_invalid_statuses_are_skipped_without_redownload(self):
        for status in ("invalid_office", "invalid_doc", "invalid_png", "invalid_webp"):
            self.assertIn(status, sync.SKIP_STATUSES)
            manifest = {"900": {"status": status, "sourcePath": None}}
            with patch.object(
                sync.urllib.request,
                "urlopen",
                side_effect=AssertionError("should not re-download skipped status"),
            ):
                rec, added = sync.archive_pdf(
                    "grade-5", "english", "general", "900",
                    "https://example.invalid/bad", "Bad file", manifest, {},
                )
            self.assertEqual(rec["status"], status)
            self.assertFalse(added)


class SubjectRoutingTests(unittest.TestCase):
    def test_arabic_religion_filename_with_generic_announcement_title(self):
        result = sync.resolve_attachment_subject("arabic", "تقييم أسبوعي", "دين_مراجعة.pdf")
        self.assertEqual(result, "religion")

    def test_religion_title_with_generic_filename_routes_to_religion(self):
        result = sync.resolve_attachment_subject("arabic", "مراجعة تربية دينية", "sheet.pdf")
        self.assertEqual(result, "religion")

    def test_english_underscore_filename_routes_to_religion(self):
        self.assertEqual(
            sync.resolve_attachment_subject("arabic", "تقييم أسبوعي", "religion_review.pdf"),
            "religion",
        )
        self.assertEqual(
            sync.resolve_attachment_subject("arabic", "تقييم أسبوعي", "Islamic_Education_Primary6_T1.pdf"),
            "religion",
        )

    def test_non_religion_arabic_words_do_not_false_match(self):
        self.assertEqual(
            sync.resolve_attachment_subject("arabic", "تقييم أسبوعي", "مدينة_القاهرة.pdf"),
            "arabic",
        )
        self.assertEqual(
            sync.resolve_attachment_subject("arabic", "تقييم أسبوعي", "الخلفاء_الراشدين.pdf"),
            "arabic",
        )

    def test_combined_post_routes_arabic_and_religion_sheets_separately(self):
        post_title = "مراجعات شهر نوفمبر لغة عربية ودين"
        attachments = [
            ("101", "عربي_مراجعة.pdf", b"%PDF-1.4 arabic sheet"),
            ("102", "دين_مراجعة.pdf", b"%PDF-1.4 religion sheet"),
        ]
        landed = {}
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            manifest = {}
            hashes = {}
            for att_id, filename, payload in attachments:
                att_subj = sync.resolve_attachment_subject("arabic", post_title, filename)
                with patch.object(sync, "ROOT", root), \
                        patch.object(sync.urllib.request, "urlopen", return_value=FakeResponse(payload)):
                    rec, added = sync.archive_pdf(
                        "grade-5", att_subj, "announcements/2026-11", att_id,
                        f"https://example.invalid/{att_id}", filename, manifest, hashes, ext=".pdf",
                    )
                self.assertTrue(added, rec)
                self.assertTrue((root / rec["sourcePath"]).is_file())
                landed[filename] = rec["sourcePath"]

        print("COMBINED_POST_DESTINATIONS:", landed)
        self.assertTrue(landed["عربي_مراجعة.pdf"].startswith("grade-5/arabic/toddle/announcements/2026-11/"), landed)
        self.assertTrue(landed["دين_مراجعة.pdf"].startswith("grade-5/religion/toddle/announcements/2026-11/"), landed)

    def test_announcement_and_course_plan_destinations_for_arabic_religion_edge_cases(self):
        cases = [
            ("201", "التربية_الدينية.pdf", "religion"),
            ("202", "مراجعة_دينية.pdf", "religion"),
            ("203", "والدين.pdf", "arabic"),
        ]
        generic_title = "تقييم أسبوعي"
        announcements = [
            {
                "id": "ann-generic-1",
                "title": generic_title,
                "subject": "arabic",
                "publishedAt": "2026-12-15T10:00:00Z",
                "attachments": [
                    {
                        "id": f"ann-{att_id}",
                        "name": filename,
                        "_signedUrl": f"https://example.invalid/ann/{att_id}",
                        "_ext": ".pdf",
                    }
                    for att_id, filename, _ in cases
                ],
            }
        ]
        course_items = [
            {
                "id": f"cp-{att_id}",
                "type": "ATTACHMENT",
                "title": generic_title,
                "fileName": filename,
                "attachmentId": f"cp-{att_id}",
                "mimeType": "application/pdf",
                "_signedUrl": f"https://example.invalid/cp/{att_id}",
                "_ext": ".pdf",
            }
            for att_id, filename, _ in cases
        ]
        payloads = {
            f"https://example.invalid/{kind}/{att_id}": f"%PDF-1.4 {kind} {att_id}".encode()
            for kind in ("ann", "cp")
            for att_id, _, _ in cases
        }

        def fake_urlopen(req, timeout=30):
            url = req.full_url if hasattr(req, "full_url") else str(req)
            return FakeResponse(payloads[url])

        def fake_courses(_client, sid):
            if sid == sync.STUDENTS["grade-5"]:
                return [{"id": "c-ar-5", "title": "Prim5 A Arabic"}]
            return []

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "grade-5").mkdir()
            (root / "grade-6").mkdir()
            with patch.object(sync, "ROOT", root), \
                    patch.object(sync, "ToddleClient", return_value=object()), \
                    patch.object(sync, "load_tracked_paths", return_value=set()), \
                    patch.object(sync, "fetch_courses", side_effect=fake_courses), \
                    patch.object(sync, "fetch_class_announcements", return_value=announcements), \
                    patch.object(sync, "fetch_course_plan", return_value=course_items), \
                    patch.object(sync.urllib.request, "urlopen", side_effect=fake_urlopen):
                sync.main()

            updates = json.loads((root / "grade-5" / "updates.json").read_text(encoding="utf-8"))
            manifest = json.loads((root / "grade-5" / "toddle-pdfs.json").read_text(encoding="utf-8"))
            ann_by_id = {att["id"]: att for att in updates["announcements"][0]["attachments"]}
            cp_by_id = {it["attachmentId"]: it for it in updates["courses"][0]["items"]}

            for att_id, filename, expected_subj in cases:
                expected_prefix = f"grade-5/{expected_subj}/toddle/"
                for label, rec in (("announcement", ann_by_id[f"ann-{att_id}"]), ("course_plan", cp_by_id[f"cp-{att_id}"])):
                    dest = rec["sourcePath"]
                    self.assertTrue(dest.startswith(expected_prefix), f"{label} {filename}: got {dest}")
                    self.assertTrue((root / dest).is_file(), f"missing file: {dest}")
                    self.assertEqual(manifest[rec.get("id") or rec.get("attachmentId")]["sourcePath"], dest)

            self.assertEqual(
                sync.resolve_attachment_subject("arabic", generic_title, "اجتماع_أولياء_الأمور_والدين.pdf"),
                "arabic",
            )

    def test_islamic_education_phrase_routes_to_religion_but_not_standalone_islamiya(self):
        # Post title التربية الإسلامية with a plain file name -> religion
        self.assertEqual(
            sync.resolve_attachment_subject("arabic", "التربية الإسلامية", "sheet.pdf"),
            "religion",
        )
        # File name التربية_الإسلامية.pdf under a generic title -> religion
        self.assertEqual(
            sync.resolve_attachment_subject("arabic", "تقييم أسبوعي", "التربية_الإسلامية.pdf"),
            "religion",
        )
        # Plain alef (no hamza below) in both filename and post title -> religion
        self.assertEqual(
            sync.resolve_attachment_subject("arabic", "تقييم أسبوعي", "التربية_الاسلامية.pdf"),
            "religion",
        )
        self.assertEqual(
            sync.resolve_attachment_subject("arabic", "التربية الاسلامية", "sheet.pdf"),
            "religion",
        )
        # Optional ال and hyphen/space separators
        self.assertEqual(
            sync.resolve_attachment_subject("arabic", "تقييم أسبوعي", "تربية-إسلامية.pdf"),
            "religion",
        )
        self.assertEqual(
            sync.resolve_attachment_subject("arabic", "تربية إسلامية", "sheet.pdf"),
            "religion",
        )
        # Standalone إسلامية without تربية stays in the course's subject
        self.assertEqual(
            sync.resolve_attachment_subject("arabic", "تقييم أسبوعي", "مراجعة_إسلامية.pdf"),
            "arabic",
        )
        self.assertEqual(
            sync.resolve_attachment_subject("arabic", "إسلامية", "sheet.pdf"),
            "arabic",
        )

    def test_dual_subject_filename_keeps_course_subject(self):
        self.assertEqual(
            sync.resolve_attachment_subject("arabic", "تقييم أسبوعي", "عربي_ودين.pdf"),
            "arabic",
        )
        self.assertEqual(
            sync.resolve_attachment_subject("arabic", "مراجعات شهر نوفمبر لغة عربية ودين", "عربي_ودين.pdf"),
            "arabic",
        )


if __name__ == "__main__":
    unittest.main()
