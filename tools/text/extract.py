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


FLAT_NAME = re.compile(r"[BMAWR]\d{2,3}-[^/]+")


def is_school_path(rel):
    """True for grade-N/<subject>/sources/..., grade-N/<subject>/toddle/... or a flat prefixed file."""
    parts = Path(rel).parts
    if len(parts) >= 4 and parts[2] in ("sources", "toddle"):
        return True
    return len(parts) == 3 and bool(FLAT_NAME.fullmatch(parts[2])) and not parts[2].lower().endswith(".md")


def resolve_text_path(source, text_path=None):
    """Allow the source's exact canonical sidecar or a legacy grade text path."""
    rel = Path(source)
    if (rel.is_absolute() or ".." in rel.parts or len(rel.parts) < 3
            or rel.parts[0] not in {"grade-5", "grade-6"}
            or not is_school_path(rel) or rel.suffix.lower() not in FORMATS):
        raise ValueError(f"Invalid extraction source: {source}")
    sidecar = Path(str(rel) + ".md")
    target = Path(text_path) if text_path is not None else sidecar
    legacy_root = DEST.relative_to(ROOT) / rel.parts[0] / rel.parts[1]
    if (target.is_absolute() or ".." in target.parts or target.suffix != ".md"
            or (target != sidecar and not target.is_relative_to(legacy_root))):
        raise ValueError(f"Invalid extracted text path for {source}: {target}")
    absolute = ROOT / target
    if absolute.resolve() != ROOT.resolve() / target:
        raise ValueError(f"Symlink in extracted text path for {source}: {target}")
    return absolute


def sparse_text_path(target):
    if target.is_file():
        return False
    listing = output("git", "--literal-pathspecs", "ls-files", "-v", "-z",
                     "--", target.relative_to(ROOT).as_posix())
    return listing.startswith("S ")


def hydrate_sparse_text(target):
    if sparse_text_path(target):
        ensure_source_materialized(target.relative_to(ROOT).as_posix())


def parse_sections(md_path):
    """Parse existing page-numbered markdown into {page_num: text}."""
    if not md_path.is_file():
        return {}
    return parse_section_text(md_path.read_text(encoding="utf-8", errors="replace"))


def parse_section_text(raw):
    matches = list(SECTION_RE.finditer(raw))
    out = {}
    for i, m in enumerate(matches):
        num = int(m.group(1))
        start = m.end()
        end = matches[i + 1].start() if i + 1 < len(matches) else len(raw)
        out[num] = raw[start:end].strip()
    return out


# A machine-produced "ok"/"verified" is not a source review. These are
# explicit provenance markers recorded by the existing manual review flows.
MANUAL_REVIEW_REASONS = {"direct-visual-transcription", "listed-corrections-applied"}


def explicitly_reviewed(page):
    return (page.get("ocrStatus") == "source-reviewed"
            or page.get("verifiedBy") == "image"
            or bool(page.get("sourceReview"))
            or bool(MANUAL_REVIEW_REASONS & set(page.get("reasons") or [])))


def review_claims(policy, source, record):
    entry = (policy.get("sourceReviewedPages") or {}).get(source) or {}
    return ({p["page"] for p in record.get("pages", []) if explicitly_reviewed(p)}
            | {int(n) for n in (entry.get("pageTextSha256") or {})})


