#!/usr/bin/env python3
"""Plan or apply version-controlled moves from docs/text to source sidecars."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[2]
MANIFEST = ROOT / "docs/text/manifest.json"
LOCAL_LINK = re.compile(r'!?\[[^\]\n]*\]\(\s*(?:<([^>\n]+)>|([^\s)]+))')


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT)


def digest(p):
    return hashlib.file_digest(p.open("rb"), "sha256").hexdigest()


def clean_path(value):
    path = Path(value)
    if path.is_absolute() or '..' in path.parts or path.as_posix() != value:
        raise ValueError(f"Noncanonical repository path: {value}")
    if not (ROOT / path).resolve().is_relative_to(ROOT):
        raise ValueError(f"Path escapes checkout: {value}")
    return path


def plan(manifest, grade, subject):
    tracked = {p for p in git("ls-files", "-z").decode().split("\0") if p}
    items = []
    destination_set = set()
    for source, record in sorted(manifest.items()):
        src = clean_path(source)
        if len(src.parts) < 4 or src.parts[2] not in ("sources", "toddle") or src.parts[0] not in ("grade-5", "grade-6"):
            raise ValueError(f"Unexpected source path: {source}")
        if grade and src.parts[0] != grade or subject and src.parts[1] != subject:
            continue
        old = clean_path(record["textPath"])
        new = Path(source + ".md")
        if source not in tracked:
            raise ValueError(f"Source is not tracked: {source}")
        if old == new:
            if str(new) not in tracked:
                raise ValueError(f"Sidecar is not tracked: {new}")
            continue
        if not old.is_relative_to(Path("docs/text")) or str(old) not in tracked:
            raise ValueError(f"Legacy transcript is not tracked: {old}")
        if str(new) in tracked or (ROOT / new).exists() or new in destination_set:
            raise ValueError(f"Sidecar collision: {new}")
        body = (ROOT / old).read_text(encoding="utf-8")
        links = [(a or b) for a, b in LOCAL_LINK.findall(body)]
        relative_links = []
        for link in links:
            u = urlsplit(link)
            if not u.scheme and not u.netloc and u.path and not u.path.startswith("/"):
                relative_links.append(link)
        items.append({"source": source, "from": str(old), "to": str(new),
                      "textSha256": digest(ROOT / old), "relativeLinks": relative_links})
        destination_set.add(new)
    return items


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--grade", choices=["grade-5", "grade-6"])
    ap.add_argument("--subject")
    ap.add_argument("--apply", action="store_true", help="Move and stage files on a clean topic branch")
    args = ap.parse_args()
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    items = plan(manifest, args.grade, args.subject)
    print(json.dumps(items, ensure_ascii=False, indent=2))
    if not args.apply or not items:
        return
    if not args.grade or not args.subject:
        raise SystemExit("Apply one grade and subject at a time; run a dry plan first.")
    branch = git("branch", "--show-current").decode().strip()
    if not branch or branch == "main":
        raise SystemExit("Use a topic branch, not main.")
    if git("status", "--porcelain", "--untracked-files=all"):
        raise SystemExit("Commit other work before starting the move.")
    blocked = [i["source"] for i in items if i["relativeLinks"]]
    if blocked:
        raise SystemExit("Review relative links before moving these files: " + ", ".join(blocked))
    for item in items:
        dest = ROOT / item["to"]
        dest.parent.mkdir(parents=True, exist_ok=True)
        git("mv", "--sparse", "--", item["from"], item["to"])
        if digest(dest) != item["textSha256"]:
            raise RuntimeError(f"Moved transcript bytes differ: {dest}")
        manifest[item["source"]]["textPath"] = item["to"]
    MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    git("add", "--", str(MANIFEST.relative_to(ROOT)))


if __name__ == "__main__":
    main()
