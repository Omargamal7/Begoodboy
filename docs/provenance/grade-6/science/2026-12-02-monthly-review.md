# Grade 6 Science revision, Wednesday 2 December 2026 (2nd session): sources and checks

Checked: 1 December 2026. Page: `grade-6/science/assessments/2026-12-02-monthly-review.html`. Content data: `tools/source/revision/grade-6-science-2026-12-02-monthly-review.json`.

## Scope

- School list: `grade-6/schedules/sources/toddle/Items to be revised for November 2026 Primary 6_484554.pdf`. Science: Chapter 4 Circulation and Excretion, Chapter 5 Photosynthesis, Chapter 6 Transpiration of water in plants, Chapter 7 Food Chain. Binder pages 27 to 52.
- Timetable: `grade-6/schedules/sources/toddle/Primary 6 Monthly Tests November 2026_050843.pdf`. Wednesday 2/12/2026, Science, 2nd session.
- Binder: `grade-6/science/sources/books/science-grade-6-t1-mls-binder.pdf`. Printed page = PDF page for this binder.

## How the pages were checked

- Every cited page was rendered with `pdftoppm` at 80 dpi and read as an image (`verifiedBy: image`). Pages cited: 27 to 33, 37 to 41, 43 to 48, 50 to 52.
- Text was not taken from the PDF text layer alone. Each sentence on the sheet was compared with the page image. Corrections made during checking: the "Two loops" wording, the seeds and leaf-A sequence on page 39, the number of nodes in the page 28 figure, and the wording of the "turgid" and "wilted" definitions, which now follow the book.
- Figures on the sheet (drawn in SVG) reproduce the book's steps or labels. None copies the book's artwork.

## Answer key

Each scored item is a multiple-choice or True/False question. Its answer is stated on the cited page. A False statement is one the page contradicts directly. The "thinking" items are not scored; their model answers are worked out from the cited sentences and are labelled as such on the sheet.

| Item | Answer | Page (PDF = printed) | Status |
|---|---|---|---|
| g6-p1-01 | Heart | 27 | stated |
| g6-p1-02 | The lungs | 27 | stated |
| g6-p1-03 | True | 27 | stated |
| g6-p1-04 | The lungs | 29 | stated |
| g6-p1-05 | True | 30 | stated (activity result) |
| g6-p1-06 | False | 29 | contradicted on the page |
| g6-p1-think | model answer | 30 | not scored, worked out from the page |
| g6-p2-01 | Removing harmful and unwanted substances | 31 | stated |
| g6-p2-02 | Carbon dioxide | 31 | stated |
| g6-p2-03 | Bladder | 31 and 32 | stated |
| g6-p2-04 | True | 32 | stated |
| g6-p2-05 | False | 32 | contradicted on the page |
| g6-p2-06 | Stomach | 33 | stated |
| g6-p2-think | model answer | 32 | not scored, worked out from the page |
| g6-p3-01 | Sunlight, water and carbon dioxide | 37 | stated |
| g6-p3-02 | Blue-black | 38 | stated |
| g6-p3-03 | False | 39 | contradicted on the page |
| g6-p3-04 | Carbon dioxide | 40 | stated |
| g6-p3-05 | True | 40 | stated |
| g6-p3-06 | It increases | 41 | stated (observation column) |
| g6-p3-think | model answer | 39 | not scored, worked out from the page |
| g6-p4-01 | Transpiration | 43 | stated |
| g6-p4-02 | On the underside of leaves | 43 | stated |
| g6-p4-03 | False | 43 | contradicted on the page |
| g6-p4-04 | Plant A, with leaves | 44 | stated |
| g6-p4-05 | True | 43 | stated |
| g6-p4-06 | The roots | 43 | stated |
| g6-p5-01 | Xylem vessels | 45 | stated |
| g6-p5-02 | True | 45 | stated |
| g6-p5-03 | The leaves and stems | 46 | stated |
| g6-p5-04 | True | 45 | stated |
| g6-p5-05 | Changes into vapour and leaves through stomata | 45 | stated |
| g6-p5-06 | True | 48 | stated |
| g6-p5-think | model answer | 44 | not scored, worked out from the page |
| g6-p6-01 | A plant that makes its own food | 51 | stated |
| g6-p6-02 | Grasshopper | 51 | stated |
| g6-p6-03 | True | 51 | stated |
| g6-p6-04 | Direction in which energy passes | 51 | stated |
| g6-p6-05 | False | 51 | contradicted on the page |
| g6-p6-06 | Oxygen | 52 | stated |
| g6-p6-think | model answer | 52 | not scored, worked out from the page |

Notes on the key:

- Wrong options are distractors written for this sheet. Each correct option is stated on the page.
- Grade 6 MCQ items have three options each. The school's option count is not confirmed (see open items).

## Converted question types

None. The school's books were not given as booklet questions, so no question was converted from another type. Every scored item is a multiple-choice or True/False statement drawn from the book's own sentences.

## Parent-check items

None. Every scored item has a stated answer on a cited page. Items that the book does not answer were left out.

## Checks run on 1 December 2026

- `node tools/check/revision-sheet.mjs`: passed (6 parts, 36 scored items, 5 thinking items).
- `node tools/check/pack.mjs`: passed at 390 and 820 pixels. This check tests only the first screen of this engine, because it was written for a different page layout.
- `node tools/check/revision-sheet-clicks.mjs`: passed at 390 and 820 pixels. It went through all 64 steps and all 41 question screens, answered each question wrong then right, found no sideways scrolling and no page or console errors, and confirmed that progress is saved and survives a reload.
- A figure screen was screenshot at 390 pixels and read: the figure and its source line render correctly.

