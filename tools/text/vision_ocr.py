#!/usr/bin/env python3
"""Resumable local Vision-LLM OCR CLI for flagged pages in docs/text/manifest.json.

Targets pages with quality in ("failed", "check") using Gemini Flash (default, via
GEMINI_API_KEY) or Claude (--provider claude, via ANTHROPIC_API_KEY) as an optional
second-pass engine for hard Arabic/German/math/table pages.

Updates docs/text/<...>.md and docs/text/manifest.json atomically after each file
(and on KeyboardInterrupt) so interrupted runs resume cleanly without re-processing
completed pages.
"""

import argparse
import base64
from collections import defaultdict
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request

from arabic_qa import inspect_page
from extract import DEST, ROOT, atomic, parse_sections

IMAGE_EXTS = {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp"}
SUPPORTED_OCR_EXTS = {".pdf", ".png", ".jpg", ".jpeg", ".webp"}
DEFAULT_MODELS = {
    "gemini": "gemini-2.5-flash",
    "claude": "claude-sonnet-4-20250514",
    "claude-cli": "sonnet",
}

OCR_PROMPT = (
    "You are a faithful document OCR transcriber for school worksheets, textbooks, and model answers "
    "(Arabic, English, German, Mathematics, Science, Social Studies, Religion, ICT).\n"
    "Transcribe ALL visible text on this page into clean, reading-order-preserving Markdown:\n"
    "- Preserve headings, numbered questions, multiple-choice options, handwritten answers, and tables (as Markdown tables).\n"
    "- Keep Arabic, English, and German text exactly as written without translating or correcting grammar.\n"
    "- Preserve math expressions, fractions, exponents, and symbols clearly (e.g., 3/4, x^2, 3.45 x 10).\n"
    "- Do NOT invent, guess, or hallucinate missing or cut-off text; mark truly unreadable spans as [illegible].\n"
    "- Dotted answer lines are not text: omit the dots and write only what is handwritten on them. Keep a decimal point only if it is clearly part of the handwritten number; if unsure, write [illegible]. Never correct an answer using the math.\n"
    "- Output ONLY the transcribed page content (no preamble, no ```markdown wrapper fences)."
)


def parse_page_spec(spec):
    pages = set()
    for part in spec.split(","):
        part = part.strip()
        if not part:
            continue
        if "-" in part:
            lo, hi = part.split("-", 1)
            lo_i, hi_i = int(lo), int(hi)
            if lo_i < 1 or hi_i < lo_i:
                raise ValueError(f"Invalid page range: {part}")
            pages.update(range(lo_i, hi_i + 1))
        else:
            p = int(part)
            if p < 1:
                raise ValueError(f"Invalid page number: {part}")
            pages.add(p)
    return pages


def extract_page_image(source_path, page_num, dpi=200):
    """Return the complete rendered PDF page or the original standalone image."""
    ext = source_path.suffix.lower()
    if ext in IMAGE_EXTS:
        return source_path.read_bytes(), IMAGE_EXTS[ext]

    if ext != ".pdf":
        raise ValueError(f"Unsupported OCR file type: {ext}")

    # Render the whole page so visible text and annotations over images survive.
    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        prefix = tmp_dir / "page"
        subprocess.run(
            ["pdftoppm", "-f", str(page_num), "-l", str(page_num), "-r", str(dpi),
             "-singlefile", "-png", str(source_path), str(prefix)],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        return prefix.with_suffix(".png").read_bytes(), "image/png"


def _post_json_with_retry(url, headers, payload, retries=4):
    data = json.dumps(payload).encode("utf-8")
    delay = 2.0
    for attempt in range(retries):
        req = urllib.request.Request(url, data=data, headers=headers, method="POST")
        try:
            with urllib.request.urlopen(req, timeout=90) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            body = e.read().decode("utf-8", "replace")[:300]
            if e.code in (429, 500, 502, 503, 504) and attempt + 1 < retries:
                time.sleep(delay)
                delay *= 2
                continue
            raise RuntimeError(f"HTTP {e.code} from {url.split('?')[0]}: {body}") from e
        except urllib.error.URLError as e:
            if attempt + 1 < retries:
                time.sleep(delay)
                delay *= 2
                continue
            raise RuntimeError(f"Network error calling {url.split('?')[0]}: {e}") from e


def call_gemini(img_bytes, mime_type, model, api_key):
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
    payload = {
        "contents": [{
            "parts": [
                {"text": OCR_PROMPT},
                {"inline_data": {"mime_type": mime_type, "data": base64.b64encode(img_bytes).decode("ascii")}},
            ]
        }],
        "generationConfig": {"temperature": 0.0},
    }
    resp = _post_json_with_retry(url, {"Content-Type": "application/json"}, payload)
    cands = resp.get("candidates") or []
    if not cands:
        raise RuntimeError(f"Gemini returned no candidates: {json.dumps(resp)[:200]}")
    parts = (cands[0].get("content") or {}).get("parts") or []
    text = "\n".join(p.get("text", "") for p in parts if isinstance(p, dict)).strip()
    return strip_code_fences(text)


def call_claude(img_bytes, mime_type, model, api_key):
    url = "https://api.anthropic.com/v1/messages"
    payload = {
        "model": model,
        "max_tokens": 4096,
        "temperature": 0.0,
        "messages": [{
            "role": "user",
            "content": [
                {
                    "type": "image",
                    "source": {
                        "type": "base64",
                        "media_type": mime_type,
                        "data": base64.b64encode(img_bytes).decode("ascii"),
                    },
                },
                {"type": "text", "text": OCR_PROMPT},
            ],
        }],
    }
    headers = {
        "Content-Type": "application/json",
        "x-api-key": api_key,
        "anthropic-version": "2023-06-01",
    }
    resp = _post_json_with_retry(url, headers, payload)
    blocks = resp.get("content") or []
    text = "\n".join(b.get("text", "") for b in blocks if isinstance(b, dict) and b.get("type") == "text").strip()
    return strip_code_fences(text)


def call_claude_cli(img_bytes, mime_type, model):
    ext = ".jpg" if mime_type == "image/jpeg" else ".webp" if mime_type == "image/webp" else ".png"
    with tempfile.TemporaryDirectory() as tmp:
        img_path = Path(tmp) / f"page{ext}"
        img_path.write_bytes(img_bytes)
        prompt = (
            f"Use the Read tool to inspect the image at {img_path}, then transcribe it faithfully.\n\n"
            f"{OCR_PROMPT}"
        )
        cmd = [
            "claude", "-p",
            "--model", model,
            "--output-format", "json",
            "--no-session-persistence",
            "--tools", "Read",
            "--allowedTools", "Read",
            "--strict-mcp-config",
            prompt,
        ]
        res = subprocess.run(cmd, cwd=tmp, capture_output=True, text=True, timeout=150)
        if res.returncode != 0:
            err = (res.stderr or res.stdout or "").strip()[:300]
            raise RuntimeError(f"claude-cli exit {res.returncode}: {err}")
        try:
            response = json.loads(res.stdout)
        except json.JSONDecodeError as exc:
            raise RuntimeError("claude-cli returned invalid JSON") from exc
        if not isinstance(response, dict) or response.get("type") != "result":
            raise RuntimeError("claude-cli returned an unexpected JSON response")
        result = response.get("result")
        if response.get("is_error") is not False or response.get("subtype") != "success":
            detail = result.strip()[:300] if isinstance(result, str) else ""
            raise RuntimeError(f"claude-cli reported {response.get('subtype')}: {detail}")
        transcription = strip_code_fences(result) if isinstance(result, str) else ""
        if not transcription:
            raise RuntimeError("claude-cli returned an empty transcription")
        return transcription


def strip_code_fences(text):
    t = text.strip()
    m = re.match(r"^```(?:markdown|md)?\s*\n(.*?)\n```$", t, re.S)
    return m.group(1).strip() if m else t


def render_markdown(source_rel, is_pdf, page_count, sections_map):
    label = "PDF page" if is_pdf else "Section"
    chunks = [f"## {label} {n}\n\n{sections_map.get(n, '')}\n" for n in range(1, page_count + 1)]
    return f"# {source_rel}\n\n" + "\n".join(chunks)


def page_matches(page_meta, provider, only_reasons, force):
    if page_meta.get("quality") not in ("failed", "check"):
        return False
    if not force:
        if page_meta.get("method") == "vision-llm":
            # Allow --provider claude / claude-cli as an explicit second-pass upgrade over gemini
            if provider not in ("claude", "claude-cli") or page_meta.get("engine") in ("claude", "claude-cli"):
                return False
    if only_reasons:
        if not (set(page_meta.get("reasons") or []) & only_reasons):
            return False
    return True


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--provider", choices=("gemini", "claude", "claude-cli"), default="gemini", help="Vision LLM provider (default: gemini; claude-cli uses Claude Code subscription)")
    parser.add_argument("--model", help="Override default model for selected provider")
    parser.add_argument("--grade", help="Filter by grade (e.g. grade-5, grade-6)")
    parser.add_argument("--subject", help="Filter by subject slug (e.g. mathematics, arabic, german)")
    parser.add_argument("--source", help="Filter to one canonical source path (or exact suffix)")
    parser.add_argument("--pages", help="Comma-separated page numbers/ranges, e.g. 1-5,8")
    parser.add_argument("--only-reasons", help="Comma-separated reason filter, e.g. sparse,hybrid-image,reversed-words")
    parser.add_argument("--limit", type=int, help="Maximum number of pages to OCR in this run")
    parser.add_argument("--dpi", type=int, default=200, help="Render DPI for pdftoppm fallback (default: 200)")
    parser.add_argument("--force", action="store_true", help="Re-OCR pages even if already processed by vision-llm")
    parser.add_argument("--artifact-dir", type=Path, help="Save exact OCR input images for review")
    parser.add_argument("--dry-run", action="store_true", help="Report queued page counts by grade/subject without calling APIs")
    args = parser.parse_args()

    model = args.model or DEFAULT_MODELS[args.provider]
    page_filter = parse_page_spec(args.pages) if args.pages else None
    only_reasons = {r.strip() for r in args.only_reasons.split(",") if r.strip()} if args.only_reasons else None

    manifest_path = DEST / "manifest.json"
    if not manifest_path.is_file():
        parser.error(f"Manifest not found: {manifest_path}")
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))

    # Build queue
    queue = []  # list of (source_rel, [page_nums])
    by_grade_subject = defaultdict(lambda: {"files": 0, "pages": 0})
    by_reason = defaultdict(int)
    total_pages = 0

    for source_rel in sorted(manifest):
        src_path = ROOT / source_rel
        if src_path.suffix.lower() not in SUPPORTED_OCR_EXTS:
            continue
        parts = Path(source_rel).parts
        grade, subject = parts[0], parts[1]
        if args.grade and grade != args.grade:
            continue
        if args.subject and subject != args.subject:
            continue
        if args.source and source_rel != args.source and not source_rel.endswith(args.source):
            continue

        rec = manifest[source_rel]
        matched_pages = []
        for pm in rec.get("pages", []):
            pnum = pm["page"]
            if page_filter and pnum not in page_filter:
                continue
            if page_matches(pm, args.provider, only_reasons, args.force):
                matched_pages.append(pnum)
                for r in (pm.get("reasons") or ["none"]):
                    by_reason[r] += 1

        if matched_pages:
            queue.append((source_rel, matched_pages))
            by_grade_subject[(grade, subject)]["files"] += 1
            by_grade_subject[(grade, subject)]["pages"] += len(matched_pages)
            total_pages += len(matched_pages)

    if args.dry_run:
        print(f"DRY RUN — provider={args.provider} model={model}")
        print(f"Queued: {len(queue)} files, {total_pages} pages" + (f" (capped to --limit {args.limit})" if args.limit else ""))
        print("\nBy grade / subject:")
        for (g, s), stats in sorted(by_grade_subject.items()):
            print(f"  {g}/{s:16s}  {stats['files']:3d} files  {stats['pages']:4d} pages")
        print("\nBy reason tag:")
        for r, cnt in sorted(by_reason.items(), key=lambda kv: (-kv[1], kv[0])):
            print(f"  {r:20s}  {cnt:4d}")
        return

    api_key = ""
    if args.provider in ("gemini", "claude"):
        env_var = "GEMINI_API_KEY" if args.provider == "gemini" else "ANTHROPIC_API_KEY"
        api_key = os.environ.get(env_var, "").strip()
        if not api_key:
            parser.error(f"Missing required environment variable: {env_var}")

    processed = 0
    failed_pages = 0

    for source_rel, page_nums in queue:
        if args.limit is not None and processed >= args.limit:
            break
        rec = manifest[source_rel]
        src_path = ROOT / source_rel
        md_path = ROOT / rec["textPath"]
        sections = parse_sections(md_path)
        pages_by_num = {pm["page"]: pm for pm in rec["pages"]}
        file_dirty = False

        try:
            for pnum in page_nums:
                if args.limit is not None and processed >= args.limit:
                    break
                print(f"[{processed + 1}] {source_rel} p.{pnum} ({args.provider}/{model})...", flush=True)
                img_bytes, mime_type = extract_page_image(src_path, pnum, dpi=args.dpi)
                if args.artifact_dir:
                    suffix = next(ext for ext, media in IMAGE_EXTS.items() if media == mime_type)
                    image_path = args.artifact_dir / source_rel / f"page-{pnum:04d}{suffix}"
                    image_path.parent.mkdir(parents=True, exist_ok=True)
                    image_path.write_bytes(img_bytes)
                if args.provider == "gemini":
                    raw_text = call_gemini(img_bytes, mime_type, model, api_key)
                elif args.provider == "claude":
                    raw_text = call_claude(img_bytes, mime_type, model, api_key)
                else:
                    raw_text = call_claude_cli(img_bytes, mime_type, model)

                cleaned, _, flags = inspect_page(raw_text)
                if args.provider == "claude-cli" and not cleaned:
                    raise RuntimeError("claude-cli transcription was empty after cleanup")
                reasons = sorted(set(flags) | {"verify-ocr"})
                sections[pnum] = cleaned
                pm = pages_by_num[pnum]
                pm["quality"] = "check" if cleaned else "failed"
                pm["method"] = "vision-llm"
                pm["reasons"] = reasons
                pm["engine"] = args.provider
                pm["model"] = model
                if rec.get("ocrPages") != "all":
                    rec["ocrPages"] = sorted(set(rec.get("ocrPages") or []) | {pnum})
                file_dirty = True
                processed += 1
        except KeyboardInterrupt:
            print("\nInterrupted — saving checkpoint...", file=sys.stderr)
            sys.exit(130)
        except Exception as e:
            failed_pages += 1
            print(f"  ERROR on {source_rel} p.{pnum}: {e}", file=sys.stderr)
            if args.provider == "claude-cli":
                break
        finally:
            if file_dirty:
                _checkpoint(source_rel, src_path, md_path, rec, sections, manifest, manifest_path)

    print(f"Done: processed={processed} pages, errors={failed_pages}")
    if args.provider == "claude-cli" and failed_pages:
        sys.exit(1)


def _checkpoint(source_rel, src_path, md_path, rec, sections, manifest, manifest_path):
    md_out = render_markdown(source_rel, src_path.suffix.lower() == ".pdf", len(rec["pages"]), sections)
    atomic(md_path, md_out)
    qualities = {p["quality"] for p in rec["pages"]}
    rec["quality"] = "ok" if qualities == {"ok"} else "failed" if not qualities or qualities == {"failed"} else "check"
    atomic(manifest_path, json.dumps(manifest, ensure_ascii=False, indent=2) + "\n")


if __name__ == "__main__":
    main()
