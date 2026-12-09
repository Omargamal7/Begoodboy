# Grade 5 Science revision, Wednesday 2 December 2026 (2nd session): sources and checks

Checked: 1 December 2026. Page: `grade-5/science/assessments/2026-12-02-monthly-review.html`. Content data: `tools/source/revision/grade-5-science-2026-12-02-monthly-review.json`.

## Scope

- School list: `grade-5/schedules/sources/toddle/Items to be revised for November 2026 Primary 5_789578.pdf`. Science: Chapter 3 lessons 3-4 and 3-5, Chapters 4 to 6. Binder pages 26 to 39.
- Timetable: `grade-5/schedules/sources/toddle/Primary 5 Monthly Tests November 2026_749715.pdf`. Wednesday 2/12/2026, Science, 2nd session.
- Binder: `grade-5/science/sources/Science_Primary5_T1_MLS_Binder_Partial_Scan.pdf`. Printed page = PDF page + 25 (printed 26 is PDF page 1, printed 39 is PDF page 14).

## How the pages were checked

- Pages cited: printed 26, 27, 29, 30, 31, 33, 34, 35, 37, 38, 39. Each was rendered at 80 dpi and read as an image (`verifiedBy: image`).
- The mapping from printed to PDF page was confirmed on the renders. The pollination result on printed page 35 was also checked at 150 dpi, because the flower result is small in the 80 dpi render.
- The child's handwriting on printed pages 27 and 34 (ticks, table answers and notes) was not transcribed. The sheet uses only the printed text.
- Figures on the sheet (drawn in SVG) reproduce the book's steps or labels. None copies the book's artwork.

## Answer key

Each scored item is a multiple-choice or True/False question. Its answer is stated on the cited page. A False statement is one the page contradicts directly. The "thinking" items are not scored; their model answers are worked out from the cited sentences and are labelled as such on the sheet.

| Item | Answer | Printed page (PDF page) | Status |
|---|---|---|---|
| g5-p1-01 | Water, air and an appropriate temperature | 27 (2) | stated |
| g5-p1-02 | False | 27 (2) | contradicted on the page |
| g5-p1-03 | The temperature | 26 (1) | stated |
| g5-p1-04 | They will not germinate | 27 (2) | stated |
| g5-p1-05 | False | 26 (1) | contradicted on the page |
| g5-p1-06 | True | 27 (2) | stated |
| g5-p1-think | model answer | 26 (1) | not scored, worked out from the page |
| g5-p2-01 | Food | 29 (4) | stated |
| g5-p2-02 | False | 29 (4) | contradicted on the page |
| g5-p2-03 | Plant B | 29 (4) | stated |
| g5-p2-04 | Pot B | 30 (5) | stated |
| g5-p2-05 | True | 30 (5) | stated |
| g5-p2-06 | Silt | 31 (6) | stated |
| g5-p2-think | model answer | 31 (6) | not scored, worked out from the page |
| g5-p3-01 | Stamen | 33 (8) | stated |
| g5-p3-02 | The swelling at the base | 33 (8) | stated |
| g5-p3-03 | False | 33 (8) | contradicted on the page |
| g5-p3-04 | Makes tiny things bigger | 34 (9) | stated |
| g5-p3-05 | The lowest magnification | 34 (9) | stated |
| g5-p3-06 | True | 34 (9) | stated |
| g5-p3-think | model answer | 34 (9) | not scored, worked out from the page |
| g5-p4-01 | Pollination | 35 (10) | stated |
| g5-p4-02 | True | 35 (10) | stated |
| g5-p4-03 | Flower A, which was pollinated | 35 (10) | stated (result shown on the page) |
| g5-p4-04 | False | 35 (10) | contradicted on the page |
| g5-p4-05 | Bees and other insects | 35 (10) | stated |
| g5-p4-think | model answer | 35 (10) | not scored, worked out from the page |
| g5-p5-01 | Bodies becoming bigger, stronger and more complex | 37 (12) | stated |
| g5-p5-02 | True | 37 (12) | stated |
| g5-p5-03 | Childhood | 37 (12) | stated |
| g5-p5-04 | True | 38 (13) | stated |
| g5-p5-05 | Take good care of and protect them | 38 (13) | stated |
| g5-p5-06 | Enough sleep | 39 (14) | stated |
| g5-p5-07 | True | 39 (14) | stated |
| g5-p5-think | model answer | 39 (14) | not scored, worked out from the page |

Notes on the key:

- Wrong options are distractors written for this sheet. Each correct option is stated on the page.
- Grade 5 MCQ items have three options each. The school's option count is not confirmed (see open items).
- The sheet's "Germinate" entry follows the book's own use of the word on printed page 27. The book does not give a separate definition.

## Converted question types

None. Every scored item is a multiple-choice or True/False statement drawn from the book's own sentences. No booklet question was converted.

## Parent-check items

None. Every scored item has a stated answer on a cited page.

## Checks run on 1 December 2026

- `node tools/check/revision-sheet.mjs`: passed (5 parts, 30 scored items, 5 thinking items).
- `node tools/check/pack.mjs`: passed at 390 and 820 pixels. This check tests only the first screen of this engine, because it was written for a different page layout.
- `node tools/check/revision-sheet-clicks.mjs`: passed at 390 and 820 pixels. It went through all 50 steps and all 35 question screens, answered each question wrong then right, found no sideways scrolling and no page or console errors, and confirmed that progress is saved and survives a reload.
- A figure screen was screenshot at 390 pixels and read: the figure and its source line render correctly.

## Open items

