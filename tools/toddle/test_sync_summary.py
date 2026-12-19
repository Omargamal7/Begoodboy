"""Offline regression coverage for latest-summary.md labels."""
import unittest

import sync


def grade(announcements=(), courses=()):
    return {"announcements": list(announcements), "courses": list(courses)}


class SummaryLabelTests(unittest.TestCase):
    def build(self, g5):
        return sync.build_summary_md({"grade-6": grade(), "grade-5": g5})

    def test_attachment_link_label_matches_file_type(self):
        md = self.build(grade(announcements=[{
            "publishedAt": "2026-12-01T00:00:00Z",
            "subject": "arabic",
            "title": "Weekly sheets",
            "attachments": [
                {"sourcePath": "grade-5/arabic/toddle/a/notes_1.docx"},
                {"sourcePath": "grade-5/arabic/toddle/a/sheet_2.pdf"},
            ],
        }]))
        self.assertIn("[DOCX](grade-5/arabic/toddle/a/notes_1.docx)", md)
        self.assertIn("[PDF](grade-5/arabic/toddle/a/sheet_2.pdf)", md)
        self.assertNotIn("[PDF](grade-5/arabic/toddle/a/notes_1.docx)", md)

    def test_skipped_large_uses_each_files_own_subject(self):
        md = self.build(grade(
            announcements=[{
                "publishedAt": "2026-12-01T00:00:00Z",
                "subject": "arabic",
                "title": "تقييم أسبوعي",
                "attachments": [
                    {"name": "دين_مراجعة.pdf", "pdfStatus": "skipped_large"},
                    {"name": "عربي_مراجعة.pdf", "pdfStatus": "skipped_large"},
                ],
            }],
            courses=[{
                "title": "Arabic",
                "items": [{"title": "التربية الدينية", "fileName": "book.pdf", "pdfStatus": "skipped_large"}],
            }],
        ))
        self.assertIn("**religion** — دين_مراجعة.pdf", md)
        self.assertIn("**arabic** — عربي_مراجعة.pdf", md)
        self.assertIn("**religion** — التربية الدينية", md)


if __name__ == "__main__":
    unittest.main()
