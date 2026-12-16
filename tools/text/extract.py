"""Build a local page locator for tracked school materials using Poppler and optional Tesseract."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
import tempfile
import xml.etree.ElementTree as ET
import zipfile

from arabic_qa import inspect_page

ROOT = Path(__file__).resolve().parents[2]
DEST = ROOT / "docs/text"
FORMATS = {".pdf", ".docx", ".pptx", ".doc", ".jpg", ".jpeg", ".png", ".webp"}
VERSION = 2
LARGE_IMAGE_MIN_DIM = 500
LARGE_IMAGE_MIN_AREA = 350_000
SECTION_RE = re.compile(r"^## (?:PDF page|Section) (\d+)\n\n", re.M)


def output(*args):
    return subprocess.check_output(args, cwd=ROOT).decode("utf-8", "replace")


def atomic(path, content):
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.is_file() and path.read_bytes() == content.encode():
        return
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as f:
        f.write(content.encode())
    Path(f.name).replace(path)


def parse_sections(md_path):
    """Parse existing page-numbered markdown into {page_num: text}."""
    if not md_path.is_file():
        return {}
    raw = md_path.read_text(encoding="utf-8", errors="replace")
    matches = list(SECTION_RE.finditer(raw))
    out = {}
    for i, m in enumerate(matches):
        num = int(m.group(1))
        start = m.end()
        end = matches[i + 1].start() if i + 1 < len(matches) else len(raw)
        out[num] = raw[start:end].strip()
    return out


def pdf_large_image_pages(path):
    """Return set of 1-based PDF page numbers containing a large embedded raster image."""
    if path.suffix.lower() != ".pdf":
        return set()
    try:
        listing = output("pdfimages", "-list", path)
    except Exception:
        return set()
    pages = set()
    for line in listing.splitlines()[2:]:
        parts = line.split()
        if len(parts) < 5 or parts[2] != "image":
            continue
        try:
            page_num = int(parts[0])
            width = int(parts[3])
            height = int(parts[4])
        except ValueError:
            continue
        if width >= LARGE_IMAGE_MIN_DIM and height >= LARGE_IMAGE_MIN_DIM and (width * height) >= LARGE_IMAGE_MIN_AREA:
            pages.add(page_num)
    return pages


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
    if suffix == ".doc":
        try:
            return [output("antiword", path)]
        except Exception:
            try:
                with tempfile.TemporaryDirectory() as tmp:
                    subprocess.run(["soffice", "--headless", "--convert-to", "txt:Text", "--outdir", tmp, str(path)],
                                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                    txt_files = list(Path(tmp).glob("*.txt"))
                    if txt_files:
                        return [txt_files[0].read_text(encoding="utf-8", errors="replace")]
            except Exception:
                pass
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


def extract(path, digest, ocr_pages, prior_entry=None, run_ocr=False):
    sections, metadata = [], []
    relative = path.relative_to(ROOT)
    target = DEST / relative.parts[0] / relative.parts[1] / Path(*relative.parts[3:]).with_suffix(path.suffix.lower() + ".md")

    # Preserve already-OCR'd pages when sha256 matches
    preserved_meta = {}
    preserved_text = {}
    if prior_entry and prior_entry.get("sha256") == digest:
        preserved_text = parse_sections(target)
        for p in prior_entry.get("pages", []):
            if p.get("method") in ("ocr", "vision-llm") and p.get("page") in preserved_text:
                preserved_meta[p["page"]] = dict(p)

    large_img_pages = pdf_large_image_pages(path)
    label = "PDF page" if path.suffix.lower() == ".pdf" else "Section"

    for number, raw in enumerate(native_pages(path), 1):
        if number in preserved_meta:
            text = preserved_text[number]
            sections.append(f"## {label} {number}\n\n{text}\n")
            metadata.append(preserved_meta[number])
            continue

        text, quality, reasons = inspect_page(raw, has_large_image=(number in large_img_pages))
        method = "native"
        if run_ocr and (ocr_pages == "all" or number in ocr_pages) and quality != "ok" and path.suffix.lower() in {".pdf", ".png", ".jpeg", ".jpg", ".webp"}:
            candidate, status, flags = inspect_page(ocr(path, number))
            if candidate and (status == "ok" or quality == "failed"):
                text, quality, reasons, method = candidate, "check", flags + ["verify-ocr"], "ocr"
        sections.append(f"## {label} {number}\n\n{text}\n")
        metadata.append(dict(page=number, quality=quality, method=method, reasons=reasons))

    atomic(target, f"# {relative.as_posix()}\n\n" + "\n".join(sections))
    qualities = {p["quality"] for p in metadata}
    quality = "ok" if qualities == {"ok"} else "failed" if not qualities or qualities == {"failed"} else "check"
    return dict(sha256=digest, version=VERSION, textPath=target.relative_to(ROOT).as_posix(),
                quality=quality, pages=metadata, pageMap=None, ocrPages=ocr_pages)


def prune_orphan_markdowns(current):
    """Remove stale docs/text/grade-{5,6}/**/*.md files whose source was moved or deleted."""
    valid_paths = {(ROOT / rec["textPath"]).resolve() for rec in current.values() if rec.get("textPath")}
    removed = 0
    for grade_dir in (DEST / "grade-5", DEST / "grade-6"):
        if not grade_dir.is_dir():
            continue
        for md in grade_dir.rglob("*.md"):
            if md.resolve() not in valid_paths:
                md.unlink()
                removed += 1
    return removed


def load_skip_worktree():
    raw = output("git", "ls-files", "-v", "-z")
    return {line[2:] for line in raw.split("\0") if line.startswith("S ")}


def ensure_source_materialized(filename):
    path = ROOT / filename
    if path.is_file():
        return path
    subprocess.run(
        ["git", "--literal-pathspecs", "update-index", "--no-skip-worktree", "--", filename],
        cwd=ROOT,
        check=False,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    subprocess.run(
        ["git", "--literal-pathspecs", "checkout", "HEAD", "--", filename],
        cwd=ROOT,
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
    )
    if not path.is_file():
        raise FileNotFoundError(f"Failed to materialize tracked source: {filename}")
    return path


def load_changed_sources(base_ref):
    if not base_ref or set(base_ref) == {"0"}:
        return None
    try:
        subprocess.run(
            ["git", "cat-file", "-e", f"{base_ref}^{{commit}}"],
            cwd=ROOT,
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        raw = output("git", "diff", "--name-only", "-z", base_ref, "HEAD", "--", "grade-*/**/sources/**")
        return {p for p in raw.split("\0") if p}
    except Exception:
        return None


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--priority", action="store_true", help="OCR flagged pages in mapped assessment ranges")
    parser.add_argument("--ocr-all", action="store_true", help="OCR all non-ok pages across all tracked sources (cached by SHA-256)")
    parser.add_argument("--ocr-subject", help="OCR flagged pages for this subject only")
    parser.add_argument("--ocr-source", help="OCR flagged pages in one canonical source")
    parser.add_argument("--pages", help="PDF pages, e.g. 41-81 or 4,9")
    parser.add_argument("--changed-since", help="Git ref/SHA; sparse-excluded sources not changed since this ref reuse manifest entries without materializing")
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
    skip_worktree = load_skip_worktree()
    changed_sources = load_changed_sources(args.changed_since) if args.changed_since else None
    files = output("git", "ls-files", "-z", "--", "grade-*/**/sources/**").split("\0")
    reused_sparse = 0
    for filename in sorted(filter(None, files)):
        path = ROOT / filename
        if path.suffix.lower() not in FORMATS:
            continue
        entry = old.get(filename, {})
        prior = entry.get("ocrPages", [])
        selected = prior
        file_matches_ocr = False
        if filename in priority and selected != "all":
            selected = sorted(set(selected) | priority[filename])
            file_matches_ocr = True
        if args.ocr_all or args.ocr_subject == Path(filename).parts[1] or (args.ocr_source == filename and not requested):
            selected = "all"
            file_matches_ocr = True
        elif args.ocr_source == filename and selected != "all":
            selected = sorted(set(selected + requested))
            file_matches_ocr = True

        # Fast path for sparse-excluded tracked sources already indexed at current VERSION
        can_reuse_sparse = (
            not path.is_file()
            and filename in skip_worktree
            and (changed_sources is None or filename not in changed_sources)
            and isinstance(entry.get("sha256"), str)
            and len(entry["sha256"]) == 64
            and entry.get("version") == VERSION
            and (ROOT / entry.get("textPath", "")).is_file()
            and selected == prior
        )
        if can_reuse_sparse:
            reused_sparse += 1
            current[filename] = entry
            continue

        if not path.is_file():
            ensure_source_materialized(filename)

        with path.open("rb") as stream:
            digest = hashlib.file_digest(stream, "sha256").hexdigest()
        prior = entry.get("ocrPages", []) if entry.get("sha256") == digest else []
        selected = prior
        file_matches_ocr = False
        if filename in priority and selected != "all":
            selected = sorted(set(selected) | priority[filename])
            file_matches_ocr = True
        if args.ocr_all or args.ocr_subject == path.relative_to(ROOT).parts[1] or (args.ocr_source == filename and not requested):
            selected = "all"
            file_matches_ocr = True
        elif args.ocr_source == filename and selected != "all":
            selected = sorted(set(selected + requested))
            file_matches_ocr = True
        if (entry.get("sha256") != digest or entry.get("version") != VERSION or
                not (ROOT / entry.get("textPath", "")).is_file() or selected != prior):
            entry = extract(path, digest, selected, prior_entry=entry, run_ocr=file_matches_ocr)
        current[filename] = entry
    if args.ocr_source and args.ocr_source not in current:
        parser.error("source not found in tracked materials")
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
    pruned = prune_orphan_markdowns(current)
    atomic(manifest, json.dumps(current, ensure_ascii=False, indent=2) + "\n")
    extra = []
    if reused_sparse:
        extra.append(f"{reused_sparse} sparse-reused")
    if pruned:
        extra.append(f"pruned {pruned} orphan .md files")
    suffix = f" ({', '.join(extra)})" if extra else ""
    print(f"Indexed {len(current)} sources{suffix}")


if __name__ == "__main__":
    main()
