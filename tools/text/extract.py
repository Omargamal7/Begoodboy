"""Build a local page locator for tracked school materials using Poppler and Tesseract."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile
import xml.etree.ElementTree as ET
import zipfile

from arabic_qa import inspect_page

ROOT = Path(__file__).resolve().parents[2]
DEST = ROOT / "docs/text"
FORMATS = {".pdf", ".docx", ".pptx", ".doc", ".jpg", ".jpeg", ".png", ".webp"}
VERSION = 1


def output(*args):
    return subprocess.check_output(args, cwd=ROOT).decode("utf-8", "replace")


def atomic(path, content):
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.is_file() and path.read_bytes() == content.encode():
        return
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as f:
        f.write(content.encode())
    Path(f.name).replace(path)


def native_pages(path):
    suffix = path.suffix.lower()
    if suffix == ".pdf":
        pages = output("pdftotext", "-layout", "-enc", "UTF-8", path, "-").split("\f")
        if pages and not pages[-1]:
            pages.pop()
        return pages
    if suffix in {".docx", ".pptx"}:
        with zipfile.ZipFile(path) as archive:
            names = ["word/document.xml"] if suffix == ".docx" else sorted(
                (n for n in archive.namelist() if n.startswith("ppt/slides/slide") and n.endswith(".xml") and n[16:-4].isdigit()),
                key=lambda n: int(n[16:-4]))
            return ["\n".join(t.text for t in ET.fromstring(archive.read(n)).iter() if t.tag.endswith("}t") and t.text) for n in names]
    return [""]


def ocr(path, number):
    with tempfile.TemporaryDirectory() as tmp:
        image = path
        if path.suffix.lower() == ".pdf":
            base = Path(tmp) / "page"
            subprocess.run(["pdftoppm", "-f", str(number), "-l", str(number), "-r", "250",
                            "-gray", "-singlefile", "-png", path, base], check=True)
            image = base.with_suffix(".png")
        return output("tesseract", image, "stdout", "-l", "ara+eng", "--psm", "3")


def extract(path, digest, ocr_pages):
    sections, metadata = [], []
    relative = path.relative_to(ROOT)
    target = DEST / relative.parts[0] / relative.parts[1] / Path(*relative.parts[3:]).with_suffix(path.suffix.lower() + ".md")
    for number, raw in enumerate(native_pages(path), 1):
        text, quality, reasons = inspect_page(raw)
        method = "native"
        if (ocr_pages == "all" or number in ocr_pages) and quality != "ok" and path.suffix.lower() in {".pdf", ".png", ".jpeg", ".jpg", ".webp"}:
            candidate, status, flags = inspect_page(ocr(path, number))
            if candidate and (status == "ok" or quality == "failed"):
                text, quality, reasons, method = candidate, "check", flags + ["verify-ocr"], "ocr"
        label = "PDF page" if path.suffix.lower() == ".pdf" else "Section"
        sections.append(f"## {label} {number}\n\n{text}\n")
        metadata.append(dict(page=number, quality=quality, method=method, reasons=reasons))
    atomic(target, f"# {relative.as_posix()}\n\n" + "\n".join(sections))
    qualities = {p["quality"] for p in metadata}
    quality = "ok" if qualities == {"ok"} else "failed" if not qualities or qualities == {"failed"} else "check"
    return dict(sha256=digest, version=VERSION, textPath=target.relative_to(ROOT).as_posix(),
                quality=quality, pages=metadata, pageMap=None, ocrPages=ocr_pages)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--priority", action="store_true", help="OCR flagged pages in mapped assessment ranges")
    parser.add_argument("--ocr-all", action="store_true", help="OCR all non-ok pages across all tracked sources (cached by SHA-256)")
    parser.add_argument("--ocr-subject", help="OCR flagged pages for this subject only")
    parser.add_argument("--ocr-source", help="OCR flagged pages in one canonical source")
    parser.add_argument("--pages", help="PDF pages, e.g. 41-81 or 4,9")
    args = parser.parse_args()
    requested = []
    if args.pages:
        if not args.ocr_source:
            parser.error("--pages requires --ocr-source")
        for interval in args.pages.split(","):
            bounds = [int(i) for i in interval.split("-")]
            if not 1 <= bounds[0] <= bounds[-1] or len(bounds) > 2:
                parser.error("invalid page range")
            requested.extend(range(bounds[0], bounds[-1]+1))
    manifest = DEST / "manifest.json"
    old = json.loads(manifest.read_text()) if manifest.exists() else {}
    current = {}
    overrides = ROOT / "docs/indexes/overrides.json"
    scopes = json.loads(overrides.read_text())
    priority = {}
    if args.priority:
        for grade in ("grade-5", "grade-6"):
            for exam in scopes[grade]:
                for ref in exam.get("sources", []):
                    if ref.get("verifiedBy") == "image":
                        start, end = ref["pdfPages"]
                        priority.setdefault(ref["source"], set()).update(range(start, end+1))
    files = output("git", "ls-files", "-z", "--", "grade-*/**/sources/**").split("\0")
    for filename in sorted(filter(None, files)):
        path = ROOT / filename
        if path.suffix.lower() not in FORMATS:
            continue
        with path.open("rb") as stream:
            digest = hashlib.file_digest(stream, "sha256").hexdigest()
        entry = old.get(filename, {})
        prior = entry.get("ocrPages", []) if entry.get("sha256") == digest else []
        selected = prior
        if filename in priority and selected != "all":
            selected = sorted(set(selected) | priority[filename])
        if args.ocr_all or args.ocr_subject == path.relative_to(ROOT).parts[1] or (args.ocr_source == filename and not requested):
            selected = "all"
        elif args.ocr_source == filename and selected != "all":
            selected = sorted(set(selected + requested))
        if (entry.get("sha256") != digest or entry.get("version") != VERSION or
                not (ROOT / entry.get("textPath", "")).is_file() or selected != prior):
            entry = extract(path, digest, selected)
        current[filename] = entry
    if args.ocr_source and args.ocr_source not in current:
        parser.error("source not found in tracked materials")
    overrides = ROOT / "docs/indexes/overrides.json"
    ranges = {}
    for grade, entries in scopes.items():
        if grade not in {"grade-5", "grade-6"}:
            continue
        for assessment in entries:
            for citation in assessment.get("sources", []):
                if citation.get("verifiedBy") == "image":
                    ranges.setdefault(citation["source"], []).append({
                        "pdfPages": citation["pdfPages"], "printedPages": citation["printedPages"],
                        "verifiedBy": "image"})
    for source, entry in current.items():
        mapping = ranges.get(source, [])
        entry["pageMap"] = {"type": "piecewise_ranges", "ranges": mapping} if mapping else None
    atomic(manifest, json.dumps(current, ensure_ascii=False, indent=2) + "\n")
    print(f"Indexed {len(current)} sources")


if __name__ == "__main__":
    main()
