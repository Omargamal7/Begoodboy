#!/usr/bin/env python3
"""Build Grade 6’s November grammar page: inline grammar-data.json into template.html.

Usage (from the repository root): python3 -I tools/grammar-blocks/build.py
Output: grade-6/english/assessments/2026-11-26-grammar-test/grammar-blocks.html (one self-contained file)
"""
import json, os, sys
from pathlib import Path

root = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
folder = os.path.join(root, "grade-6/english/assessments/2026-11-26-grammar-test")
data = json.load(open(os.path.join(folder, "grammar-data.json"), encoding="utf-8"))
tpl = open(os.path.join(os.path.dirname(__file__), "template.html"), encoding="utf-8").read()
blob = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
assert tpl.count("/*DATA*/") == 1
out = os.path.join(folder, "grammar-blocks.html")
rendered = tpl.replace("/*DATA*/", blob).encode("utf-8")
if "--check" in sys.argv:
    if not Path(out).is_file() or Path(out).read_bytes() != rendered:
        sys.exit("Generated output differs: " + os.path.relpath(out, root))
else:
    Path(out).write_bytes(rendered)
    print("wrote", os.path.relpath(out, root))
