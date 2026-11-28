# Begoodboy — Agent Contract

Study hub for Grade 6 and Grade 5 (2026–2027 Term 1). English is the learners' first language; Arabic-medium subjects (Arabic, Religion, Social Studies) are highest priority.
*(Phased B1–B5 rollout: `docs/indexes/*.json` and `docs/authoring/pipeline.md` activate in **B3**; `validate-content.mjs` in **B2**; `docs/text/` in **B4**; `study-pack.mjs`, `engine-pack.mjs`, `pack.mjs` in **B5**. Before B3, fall back to `README.md` and `latest-summary.md`.)*

## 1. Start Here (<= 3 File Reads Total; 1–2 Reads Typical)

Do NOT explore blindly. This file is auto-loaded and excluded from the read limit:

1. **Read 1 — `docs/indexes/now.json` `[activates in B3]`:** Machine-generated action index: newest note (`date`, `subject`, `docTextPath`, `docTextLine`), upcoming assessments (`date`, `scopeSummary`, `noticeRef`, `noticeLineRange`), verified source PDF paths + printed/PDF page ranges, existing vs missing study pages, `recommendedTemplate`, `recommendedBuilderCmd`, `recommendedCheckCmd`. Stop after Read 1 for status/scope queries. If `staleWarning: true`, `needsVerification: true`, or `needsManualSourceUpload: true`, report it explicitly—never guess.
2. **Read 2 — `docs/authoring/pipeline.md` `[activates in B3]`:** Canonical 8-stage workflow, templates (`study-pack.mjs`, `engine-pack.mjs`, `grammar-blocks`), checkers, and registration rules. Open only when authoring/checking study pages.
3. **Read 3 — `<source-text>`:** Open ONLY the specific extracted page text (`docs/text/<grade>/<subject>/<slug>.md` `[activates in B4]`) or notice (`grade-{5,6}/docs/<id>.md`) cited by `now.json`.
4. **Read 4 (Optional) — `docs/indexes/catalog.json` `[activates in B3]`:** Open ONLY if a full cross-subject catalog (or `docs/indexes/sources.json` `[activates in B3]` / `README.md`) lookup is needed.

## 2. Standing Rules

1. **Layout:** `grade-{5,6}/<subject>/{sources,packs,assessments}/` (ICT is `computer`). Schedules, hubs, `updates.json`, and `docs/*.md` live under `grade-{5,6}/{schedules,revision,docs}/` and `grade-{5,6}/updates.json` (read-only live sync contract—never alter schema/paths).
2. **One Source Copy:** Keep one canonical source under `<grade>/<subject>/sources/`. Never duplicate PDFs, ZIPs, or base64 bundles across packs.
3. **Books & Citations Only:** Content comes strictly from school/Ministry books in this repo. Every fact and scored item must cite `source` (repo path), `page` (PDF + printed), and `verifiedBy`.
4. **Assessment Scoring (MCQ/TF Only):** Scored items MUST be single-correct **MCQ** or **True/False** only (`Q.mcq`, `Q.tf`, `Q.word`, `Q.match`). Spoken recall (`recall`) and unresolved items (`Q.open`, `answer: null`) MUST remain strictly unscored (`S.total === 0` when recall-only). Never use `Q.multi`.
5. **Git Rules:** Never rewrite Git history (`reset --hard`, `rebase`, `commit --amend` on published history) or push/publish/deploy without explicit owner approval. Keep local batch commits logical. **Audit Guard:** Never modify files or commit during read-only audits.
6. **Shared Engine & Offline `file://`:** Keep `app/engine/` offline (`file://`) safe: relative `<script src>` (`window.*`) and `<img src>` (`.webp`), never `fetch()` local JSON, zero symlinks, zero external CDNs. Keep `app/lessons/` ICT copies synced in `grade-{5,6}/computer/packs/` `[activates in B5]`. For `playwright-skill`, run `npm run setup` in its untracked skill folder or pass repo-root `NODE_PATH` (`node_modules/` is excluded from `.agents/skills/`).
7. **Canonical Weeks:** Anchor weekly logic to `Africa/Cairo` ISO Sunday `weekStart` (`YYYY-MM-DD`); treat portal week numbers (`Week 10` vs `Week 11`) as display labels only.

## 3. Document Intelligence & Image-Check Rule

- Search extracted text under `docs/text/` `[activates in B4]` with `rg -n` and check `docs/text/manifest.json` `[activates in B4]` for `quality` (`ok | check | failed`) and `pageMap` (PDF vs printed offset).
- **Text is for locating pages only.** When `pdfStatus != "ok"`, `needsVerification: true`, `quality != "ok"`, or before authoring any scored answer, table, diagram, underlined/handwritten key, or Arabic/Religion text, render and inspect the original page (`pdftoppm -f N -l N -r 200 -png <pdf>` in scratch/temp, deleting temp PNGs after). Record `verifiedBy: "image"`.

## 4. Skip List (Never Read Whole Files Directly)

Skip noisy/binary categories (~99.6% of repo bytes):
- `**/*.pdf` -> use `pdfinfo`, single-page `pdftotext -f N -l N`, `pdftoppm -f N -l N`, or `docs/text/` `[activates in B4]`.
- `grade-*/**/*.html` > 300 KB -> inspect builder inputs in `app/` or `tools/source/`.
- `**/*.{pptx,docx,doc,zip,m4a,mp3,mp4,jpg,jpeg,png,webp}` -> never open raw; inspect single raster only when verifying a page.
- `**/assessment-pages.json` -> inspect keys only.
- `app/lessons/grade-6/science/chapter-*.js` -> read `tools/source/science/`.
- `grade-*/docs/*.md` -> open only the exact ID cited by `now.json` or `latest-summary.md`.
- `.agents/skills/**`, `.claude/skills/**` (3rd-party), `docs/provenance/portal/**` -> open only when running that skill/audit.
- Raw `grade-*/updates.json` -> read `docs/indexes/now.json` `[activates in B3]` (or query via Python/Node/jq).

## 5. Verification Commands

Run relevant checks before committing:
- `node tools/sync-skills.mjs --check` — `.agents/skills/` vs `.claude/skills/` parity
- `node tools/check/lessons.js grade6` / `grade5` — Engine lessons in headless Chromium (pass `grade6`/`grade5`, not `grade-6`)
- `node tools/check/validate-content.mjs` `[activates in B2]` — Links, `#fragment` anchors, `index.html` reachability, citations, drift
- `node tools/index/build-indexes.mjs --check` `[activates in B3]` — `docs/indexes/*.json` and `README.md` freshness
- `node tools/check/pack.mjs <html-path>` `[activates in B5]` — Offline pack check
- `node .claude/skills/a11y-core/scripts/test-findings-contract.mjs` — `a11y-core` findings contract
