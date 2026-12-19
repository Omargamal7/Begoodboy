# Authoring offline study pages

Run commands from the repository root. Use the grade-specific teaching requirements in the shared engine and Grade 6 design guide. Arabic-medium subjects take priority. English is the learners’ first language.

1. **Establish scope.** Read the dated assessment, notice reference and coverage in `docs/indexes/now.json`. A first-observed Git timestamp dates the local observation. Several items can share it. For a verification flag, report the specific missing evidence. The archived November schedule and the later ICT postponement are separate records.
2. **Locate pages.** Use the assessment’s verified source ranges, or look up its source in `docs/text/manifest.json` and follow `textPath`. A transcript may sit beside its source (for example, `textbook.pdf.md`) or under the legacy `docs/text/` tree during migration. The manifest reports quality and bounded printed-page mappings. Preserve unknown page numbers. Request the original PDF for collapsed notice columns.
3. **Check the book image.** Render the exact page in a temporary directory with `pdftoppm -f N -l N -singlefile -r 200 -png BOOK PREFIX`. Inspect the page number, wording, answer markings and relevant diagrams. Each new fact and question needs the canonical source path, printed page, PDF page and verification method.
4. **Choose a template.** For a scope revision, run the assessment’s recommendedInitCmd once to create an empty editable input. Fill it using the verified book pages. For a worked input, inspect `tools/source/revision/grade6-kana.json`. Set the grade, subject, assessment date, slug and canonical book. For an ICT engine lesson, edit its theme in `app/lessons/grade-{5,6}/ict/` and run `node tools/build/engine-pack.mjs`. For English grammar use `python3 -I tools/grammar-blocks/build.py`; for Grade 6 science use `node tools/build/science.js`; for the Grade 5 map reference use `node tools/build/grade-5-coordinates.js`.
5. **Teach and practise.** Model one book example, do a second together, then ask the learner to try independently. Add three to five short previously verified recall cards in the optional `warmup` array when earlier learning is available. The example’s source field applies to every card. Use the book’s language, relevant illustrations, a spoken preview and short sittings. Score only single-correct MCQ and True/False. Oral responses and unresolved answers stay unscored.
6. **Build and register.** For the runnable Arabic example, validate with `node tools/build/study-pack.mjs tools/source/revision/grade6-kana.json --audit`, then run the same command without `--audit`. For a new assessment substitute its edited input path. Link the emitted page from the root hub and rebuild indexes with `node tools/index/build-indexes.mjs`. Keep school source files in their canonical folders.
7. **Test.** Run `node tools/check/pack.mjs grade-6/arabic/assessments/2026-11-29-kana.html` for the example. For another page substitute the printed output path. Run `node tools/check/validate-content.mjs --no-browser` and the relevant subject checker. Engine grade filters are `grade5` and `grade6`. Exercise a wrong answer, retry, reload and unscored recall. Confirm the page works offline at phone and tablet widths.
8. **Record and deliver.** Record coverage, adaptations, image evidence and unresolved items. For the science pages keep the sibling images folder when copying. For individual ICT pages keep the grade folder beside the shared app folder. Review changes and commit locally. Publishing requires separate owner approval.

## Source and transcript layout

The source is the canonical PDF or other tracked attachment. Its generated text
uses the complete source filename plus `.md`, in the same directory. School
files sit flat in the subject folder, named with a type letter and a number:
`B` books, `M` model answers, `A` assessments, `W` weekly, `R` revision. For
example, the pair is `grade-6/science/B01-science-grade-6-t1-mls-binder.pdf` and
`grade-6/science/B01-science-grade-6-t1-mls-binder.pdf.md`. Numbers follow
week, date and unit order within each letter. Toddle downloads live in
`<subject>/toddle/` (and `schedules/toddle/`) in the bucket folders the sync
writes. A Toddle file can move only together with its `sourcePath` records in
`grade-N/toddle-pdfs.json` and its other references, or the sync downloads it
again. Older downloads not yet moved still sit in `sources/toddle/`, and
subjects not yet flattened still use `sources/`. Keep study packs in their existing `packs/` and `assessments/`
folders. The central transcript manifest is a map, not a second
copy of the transcript.

During migration, plan first with
`python3 tools/text/move_transcripts.py --grade grade-5 --subject science`.
The plan lists existing and destination paths, text checksums, and any relative
links that need special handling. On a clean topic branch, add `--apply` to move
only the selected grade and subject and stage the manifest and renames together.
It does not run OCR or modify the source files. Resolve link warnings separately
before moving any affected transcripts. Validate links, source indexing, and the
Pages staging output before merging; repeat by subject.
