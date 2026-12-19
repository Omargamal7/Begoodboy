"""New Toddle downloads land in grade-N/<subject>/toddle/<bucket>/, not under sources/."""
import hashlib
import io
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


class ArchiveDestinationTest(unittest.TestCase):
    def test_new_download_goes_to_subject_toddle_folder(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            data = b"%PDF-1.4 new attachment"
            with patch.object(sync, "ROOT", root), \
                    patch.object(sync.urllib.request, "urlopen", return_value=FakeResponse(data)):
                rec, new = sync.archive_pdf("grade-5", "english", "week-01", "123456",
                                            "https://example.invalid/file", "Weekly outline",
                                            {}, {}, ext=".pdf")
            self.assertTrue(new, rec)
            self.assertTrue(rec["sourcePath"].startswith("grade-5/english/toddle/week-01/"), rec)
            self.assertNotIn("/sources/", rec["sourcePath"])
            self.assertTrue((root / rec["sourcePath"]).is_file())
            self.assertEqual(rec["sha256"], hashlib.sha256(data).hexdigest())


if __name__ == "__main__":
    unittest.main()