def review_protection(policy, source, record, *, source_digest=None):
    """Fail closed on reviewed text drift; a missing pin is not permission to OCR."""
    claimed = review_claims(policy, source, record)
    if not claimed:
        return set()
    entry = (policy.get("sourceReviewedPages") or {}).get(source) or {}
    hashes = entry.get("pageTextSha256") or {}
    expected_sha = entry.get("sourceSha256")
    def reject(reason):
        raise ValueError(f"Reviewed transcription protected: {source}: {reason}. "
                         "Re-review the source/page and update its pin deliberately")

    if not expected_sha or expected_sha != record.get("sha256"):
        reject("missing or changed source SHA-256 pin")
    source_path = ROOT / source
    if source_digest is None and source_path.is_file():
        with source_path.open("rb") as stream:
            source_digest = hashlib.file_digest(stream, "sha256").hexdigest()
    if source_digest is not None and source_digest != expected_sha:
        reject("source SHA-256 changed")
    if source_digest is None and record.get("sourceBlob"):
        # A sparse checkout must not bless an updated staged source with an old pin.
        listing = output("git", "--literal-pathspecs", "ls-files", "-s", "--", source)
        if not listing or listing.split()[1] != record["sourceBlob"]:
            reject("staged source blob changed")

    md_path = resolve_text_path(source, record["textPath"])
    if sparse_text_path(md_path):
        raw = output("git", "show", ":" + md_path.relative_to(ROOT).as_posix())
    elif md_path.is_file():
        raw = md_path.read_text(encoding="utf-8")
    else:
        reject("reviewed text file is missing")
    sections = parse_section_text(raw)
    section_numbers = [int(m.group(1)) for m in SECTION_RE.finditer(raw)]
    manifest_pages = {p["page"] for p in record.get("pages", [])}
    bad = sorted(n for n in claimed if n not in manifest_pages or n not in sections
                 or section_numbers.count(n) != 1 or not hashes.get(str(n))
                 or hashes[str(n)] != hashlib.sha256(sections[n].encode("utf-8")).hexdigest())
    if bad:
        reject("missing or changed page text pin(s) " + ", ".join(map(str, bad)))
    return claimed


def reject_unregistered_companion(source, prior_entry):
    """Never treat a manually created, unregistered companion as disposable."""
    if prior_entry:
        return
    target = resolve_text_path(source)
    if target.is_file():
        raw = target.read_text(encoding="utf-8")
    elif sparse_text_path(target):
        raw = output("git", "show", ":" + target.relative_to(ROOT).as_posix())
    else:
        return
    if raw.strip():
        raise ValueError(f"Existing transcription has no manifest record: {source}. "
                         "Preserve it and reconcile its provenance before extraction")


def preserve_reviewed_markdown(target, generated, protected):
    """Keep original preamble and full reviewed section bytes on mixed-page writes."""
    if not protected:
        return generated
    existing = target.read_text(encoding="utf-8")
    old_matches = list(SECTION_RE.finditer(existing))
    new_matches = list(SECTION_RE.finditer(generated))
    old_sections = parse_section_text(existing)
    new_sections = parse_section_text(generated)
    if any(n not in old_sections or n not in new_sections
           or old_sections[n] != new_sections[n] for n in protected):
        raise ValueError(f"Refusing to overwrite or remove reviewed sections: {target}")
    old_raw = {int(m.group(1)): existing[m.start():old_matches[i + 1].start()
               if i + 1 < len(old_matches) else len(existing)] for i, m in enumerate(old_matches)}
    return existing[:old_matches[0].start()] + "".join(
        old_raw[int(m.group(1))] if int(m.group(1)) in protected else
        generated[m.start():new_matches[i + 1].start() if i + 1 < len(new_matches) else len(generated)]
        for i, m in enumerate(new_matches))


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
    target = resolve_text_path(relative, (prior_entry or {}).get("textPath"))
    reject_unregistered_companion(relative.as_posix(), prior_entry)
    hydrate_sparse_text(target)

    policy_file = DEST / "ocr-policy.json"
    policy = json.loads(policy_file.read_text()) if policy_file.is_file() else {}
    protected = review_protection(policy, relative.as_posix(), prior_entry or {}, source_digest=digest)

    # Preserve already-OCR'd pages when sha256 matches. Reviewed pages are
    # also preserved even when a native extraction/OCR selection is changed.
    preserved_meta = {}
    preserved_text = {}
    if prior_entry and prior_entry.get("sha256") == digest:
        preserved_text = parse_sections(target)
        for p in prior_entry.get("pages", []):
            if p.get("page") in preserved_text and (
                    p.get("method") in ("ocr", "vision-llm")
                    or p.get("ocrStatus") in ("source-reviewed", "verified")
                    or p["page"] in protected):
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

    generated = f"# {relative.as_posix()}\n\n" + "\n".join(sections)
    # Recheck at the write boundary (including any intervening manual edit).
    protected = review_protection(policy, relative.as_posix(), prior_entry or {})
    reject_unregistered_companion(relative.as_posix(), prior_entry)
    atomic(target, preserve_reviewed_markdown(target, generated, protected))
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


