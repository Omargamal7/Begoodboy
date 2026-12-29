# Grade 5 · Vocabulary Final Revision — Paper 2, 30 December 2026

## Sources and exact visual checks
- Worksheet: `grade-5/english/toddle/worksheets/Grade 5 Vocabulary Revision Sheet (1)_374471.pdf`, Git blob `51c009b39fc0272c59c700d1a81c57cef6378e5a`, printed/PDF pages 1–5.
- Model answers: `grade-5/english/toddle/model-answers/Grade 5 Vocabulary Revision Sheet (1)- Model Answers_990762.pdf`, Git blob `2cd4cf73944806c6c012daefb90b1962d1278d14`, printed/PDF pages 1–5.
- Both archived PDFs were matched byte-for-byte to the current repository blob IDs. All ten original page images were rendered and inspected at 170 DPI, including the coloured answer text and the blank red lines for G29/G30. Source JSON carries exact citation file and printed/PDF page with `verifiedBy: "image"` for every item.
- Duplicate check: no existing generated pack/source input with the two exact new worksheet revisions; the exam-eve checklist referenced their original PDF attachments only. Existing fiction/vocabulary pack remains unchanged.

## Coverage / source corrections
The standalone revision-sheet practice covers 60 of 60 numbered school items: A–F 30 fill-in vocabulary items converted into single-answer three-option questions drawn from the corresponding vocabulary boxes (school box originally offers five choices), G1–G30 29 scored True/False + one unscored discussion item. 59 scored IDs and 1 unscored G11. A/B worksheet & key p1, C/D p2, E/F p3; G1–22 worksheet p4, G23–30 worksheet p5; key G1–4 p3, G5–28 p4, G29–30 blank p5.
- B3 and B5 model-answer agreement: `put on our thinking caps` (We), `roll up their sleeves` (students). Where needed, expression choices inflect to agree with sentence grammar; model answer is the correct option.
- E5 original: “The fishermen decided not to sail because _____.” Practice uses meaning-preserving “The fishermen decided against sailing because _____.” to satisfy the existing MCQ wording checker without artificial NOT emphasis.
- F5 erroneous repeated phrase: original “The garden looked beautiful as _____ on the fresh green grass.” The key supplies “sunlight danced on the grass” resulting in repeated “on the grass on the fresh green grass”. Practice removes the suffix from the stem and retains the exact intended box expression, with correction noted.
- G11 school key False, but a person could literally hold their breath while watching a sleeping baby. The intended idiom is suspense; this is discussion-only (not scored, not rewarded) with the key and ambiguity disclosed. Other context-contrast TF items use the intended vocabulary sense.
- G23 original “The strong wind blew so hard that the green trees swayed slowly without moving at all.” Practice uses “while remaining completely still”, preserving the same contradiction without an absolute/negative-word cue; source/model False.
- G29 “so ordinary that it was completely unforgettable”: school model line is blank. Derived practice key False in the intended vocabulary contrast; not a school mark. G30 found lost keys and felt relieved: school model line blank; derived True. Both labelled explicitly in feedback.
- No new PDFs copied into the repository, no school source or existing question IDs/answers edited. New scored IDs use `g5-en-vocab-final-{A1..F5,G1..G30}` excluding G11 from scoring.

## Build and checks
- Input: `tools/source/revision/grade-5-english-vocabulary-final-revision.json`; output `grade-5/english/packs/vocabulary-final-revision.html`.
- Existing revision-sheet builder/validator used; source exact and build reproducible. Opt-in `meta.defaultTheme: "dark"` uses exact hub exam-night colours (bg #10192b, card #192740, ink #f0f5ff), native light/dark toggle and saved choice; no other pack is changed. All meaningful controls retain at least 44px touch sizes.
- `node tools/build/revision-sheet.mjs tools/source/revision/grade-5-english-vocabulary-final-revision.json grade-5/english/packs/vocabulary-final-revision.html` passed (9 parts, 59 scored MCQ/TF, 1 think).
- Standard offline pack check passed at widths 390/820; standard full click-through passed at 390/820, 72 screens and all 60 items, wrong→retry correct, theme toggle/reload.
- Actual `stage-pages.mjs --site g5` in a synthetic isolated child-site fixture generated the existing family reward catalog: exactly 59 correct item keys/options, G11 excluded; no separate economy or bonus invented by this pack. Native touch browser tests at 360×640/601×962 covered all 60 items, checked 59 persisted reward markers, wrong-first retry locks, theme toggle/reload, contrast and no horizontal overflow, no external requests or live API POST.
- Existing staging/CI registration and root checklist/index generation remain the integrating coordinator's responsibility (not changed in this isolated build). Owner merge/publish approval and full release checks required.
