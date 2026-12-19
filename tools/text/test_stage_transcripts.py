"""Exercise actual workflow staging and representative sparse checkouts."""
import os
from pathlib import Path
import subprocess
import tempfile
import unittest

SCRIPT = Path(__file__).resolve().with_name("stage_transcripts.py")


class StageTest(unittest.TestCase):
    def git(self, *args):
        return subprocess.check_output(["git", *args], cwd=self.root, text=True)

    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.git("init", "-q")
        self.git("config", "user.name", "Fixture")
        self.git("config", "user.email", "fixture@example.invalid")
        self.write("tools/text/stage_transcripts.py", SCRIPT.read_text())
        self.write("docs/text/manifest.json", "{}")
        self.write("docs/text/legacy.pdf.md", "legacy")
        self.write("grade-5/science/sources/مادة.PDF.md", "old sidecar")
        self.write("grade-5/science/sources/مادة.PDF", "old source")
        self.write("grade-6/english/sources/sub/lesson.docx.md", "old sidecar")
        self.write("README.md", "old homepage")
        self.git("add", ".")
        self.git("commit", "-qm", "initial")

    def write(self, relative, content):
        path = self.root / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content)

    def run_stage(self):
        return subprocess.run(["python3", "tools/text/stage_transcripts.py"],
                              cwd=self.root, capture_output=True, text=True)

    def test_stage_legacy_and_sidecars_but_no_other_changes(self):
        self.write("docs/text/manifest.json", '{"edited":true}')
        (self.root / "docs/text/legacy.pdf.md").unlink()
        (self.root / "grade-5/science/sources/مادة.PDF.md").unlink()
        self.write("grade-6/english/sources/sub/[a] line\nbreak.docx.md", "new transcript")
        self.write("grade-6/english/sources/sub/lesson.docx.md", "changed transcript")
        for path in ["grade-5/science/sources/مادة.PDF", "grade-5/science/sources/extra.md",
                     "grade-5/science/packs/fake.pdf.md", "grade-4/science/sources/fake.pdf.md",
                     "GRADE-5/science/sources/fake.pdf.md", "README.md"]:
            self.write(path, "not publishable")
        result = self.run_stage()
        self.assertEqual(result.returncode, 0, result.stderr)
        staged = self.git("diff", "--cached", "--name-only", "-z").strip("\0").split("\0")
        self.assertCountEqual(staged, [
            "docs/text/manifest.json", "docs/text/legacy.pdf.md",
            "grade-5/science/sources/مادة.PDF.md",
            "grade-6/english/sources/sub/[a] line\nbreak.docx.md",
            "grade-6/english/sources/sub/lesson.docx.md",
        ])

    def test_fail_if_unrelated_change_already_staged(self):
        self.write("README.md", "not publishable")
        self.git("add", "README.md")
        result = self.run_stage()
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("unrelated staged files", result.stderr)

    def test_both_sparse_patterns_include_sidecars_but_not_sources(self):
        for patterns in (
            ["/*", "!grade-5/*/sources/", "!grade-6/*/sources/", "/grade-[56]/*/sources/**/*.md"],
            ["/tools/text/", "/docs/text/", "/grade-[56]/*/sources/**/*.md"],
        ):
            self.git("sparse-checkout", "set", "--no-cone", *patterns)
            for path in ("grade-5/science/sources/مادة.PDF.md", "grade-6/english/sources/sub/lesson.docx.md"):
                self.assertTrue((self.root / path).is_file(), path)
            self.assertFalse((self.root / "grade-5/science/sources/مادة.PDF").exists())
            self.assertEqual(self.run_stage().returncode, 0)
            self.assertEqual(self.git("diff", "--cached", "--name-only"), "")

    def test_stages_new_sidecar_under_a_previously_absent_source_directory(self):
        self.git("sparse-checkout", "set", "--no-cone", "/tools/text/", "/docs/text/",
                 "/grade-[56]/*/sources/**/*.md")
        relative = "grade-5/social-studies/sources/ministry/book.pdf.md"
        self.write(relative, "first sidecar")
        result = self.run_stage()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(self.git("diff", "--cached", "--name-only").strip(), relative)



class FlatPathTest(unittest.TestCase):
    """Flat B/M/A/W/R school files beside their transcripts are staged like sources/ ones."""

    def test_allowed(self):
        import importlib.util
        spec = importlib.util.spec_from_file_location("stage_transcripts", SCRIPT)
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        self.assertTrue(mod.allowed(b"grade-6/science/B01-binder.pdf.md"))
        self.assertTrue(mod.allowed(b"grade-5/arabic/R12-2026-10-worksheet.docx.md"))
        self.assertFalse(mod.allowed(b"grade-6/science/B01-binder.pdf"))
        self.assertFalse(mod.allowed(b"grade-6/science/notes.pdf.md"))
        self.assertFalse(mod.allowed(b"grade-6/science/packs/B01-binder.pdf.md"))

if __name__ == "__main__":
    unittest.main()