- The school's number of options for multiple-choice questions is not recorded. Three options are used.
- The inclusion team's session length, colour and read-aloud settings are not recorded. The defaults are used: no timer, a light theme that can be changed, and reading aloud only when asked.
- No interest theme was added, because the team's agreement to one is not recorded.
- The published GitHub Pages address was not checked through the GitHub API, which returned HTTP 403 for Pages settings. It is to be confirmed by opening the published link after the push.

## Update: page audit and added items (1 December 2026, evening)

Binder PDF pages 1 to 14 (printed 26 to 39) were checked again, page by page, against the page images by four reviewers working in parallel. Each reviewer checked its pages alone; the planned second reviewer per page could not be started in this session. The 30 earlier scored items all match their pages. No key was wrong.

Page facts found in the audit:
- PDF 3 (Chapter 4 cover), PDF 7 (Chapter 5 cover) and PDF 11 (Chapter 6 cover) are picture pages with nothing to score.
- No printed page number is visible on PDF 2, 3, 7 and 11 to 14 (cut off or artwork). Their printed numbers follow from the +25 offset, which PDF 1 (26), PDF 8 to 10 (33 to 35) and PDF 15 (40) confirm.
- g5-p4-03 (Flower A grew a fruit): the page shows the result in the "Look at the results!" picture, not in a printed sentence. The picture was checked.

Wording corrected to follow the book:
- "Germinate" now says that the book gives no one-line definition, and quotes what it does say (printed page 27).
- "Condition to change" now describes this experiment only (printed page 26).
- Prepared-slide steps now keep "If you need water" and "around the edges" (printed page 34).
- The glossary term "Pollen carriers" (not book language) is now "Bees and other insects" (printed page 35).
- The growth-stages figure no longer says "four stages" and shows youth and adulthood as separate stages, as the page does (printed page 37).

Explanation added: water, air and an appropriate temperature are needed to grow further after germination (printed 27); the nine microscope parts and what each does (printed 34); the meaning of reproduction (printed 37); the six food groups and drinking water (printed 39).

New scored items, each key printed on the cited page (status: stated): g5-p1-07 (27), g5-p2-07 and g5-p2-08 (30), g5-p3-07 to g5-p3-09 (33), g5-p3-10 to g5-p3-16 (34), g5-p4-06 and g5-p4-07 (35), g5-p5-08 and g5-p5-09 (37), g5-p5-10 to g5-p5-14 (39). Wrong options are written for this sheet; g5-p3-16 and g5-p5-12 are False statements that the page contradicts directly.

Checks: `revision-sheet.mjs` passed (52 scored items, 5 thinking items); `revision-sheet-clicks.mjs` passed at 390 and 820 pixels (72 steps, 57 question screens).

Still open: binder homework pages and Ministry assessment pages for these chapters need a printed answer key before they can be used.

## Update: binder homework keyed to the school's Chapter 3 model answers

A search of every Grade 5 science source in the repo found printed keys for three in-scope homework pages only: `grade-5/science/sources/model-answers/Primary 5 - Science - Chapter 3 Homework Model Answers.pdf`, PDF pages 9, 10 and 11. They answer binder homework PDF pages 53 (lesson 3-4), 55 and 56 (lesson 3-5). Each key page and each binder page was checked on its image; the questions match word for word.

- Items g5-p1-hw01 to hw04 (binder PDF 53, key page 9), hw05 (binder PDF 55, key page 10), hw06 to hw13 (binder PDF 56, key page 11).
- In the binder's homework section the printed page is PDF page + 26 (seen on PDF 57, 58, 63, 64 and 72). The numbers are cut off on PDF 53, 55 and 56, so their printed pages (79, 81, 82) follow from that offset. The model-answer file has no printed page numbers, so its PDF page is given. The checker now accepts an `offset` on a single citation for this.
- Left out: question 5 on key page 10. Its marked answer, "They will not need water", contradicts the same key's page 11 (a seed with water and air at too low a temperature may not germinate). This needs the teacher to confirm.
- Converted: four-option questions were cut to three by dropping one wrong option; "Give reasons" and "What happens" answers became multiple-choice questions with the key's wording as the right option and written wrong options. Two stems were reworded to avoid "not" (the sheet's rule): "Why may seeds in a refrigerator fail to germinate?" and "Why is sunlight left out of the three conditions?". Items already on the sheet were not repeated.
- No printed key exists in the repo for the other homework pages (binder PDF 54 and 57 to 72, Chapters 4 to 6) or for any page of the Ministry assessment book; the two Ministry books are the same edition and contain no answers. These pages are not used.

Scored total: 65. Checks: `revision-sheet.mjs` passed; `revision-sheet-clicks.mjs` passed at 390 and 820 pixels.

## Update: layout (questions easier to find)

- The first screen now lists each lesson with two buttons, "Read the ideas" and "Go to the questions". Every idea screen also has a "Go to the questions for this part" button.
- The binder homework items moved out of the lesson parts into separate "Homework practice" parts at the end, grouped by lesson. Their ids, wording and keys are unchanged. Each one keeps a link back to the lesson explanation it belongs to (`back` in the content data).
- After each answer, the feedback now shows the source pages (book, printed page, PDF page), not only the reason.
- The checker accepts these practice parts: they need an intro and a valid `back` link for every item, and they have no words, ideas or pictures of their own.
- A tab row at the top of every screen follows the chapter tabs used on the other study pages: Start, one tab per chapter (from `meta.tabs`), Homework and Results. It jumps there from any screen, highlights the current chapter, and stays visible while scrolling; it fits at 320 and 390 pixels.
