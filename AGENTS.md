# Begoodboy — Agent Contract

Study hub for Grade 6 and Grade 5 (2026–2027 Term 1). English is the learners' first language; Arabic-medium subjects (Arabic, Religion, Social Studies) are highest priority.

## 1. Start Here (<= 3 File Reads Total; 1–2 Reads Typical)

Do NOT explore blindly. This file is auto-loaded and excluded from the read limit:

1. **Read 1 — `docs/indexes/now.json`:** Action index: newest note (report both `newestDatedAnnouncement` and `newestNote` when they differ), upcoming assessments, verified PDF/printed ranges, existing vs missing pages, `recommendedTemplate`, `recommendedInitCmd`, `recommendedBuilderCmd`, `recommendedCheckCmd`. Report `staleWarning`, `needsVerification`, and `needsManualSourceUpload` (`manualSourceUploadReason`)—never guess. For each upcoming assessment, check whether its `recommendedBuilderCmd` input JSON exists under `tools/source/revision/` (never assume); if missing, include `recommendedInitCmd` (`--init`) and note the JSON must be populated from verified sources before building. `noticeLineRange` counts lines of `noticeTextRef` (the extracted notice in `docs/text/`). Verify every cited line in `now.json` and `pipeline.md` via one batched `grep_search` per file where possible (never estimate).
2. **Read 2 — `docs/authoring/pipeline.md`:** Read in full when authoring, checking, or answering workflow/recipe questions (Read 3 spare; max 3 distinct reads). Enumerate all 8 stages (`pdftoppm`, `--init`, `--audit`, build, `index.html` link, `build-indexes.mjs`, `pack.mjs`, `validate-content.mjs --no-browser`) and every pedagogy/accessibility rule (modelled + guided + independent practice, optional 3–5 `warmup`, MCQ/TF-only scoring, oral/unresolved unscored, book language, spoken preview, short sittings).
3. **Read 3 (Final Read — ONE File Max):** Open ONE file—EITHER the cited extracted text (`docs/text/<grade>/<subject>/<slug>.md`) or notice (`grade-{5,6}/docs/<id>.md`), OR one cross-subject index (`docs/indexes/catalog.json`, `docs/indexes/sources.json`, or `README.md`). Never open a 4th distinct file; report insufficient evidence if the budget is exhausted.

## 2. Standing Rules

1. **Layout:** `grade-{5,6}/<subject>/` holds the school files flat, each named with a type letter and number: `B` books, `M` model answers, `A` assessments, `W` weekly, `R` revision (for example `B01-ministry-textbook.pdf`, transcript `B01-ministry-textbook.pdf.md` beside it). Built pages stay in `packs/` and `assessments/`; Toddle downloads live in `grade-{5,6}/<subject>/toddle/`, in the bucket subfolders the sync writes; a Toddle file may be moved or renamed only together with every `sourcePath` record for it in `grade-{5,6}/toddle-pdfs.json` and its other references, or the sync downloads it again. Older downloads not yet moved still sit in `sources/toddle/`, and subjects not yet flattened still use `sources/` (ICT is `computer`). The live feed is `grade-{5,6}/updates.json` (read-only live sync contract—never alter the schema or the files' own paths; each attachment's `sourcePath` there follows its `toddle-pdfs.json` record, which the sync copies on every run). The sync saves only subject courses, and a `toddle-pdfs.json` record with status `removed` marks a file deleted on purpose, which the sync never downloads again.
2. **One Source Copy:** Keep one canonical source, either flat in `<grade>/<subject>/` with its letter prefix or under `<grade>/<subject>/sources/`. Never duplicate PDFs, ZIPs, or base64 bundles across packs.
3. **Books & Citations Only:** Content comes strictly from school/Ministry books in this repo. Every fact and scored item must cite `source` (repo path), `page` (PDF + printed), and `verifiedBy`.
4. **Assessment Scoring (MCQ/TF Only):** Scored items MUST be single-correct **MCQ** or **True/False** only (`Q.mcq`, `Q.tf`, `Q.word`, `Q.match`). Spoken recall (`recall`) and unresolved items (`Q.open`, `answer: null`) MUST remain strictly unscored (`S.total === 0` when recall-only). Never use `Q.multi`.
5. **Git Rules:** Never rewrite Git history (`reset --hard`, `rebase`, `commit --amend` on published history) or push/publish/deploy without explicit owner approval. Keep local batch commits logical. **Audit Guard:** Never modify files or commit during read-only audits.
6. **Shared Engine & Offline `file://`:** Keep `app/engine/` offline (`file://`) safe: relative `<script src>` (`window.*`) and `<img src>` (`.webp`), never `fetch()` local JSON, zero symlinks, zero external CDNs. Keep `app/lessons/` ICT copies synced in `grade-{5,6}/computer/packs/`. For `playwright-skill`, run `npm run setup` in its untracked skill folder or pass repo-root `NODE_PATH` (`node_modules/` is excluded from `.agents/skills/`).
7. **Canonical Weeks:** Anchor weekly logic to `Africa/Cairo` ISO Sunday `weekStart` (`YYYY-MM-DD`); treat portal week numbers (`Week 10` vs `Week 11`) as display labels only.