SOURCE_PATHSPEC = "grade-*/**/sources/**"
# Flat school files sit directly in the subject folder with a B/M/A/W/R + number prefix.
FLAT_PATHSPECS = [f":(glob)grade-{g}/*/{c}[0-9][0-9]*-*" for g in "56" for c in "BMAWR"]
# Toddle downloads sit in grade-N/<subject>/toddle/<bucket>/ (older ones under sources/toddle/).
FLAT_PATHSPECS += [f":(glob)grade-{g}/*/toddle/**" for g in "56"]


def tracked_sources():
    """Map supported stage-0 paths to (Git blob, sparse-excluded)."""
    entries = {}
    for line in output("git", "ls-files", "-s", "-v", "-z", "--", SOURCE_PATHSPEC, *FLAT_PATHSPECS).split("\0"):
        if not line:
            continue
        meta, filename = line.split("\t", 1)
        flag, _mode, blob, stage = meta.split()
        if Path(filename).suffix.lower() not in FORMATS:
            continue
        if stage != "0":
            raise ValueError(f"Cannot extract unresolved source: {filename}")
        entries[filename] = (blob, flag == "S")
    return entries


def reusable_sparse_entry(filename, blob, excluded, entry):
    text_path = entry.get("textPath")
    digest = entry.get("sha256")
    return (
        excluded
        and not (ROOT / filename).is_file()
        and entry.get("sourceBlob") == blob
        and isinstance(digest, str)
        and re.fullmatch(r"[0-9a-f]{64}", digest) is not None
        and entry.get("version") == VERSION
        and isinstance(text_path, str)
        and ((target := resolve_text_path(filename, text_path)).is_file() or sparse_text_path(target))
    )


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
        # Use the index. A new or replaced attachment can be staged before
        # extraction; restoring HEAD would lose it or read the old bytes.
        ["git", "--literal-pathspecs", "restore", "--worktree", "--ignore-skip-worktree-bits", "--", filename],
        cwd=ROOT,
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
    )
    if not path.is_file():
        raise FileNotFoundError(f"Failed to materialize tracked source: {filename}")
    return path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--priority", action="store_true", help="OCR flagged pages in mapped assessment ranges")
    parser.add_argument("--ocr-all", action="store_true", help="OCR all non-ok pages across all tracked sources (cached by SHA-256)")
    parser.add_argument("--ocr-subject", help="OCR flagged pages for this subject only")
    parser.add_argument("--ocr-source", help="OCR flagged pages in one canonical source")
    parser.add_argument("--pages", help="PDF pages, e.g. 41-81 or 4,9")
    parser.add_argument("--needs-tools", action="store_true", help="Print true if native extraction might need tools; does not materialize sources or write output")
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
    sources = tracked_sources()
    if args.needs_tools:
        print("true" if any(not reusable_sparse_entry(name, blob, excluded, old.get(name, {}))
                            for name, (blob, excluded) in sources.items()) else "false")
        return
    # Preflight all protected tracked sources before writing any transcription.
    # This also validates reviewed pages on the sparse-cache fast path.
    policy_file = DEST / "ocr-policy.json"
    policy = json.loads(policy_file.read_text()) if policy_file.is_file() else {}
    for filename in sources:
        review_protection(policy, filename, old.get(filename, {}))
        reject_unregistered_companion(filename, old.get(filename, {}))

    dirty = set(output("git", "ls-files", "-m", "-z", "--", SOURCE_PATHSPEC, *FLAT_PATHSPECS).split("\0"))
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
    reused_sparse = 0
    for filename, (blob, excluded) in sorted(sources.items()):
        path = ROOT / filename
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

        # Use the actual Git blob, not the event's comparison range:
        # a queued, missed, or manual run may start with an older manifest.
        if selected == prior and reusable_sparse_entry(filename, blob, excluded, entry):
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
        target = resolve_text_path(filename, entry.get("textPath"))
        hydrate_sparse_text(target)
        if (entry.get("sha256") != digest or entry.get("version") != VERSION or
                not target.is_file() or not entry.get("textPath") or selected != prior):
            entry = extract(path, digest, selected, prior_entry=entry, run_ocr=file_matches_ocr)
        if filename in dirty:
            entry.pop("sourceBlob", None)
        else:
            entry["sourceBlob"] = blob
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
