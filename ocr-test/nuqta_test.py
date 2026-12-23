#!/usr/bin/env python3
"""Nuqta OCR test on Grade 5 Arabic book pages 28 and 32 (Begoodboy).

Same scoring as the Dec 19 test (Ocr project RESULTS.md): pages rendered at 250 DPI,
reference = the PDF's embedded text layer (pdftotext), vowel marks counted per page.
Crops = the two-column exercise rows, right and left column read separately.

Usage: python3 nuqta_test.py MODEL PDF OUTDIR      (MODEL: 0.8b or 4b)
"""
import collections, difflib, json, pathlib, subprocess, sys, time, unicodedata

from PIL import Image
from nuqta import OCR

PAGES = [28, 32]
# (left, top, right, bottom) as fractions of the 250-DPI page (1969x2756 px); checked by eye on the renders.
CROPS = {
    28: {"right": (0.630, 0.250, 0.955, 0.357), "left": (0.086, 0.250, 0.416, 0.357)},   # exercise 1 rows
    32: {"right": (0.579, 0.503, 0.955, 0.633), "left": (0.086, 0.503, 0.406, 0.633)},   # exercise 5 rows
}
MARKS = {'\u064B': 'fathatan', '\u064C': 'dammatan', '\u064D': 'kasratan', '\u064E': 'fatha',
         '\u064F': 'damma', '\u0650': 'kasra', '\u0651': 'shadda', '\u0652': 'sukun', '\u0670': 'dagger alif'}


def norm(t):
    t = unicodedata.normalize('NFKC', t).replace('\u0640', '')
    return ''.join(c for c in t if not c.isspace() and not c.isascii() or c.isdigit())


def arabic_only(t):
    return ''.join(c for c in t if '\u0600' <= c <= '\u06FF')


def strip_marks(t):
    return ''.join(c for c in t if c not in MARKS)


def nmarks(t):
    return sum(1 for c in t if c in MARKS)


def ratio(a, b):
    return round(difflib.SequenceMatcher(None, a, b, autojunk=False).ratio(), 3)


def main(model, pdf, outdir):
    out = pathlib.Path(outdir)
    out.mkdir(parents=True, exist_ok=True)
    t0 = time.time()
    ocr = OCR(model, backend="transformers")
    report = {"model": model, "load_seconds": round(time.time() - t0, 1), "pages": {}}
    print("loaded", model, report["load_seconds"], "s", flush=True)
    for p in PAGES:
        png = out / f"page-{p}.png"
        subprocess.run(["pdftoppm", "-f", str(p), "-l", str(p), "-r", "250", "-png", "-singlefile",
                        pdf, str(png)[:-4]], check=True)
        ref = subprocess.run(["pdftotext", "-f", str(p), "-l", str(p), pdf, "-"],
                             capture_output=True, text=True).stdout
        refA = arabic_only(norm(ref))
        page = {"reference_marks": nmarks(refA)}
        im = Image.open(png).convert("RGB")
        # whole page
        t = time.time()
        res = ocr.read(im)
        txt = res.text
        page["full_seconds"] = round(time.time() - t, 1)
        (out / f"page-{p}.nuqta-{model}.full.txt").write_text(txt)
        a = arabic_only(norm(txt))
        page["full"] = {"marks": nmarks(a),
                        "letters_similarity": ratio(strip_marks(refA), strip_marks(a)),
                        "mark_sequence_similarity": ratio(''.join(c for c in refA if c in MARKS),
                                                          ''.join(c for c in a if c in MARKS)),
                        "flags": [k for k in ("looped", "fallback", "empty", "failed") if getattr(res.pages[0], k)]}
        print(p, "full", json.dumps(page["full"]), page["full_seconds"], "s", flush=True)
        print(txt, flush=True)
        # column crops
        page["crops"] = {}
        for side, box in CROPS[p].items():
            t = time.time()
            r = ocr.read(im, region=box)
            ct = r.text
            (out / f"page-{p}.nuqta-{model}.crop-{side}.txt").write_text(ct)
            page["crops"][side] = {"seconds": round(time.time() - t, 1), "marks": nmarks(arabic_only(norm(ct)))}
            print(p, "crop", side, json.dumps(page["crops"][side]), flush=True)
            print(ct, flush=True)
        report["pages"][p] = page
    report["warnings"] = ocr.warnings
    (out / f"report-{model}.json").write_text(json.dumps(report, ensure_ascii=False, indent=1))
    print(json.dumps(report, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main(*sys.argv[1:4])
