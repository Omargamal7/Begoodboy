#!/usr/bin/env bash
# Run from a Linux cloud checkout. No interactive shell configuration required.
set -euo pipefail
cd "$(dirname "$0")/../.."

missing=()
for pkg in poppler-utils poppler-data antiword tesseract-ocr tesseract-ocr-ara tesseract-ocr-eng; do
  if [[ $(dpkg-query -W -f='${Status}' "$pkg" 2>/dev/null || true) != 'install ok installed' ]]; then
    missing+=("$pkg")
  fi
done
if (( ${#missing[@]} )); then
  elevate=()
  if (( EUID != 0 )); then elevate=(sudo); fi
  "${elevate[@]}" apt-get update
  "${elevate[@]}" env DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends "${missing[@]}"
fi

check_python() { python3 -c 'import pypdfium2, fitz, PIL'; }
if ! check_python 2>/dev/null; then
  PIP_BREAK_SYSTEM_PACKAGES=1 python3 -m pip install --no-input pypdfium2 pymupdf pillow
  check_python
fi

for tool in antiword pdftoppm pdftotext pdfinfo; do command -v "$tool" >/dev/null; done
languages=$(tesseract --list-langs)
for lang in ara eng; do grep -Fxq "$lang" <<< "$languages"; done

# Keep both isolated runners and the repository checkers on the locked version.
export PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
version_of() { node -p 'require(process.argv[1]).version' "$PWD/$1/node_modules/playwright/package.json" 2>/dev/null; }
for skill in .claude/skills/playwright-skill .agents/skills/playwright-skill; do
  version=$(node -p 'require(process.argv[1]).packages["node_modules/playwright"].version' "$PWD/$skill/package-lock.json")
  if [[ $(version_of "$skill" || true) != "$version" ]]; then
    npm ci --prefix "$skill" --no-audit --no-fund
  fi
  (cd "$skill" && node -e 'require("./node_modules/playwright")')
done
if [[ $(version_of . || true) != "$version" ]]; then
  npm install --no-save --no-package-lock --no-audit --no-fund "playwright@$version"
fi
unset PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD

# Use Playwright's own browser cache so fresh shells need no exports.
smoke() {
  node -e 'require("playwright").chromium.launch({headless:true}).then(b => b.close()).catch(e => { console.error(e); process.exitCode=1; })'
}
if ! smoke 2>/dev/null; then
  node node_modules/playwright/cli.js install chromium
  smoke
fi
echo "Begoodboy cloud setup ready (Playwright $version, Chromium launch verified)"
