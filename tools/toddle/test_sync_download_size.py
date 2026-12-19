"""Offline regression coverage for Toddle attachment size handling."""
import io
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import sync


class DownloadSizeTests(unittest.TestCase):
    def test_attachment_size_is_enforced_with_or_without_a_usable_header(self):
        limit = 16
        cases = (
            ("malformed", "not-a-number", limit, "archived", True),
            ("missing", None, limit, "archived", True),
            ("empty", "", limit, "archived", True),
            ("malformed oversized body", "not-a-number", limit + 5, "skipped_large", True),
            ("understated header", "8", limit + 5, "skipped_large", True),
            ("oversized header", str(limit + 1), limit + 1, "skipped_large", False),
        )
        for label, header, size, status, should_read in cases:
            with self.subTest(case=label), tempfile.TemporaryDirectory() as tmp:
                root = Path(tmp)
                body = b"%PDF" + b"x" * (size - 4)
                with io.BytesIO(body) as response:
                    response.headers = {} if header is None else {"Content-Length": header}
                    manifest = {}
                    with patch.object(sync, "ROOT", root), \
                            patch.object(sync, "MAX_PDF_BYTES", limit), \
                            patch.object(sync.urllib.request, "urlopen", return_value=response), \
                            patch.object(response, "read", wraps=response.read) as read:
                        record, added = sync.archive_pdf(
                            "grade-5", "english", "general", "1",
                            "https://example.invalid/sheet.pdf", "Sheet", manifest, {},
                        )
                    if should_read:
                        read.assert_called_once_with(limit + 1)
                    else:
                        read.assert_not_called()
                self.assertEqual(record["status"], status)
                self.assertEqual(manifest["1"], record)
                self.assertEqual(added, status == "archived")
                if added:
                    self.assertEqual((root / record["sourcePath"]).read_bytes(), body)
                else:
                    self.assertIsNone(record["sourcePath"])
                    self.assertEqual(list(root.rglob("*.pdf")), [])


if __name__ == "__main__":
    unittest.main()
