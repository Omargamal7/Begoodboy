"""Validate only generated OCR artifacts, without building study pages."""
import hashlib
import json
from pathlib import Path
import subprocess

from extract import FORMATS, ROOT, DEST

VALID_METHODS = ("native", "ocr", "vision-llm")


def load_skip_worktree():
    raw = subprocess.check_output(["git", "ls-files", "-v", "-z"], cwd=ROOT).decode("utf-8", "replace")
    return {line[2:] for line in raw.split("\0") if line.startswith("S ")}


def main():
    manifest = json.loads((DEST / "manifest.json").read_text(encoding="utf-8"))
    tracked = subprocess.check_output(["git", "ls-files", "-z", "--", "grade-*/**/sources/**"], cwd=ROOT).decode().split("\0")
    expected = {p for p in tracked if p and Path(p).suffix.lower() in FORMATS}
    if set(manifest) != expected:
        raise ValueError(f"Manifest source set differs: missing={sorted(expected-set(manifest))}, unexpected={sorted(set(manifest)-expected)}")
    skip_worktree = load_skip_worktree()
    count = 0
    hashed = 0
    sparse_skipped = 0
    for name, record in manifest.items():
        source = ROOT / name
        if source.is_file():
            with source.open("rb") as stream:
                digest = hashlib.file_digest(stream, "sha256").hexdigest()
            if record["sha256"] != digest:
                raise ValueError("Source hash mismatch: " + name)
            hashed += 1
        elif name in skip_worktree:
            sha = record.get("sha256", "")
            if not isinstance(sha, str) or len(sha) != 64:
                raise ValueError("Invalid sha256 in manifest for sparse source: " + name)
            sparse_skipped += 1
        else:
            raise FileNotFoundError(f"Missing tracked source file: {name}")
        target = (ROOT / record["textPath"]).resolve()
        if not target.is_relative_to(DEST.resolve()) or not target.is_file():
            raise ValueError("Missing or invalid extracted text path: " + name)
        if record["quality"] not in ("ok", "check", "failed"):
            raise ValueError("Invalid quality: " + name)
        pages = record["pages"]
        if [p["page"] for p in pages] != list(range(1, len(pages)+1)):
            raise ValueError("Noncontiguous page indices: " + name)
        for p in pages:
            if p["quality"] not in ("ok", "check", "failed") or p["method"] not in VALID_METHODS:
                raise ValueError("Invalid page metadata: " + name)
            for field in ("engine", "model"):
                if field in p and (not isinstance(p[field], str) or not p[field].strip()):
                    raise ValueError(f"Invalid page {field}: {name}")
        count += len(pages)
    extra = f" ({sparse_skipped} sparse-excluded)" if sparse_skipped else ""
    print(f"Verified {hashed} source hashes{extra} and {len(manifest)} text paths; {count} indexed pages/sections. OCR quality flags are preserved.")

if __name__ == "__main__":
    main()
