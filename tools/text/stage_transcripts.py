"""Stage only generated transcript changes, never source files or web assets."""
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SIDECAR = re.compile(
    rb"grade-[56]/[^/]+/(?:(?:sources|toddle)/(?:[^/]+/)*[^/]+|[BMAWR]\d{2,3}-[^/]+)\.(?i:pdf|docx?|pptx|jpe?g|png|webp)\.md",
)


def git(*args, **kwargs):
    return subprocess.run(["git", *args], cwd=ROOT, check=True, **kwargs)


def allowed(path):
    return path.startswith(b"docs/text/") or bool(SIDECAR.fullmatch(path))


def main():
    staged = git("diff", "--cached", "--name-only", "--no-renames", "-z", stdout=subprocess.PIPE).stdout
    if any(path and not allowed(path) for path in staged.split(b"\0")):
        raise SystemExit("Refusing to publish unrelated staged files")
    changed = git("ls-files", "--modified", "--deleted", "--others", "--exclude-standard", "-z",
                  stdout=subprocess.PIPE).stdout
    paths = sorted({path for path in changed.split(b"\0") if allowed(path)})
    if paths:
        git("--literal-pathspecs", "add", "-A", "--pathspec-from-file=-", "--pathspec-file-nul",
            input=b"\0".join(paths) + b"\0")


if __name__ == "__main__":
    main()