## Open items

- The school's number of options for multiple-choice questions is not recorded. Three options are used.
- The inclusion team's session length, colour and read-aloud settings are not recorded. The defaults are used: no timer, a light theme that can be changed, and reading aloud only when asked.
- No interest theme was added, because the team's agreement to one is not recorded.
- The published GitHub Pages address was not checked through the GitHub API, which returned HTTP 403 for Pages settings. It is to be confirmed by opening the published link after the push.

## Update: binder homework, chapters 4 and 5

Added from the binder's homework pages (binder pages 94, 96, 98, 99 for Chapter 4; 101 to 105 for Chapter 5). Every new scored item cites the binder page and was checked on the page image. The scored total is now 100 multiple-choice or True/False items, with 5 unscored thinking items.

Answer keys: the school's model answers, chapter 4 model answers (`grade-6/science/sources/model-answers/chapter-4-model-answers.pdf`, pages 2, 4, 6, 7) and chapter 5 model answers (`grade-6/science/sources/toddle/chapter 5 model answers_927088.pdf`, PDF pages 2 to 6), each checked on its image. The chapter 5 model file has no printed page numbers, so the PDF page is given in the citation.

Chapter 5 items added from binder page 102 (starch test, sections D and E), page 104 (complete the following, True or False, scientific terms) and page 105 (what happens when, give reasons). Keys: model answers PDF pages 3, 5 and 6.

Changes made to book wording in the Chapter 5 items (listed so they can be checked):
- Items g6-p3-hw12 to hw21 (page 102), hw22 to hw36 (page 104) and hw37 to hw46 (page 105) keep the booklet's statement and add "Why?" or "Which term fits?" where the booklet asks for a reason or a term.
- The True or False statement "Plants stop exchanging gases completely when there is no sunlight." was reworded to "when the sunlight is absent", because the True/False rule bans the word "no". The answer is False, as on the page.
- The fill-in sentences on page 104 became multiple-choice questions with the booklet wording and the same key.
- The scientific-term items on page 104 keep the booklet's definition and ask for the term as a choice.
- Where the booklet's answer is a full sentence (page 102, sections D and E), the distractors are invented wrong statements. They are not taken from any book, so they are marked here as distractors only.

Changes made to book wording (listed so they can be checked):
- Multiple-choice questions with four printed options were reduced to three by dropping a distractor (g6-p1-hw01, hw02, hw03, hw04, hw05 and g6-p2-hw09, hw10, g6-p3-hw02 and others). The key option is kept.
- A multi-select question ("choose 2 organs inside the chest", binder page 98) was turned into a single-answer question: g6-p2-hw10.
- g6-p1-hw07 and hw08 and g6-p3-hw08 and hw09 turn fill-in-the-blank sentences into multiple-choice questions, keeping the booklet wording.
- g6-p3-hw05 was reworded from the booklet's false statement ("should be tested immediately without any preparation") into a true statement, because the True/False rule bans words such as "without". The answer follows the booklet's preparation steps (binder page 101).
- Two distractors were lengthened in g6-p3-hw10 so the correct option is not the longest.

Chapter 6 items added so far from binder page 107 (Try and Exercise): g6-p4-hw01 to hw04 (transpiration) and g6-p5-hw01 to hw02 (path of water). Their keys are the school answers on El-Moasser answer book PDF page 19 (printed page 17, section "Questions of the School Book, Lessons 1 and 2"), checked on the image. The scored total is now 106. The wording of each item follows the binder; the distractors are invented wrong statements.

Chapter 6 binder pages 106 and 108 have no verified key yet (their questions are not in the school answer book pages checked so far), so they are not added.

Chapter 7 items added from binder page 111 (Try and Exercise): g6-p6-hw01 to hw06. Keys: El-Moasser answer guide PDF page 20 (printed page 18), section "Questions of the School Book, Lessons 1 and 2" of Chapter 7, checked on the image. The arrange-the-chain question became a choice of three orders; Exercise 2 (1) had two printed options, so one invented wrong option was added. Earlier El-Moasser citations are now labelled "El-Moasser answer guide (answers to the school book questions)". Scored total: 112.

No printed key exists in the repo for binder pages 106, 108, 109, 110, 112 and 113 (no school model answers for Chapters 6 and 7, and the guide answers different questions). These pages are not added. Binder pages 114 and 115 are Chapter 8, outside the test scope. Monthly Exam 1 model answers and the 3rd weekly assessment model answers cover Chapters 1 to 3, outside the test scope.

Not yet added (still to do): binder pages 106, 108, 109, 110, 112 and 113 (no printed key in the repo); the Ministry assessment book pages for Chapters 6 and 7 (no printed key).

## Update: layout (questions easier to find)

- The first screen now lists each lesson with two buttons, "Read the ideas" and "Go to the questions". Every idea screen also has a "Go to the questions for this part" button.
- The binder homework items moved out of the lesson parts into separate "Homework practice" parts at the end, grouped by lesson. Their ids, wording and keys are unchanged. Each one keeps a link back to the lesson explanation it belongs to (`back` in the content data).
- After each answer, the feedback now shows the source pages (book, printed page, PDF page), not only the reason.
- The checker accepts these practice parts: they need an intro and a valid `back` link for every item, and they have no words, ideas or pictures of their own.
- A tab row at the top of every screen follows the chapter tabs used on the other study pages: Start, one tab per chapter (from `meta.tabs`), Homework and Results. It jumps there from any screen, highlights the current chapter, and stays visible while scrolling; it fits at 320 and 390 pixels.
