# Explained-page inputs

Each JSON here becomes one offline HTML page:

    python3 -I tools/build/explained-page.py tools/source/explained/<name>.json   # build
    python3 -I tools/build/explained-page.py --check tools/source/explained/*.json  # check only

Format: `slug`, `outPath`, `grade`, `profile` (`murad` = larger text), `lang`, `title`, `exam`, `intro` (HTML),
`sources` [{id, path, label}], `tabs` [{id, title, learn [{h, html, example, src}], quiz [{id, type mcq|tf,
q, options, answer, why, card, src, key school|book}]}], `parentNotes` (HTML), `related` [{href, label}].
Every learn card and quiz item cites `src` [{s: source id, pdf, printed}]. Quiz items are single-answer MCQ or
True/False only. The checker rejects unknown sources, missing paths, bad answer keys and "all/none of the above".

Optional `"quran": true` embeds the Amiri Quran font (SIL OFL, `tools/build/fonts/`) in the page. Put every verse in
`<span class="quran" lang="ar" dir="rtl">…</span>`; read-aloud skips those spans. Copy verses from a published Quran
text, never from OCR or from memory, and compare them with the textbook page image.

A page may leave every `quiz` empty (see `g5-religion-easy-marks.json`): questions then sit in the learn cards with the
answer inside `<details>`, nothing is scored or saved, and the page leaves out the practice and saved-answer text.
