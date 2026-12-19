#!/usr/bin/env bash
# Dispatch "Deploy filtered GitHub Pages" after a bot push that changed site files.
#
# Why: pushes made with the workflow GITHUB_TOKEN do not start other workflows,
# so deploy-pages.yml's `on: push` never fires for Toddle sync or index refresh
# commits. workflow_dispatch is the documented exception that the token CAN start:
# https://docs.github.com/en/actions/concepts/security/github_token
#
# Usage: tools/build/dispatch-pages-if-site-changed.sh <base-commit>
#   Compares <base-commit>..HEAD against the same paths deploy-pages.yml watches.
#   Needs GH_TOKEN with actions: write and GITHUB_REPOSITORY (set by Actions).
set -euo pipefail

base="${1:?usage: $0 <base-commit>}"
changed="$(git diff --name-only "$base" HEAD)"

# Mirrors deploy-pages.yml `on.push.paths` for files bots can touch.
site_re='^(index\.html|app/|grade-[56]/(.*/)?[^/]+\.html$|grade-[56]/(.*/)?(packs|assessments)/)'

# An archived source may live in a nested packs/ or assessments/ folder.
# These files (including Markdown sidecars) are not served by Pages.
site_changed="$(grep -vE '^grade-[56]/[^/]+/(sources/|toddle/|[BMAWR][0-9]{2,3}-[^/]+$)' <<<"$changed" | grep -E "$site_re" || true)"
if [[ -n "$site_changed" ]]; then
  echo "Site files changed since ${base:0:7}:"
  sed 's/^/  /' <<<"$site_changed"
  gh workflow run deploy-pages.yml --repo "$GITHUB_REPOSITORY" --ref main
  echo "Dispatched deploy-pages.yml on main."
else
  echo "No site files changed since ${base:0:7}; no Pages deploy needed."
fi