8. **Shared Study Page Naming:** Generated revision packs, explanations, exercises and other shared learner-facing pages are grade/subject-neutral, not addressed or dedicated to a particular pupil; classmates should feel equally welcome to use them. This is a presentation convention, not a requirement to anonymize the entire repository. Preserve original school sources, transcription and names occurring as genuine academic content. Normal learner names are appropriate in private reports and authenticated family/profile features. Continue protecting credentials, restricted account data and genuinely unauthorized disclosures. Operational reports should mention a naming issue only when a shared generated page is actually pupil-personalized; avoid routine privacy/redaction commentary.\n\n## 3. Document Intelligence & Image-Check Rule

- Search extracted text under `docs/text/` with `rg -n` and check `docs/text/manifest.json` for `quality` (`ok | check | failed`) and `pageMap` (PDF vs printed offset).
- **Text is for locating pages only.** When `pdfStatus != "ok"`, `needsVerification: true`, `quality != "ok"`, or before authoring any scored answer, table, diagram, underlined/handwritten key, or Arabic/Religion text, render and inspect the original page (`pdftoppm -f N -l N -r 200 -png <pdf>` in scratch/temp, deleting temp PNGs after). Record `verifiedBy: "image"`.

## 4. Skip List (Never Read Whole Files Directly)

Skip noisy/binary categories (~99.6% of repo bytes):
- `**/*.pdf` -> use `pdfinfo`, single-page `pdftotext -f N -l N`, `pdftoppm -f N -l N`, or `docs/text/`.
- `grade-*/**/*.html` > 300 KB -> inspect builder inputs in `app/` or `tools/source/`.
- `**/*.{pptx,docx,doc,zip,m4a,mp3,mp4,jpg,jpeg,png,webp}` -> never open raw; inspect single raster only when verifying a page.
- `**/assessment-pages.json` -> inspect keys only.
- `app/lessons/grade-6/science/chapter-*.js` -> read `tools/source/science/`.
- `grade-*/docs/*.md` -> open only the exact ID cited by `now.json` or `latest-summary.md`.
- `.agents/skills/**`, `.claude/skills/**` (3rd-party), `docs/provenance/portal/**` -> open only when running that skill/audit.
- Raw `grade-*/updates.json` -> read `docs/indexes/now.json` (or query via Python/Node/jq).

## 5. Verification Commands

Run relevant checks before committing:
- `node tools/sync-skills.mjs --check` — `.agents/skills/` vs `.claude/skills/` parity
- `node tools/check/lessons.js grade6` / `grade5` — Engine lessons in headless Chromium (pass `grade6`/`grade5`, not `grade-6`)
- `node tools/check/validate-content.mjs` — Links, `#fragment` anchors, `index.html` reachability, citations, drift
- `node tools/check/scored-citations.mjs` — every scored MCQ/TF item cites a source path and page (runs inside `validate-content.mjs`; old uncited items are listed in `tools/check/scored-citations-baseline.json` and only new ones fail; `--list` shows them)
- `node tools/index/build-indexes.mjs --check` — `docs/indexes/*.json` and `README.md` freshness
- `node tools/check/pack.mjs <html-path>` — Offline pack check
- `node .claude/skills/a11y-core/scripts/test-findings-contract.mjs` — `a11y-core` findings contract
