"""Test source deduplication against a real sparse Git index."""
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch

import sync


class SparseHashIndexTest(unittest.TestCase):
    rel = "grade-5/science/sources/book.pdf"
    data = b"Archived attachment"
    digest = hashlib.sha256(data).hexdigest()

    def git(self, *args):
        return subprocess.check_output(["git", "-C", str(self.root), *args],
                                       stderr=subprocess.STDOUT).decode().strip()

    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        root_patch = patch.object(sync, "ROOT", self.root)
        root_patch.start()
        self.addCleanup(root_patch.stop)
        self.source = self.root / self.rel
        self.source.parent.mkdir(parents=True)
        self.source.write_bytes(self.data)
        self.git("init", "-q")
        blob = self.git("hash-object", self.rel)
        self.manifest = self.root / "docs/text/manifest.json"
        self.manifest.parent.mkdir(parents=True)
        self.entry = {"sourceBlob": blob, "sha256": self.digest}
        self.write_manifest(self.entry)
        self.git("add", ".")
        self.git("-c", "user.name=Test", "-c", "user.email=test@example.com", "commit", "-qm", "fixture")
        self.git("sparse-checkout", "set", "--no-cone", "/docs/text/manifest.json")
        self.assertFalse(self.source.exists())

    def write_manifest(self, entry):
        self.manifest.write_text(json.dumps({self.rel: entry}))

    def test_valid_cache_leaves_source_sparse(self):
        self.assertEqual(sync.LazyHashIndex("grade-5")[self.digest], self.rel)
        self.assertFalse(self.source.exists())

    def test_stale_cache_falls_back(self):
        self.write_manifest({**self.entry, "sourceBlob": "0" * 40})
        self.assertEqual(sync.LazyHashIndex("grade-5")[self.digest], self.rel)
        self.assertTrue(self.source.exists())

    def test_missing_digest_falls_back(self):
        self.write_manifest({"sourceBlob": self.entry["sourceBlob"]})
        self.assertEqual(sync.LazyHashIndex("grade-5")[self.digest], self.rel)
        self.assertTrue(self.source.exists())

    def test_untracked_source_is_not_ignored(self):
        other = self.source.with_name("new.pdf")
        other.parent.mkdir(parents=True, exist_ok=True)
        other.write_bytes(b"new")
        self.assertEqual(sync.LazyHashIndex("grade-5")[hashlib.sha256(b"new").hexdigest()],
                         other.relative_to(self.root).as_posix())

    def test_worktree_change_is_not_ignored(self):
        self.git("sparse-checkout", "add", "/" + self.rel)
        self.source.write_bytes(b"changed")
        index = sync.LazyHashIndex("grade-5")
        self.assertNotIn(self.digest, index)
        self.assertIn(hashlib.sha256(b"changed").hexdigest(), index)

    def test_flat_school_file_is_indexed(self):
        self.git("sparse-checkout", "disable")
        flat = self.root / "grade-5/science/B01-flat-book.pdf"
        flat.write_bytes(b"flat book")
        self.git("add", ".")
        self.git("-c", "user.name=Test", "-c", "user.email=test@example.com", "commit", "-qm", "flat")
        self.assertEqual(sync.LazyHashIndex("grade-5")[hashlib.sha256(b"flat book").hexdigest()],
                         "grade-5/science/B01-flat-book.pdf")

    def test_subject_toddle_folder_is_indexed(self):
        self.git("sparse-checkout", "disable")
        toddle = self.root / "grade-5/science/toddle/week-01/sheet_123456.pdf"
        toddle.parent.mkdir(parents=True)
        toddle.write_bytes(b"toddle sheet")
        self.assertEqual(sync.LazyHashIndex("grade-5")[hashlib.sha256(b"toddle sheet").hexdigest()],
                         "grade-5/science/toddle/week-01/sheet_123456.pdf")

    def test_other_subject_files_are_not_indexed(self):
        self.git("sparse-checkout", "disable")
        page = self.root / "grade-5/science/packs/page.pdf"
        page.parent.mkdir(parents=True)
        page.write_bytes(b"built page")
        self.assertNotIn(hashlib.sha256(b"built page").hexdigest(), sync.LazyHashIndex("grade-5"))


class RemovedRecordTest(unittest.TestCase):
    def test_removed_record_is_not_downloaded_again(self):
        manifest = {"123": {"status": "removed", "sourcePath": None}}
        with patch.object(sync.urllib.request, "urlopen", side_effect=AssertionError("downloaded")):
            rec, added = sync.archive_pdf("grade-5", "science", "general", "123",
                                          "https://example.invalid/file.pdf", "File", manifest, {})
        self.assertEqual(rec["status"], "removed")
        self.assertFalse(added)

    def test_courses_without_a_subject_map_to_schedules(self):
        self.assertEqual(sync.course_to_subject_slug("Prim6 G Homeroom"), "schedules")
        self.assertEqual(sync.course_to_subject_slug("Prim6 G Science"), "science")


if __name__ == "__main__":
    unittest.main()
