#!/usr/bin/env bash
# Called after rebasing a Toddle commit that extracted source text.
# HEAD^ is now the upstream tip that the commit will be published over.
set -euo pipefail
before_sync="${1:?usage: $0 <pre-sync commit>}"
if git diff --quiet "$before_sync" HEAD^ -- ':(glob)grade-*/**/sources/**' ':(glob)grade-[56]/*/toddle/**' \
    tools/text/extract.py tools/text/arabic_qa.py tools/text/validate_extraction.py \
    docs/text docs/indexes/overrides.json; then
  exit 0
fi
echo "Source-text inputs changed during sync; refreshing before publication."
python3 tools/text/extract.py
python3 tools/text/validate_extraction.py
