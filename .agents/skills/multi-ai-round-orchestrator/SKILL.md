---
name: multi-ai-round-orchestrator
description: "Use when steering several AIs (e.g. ChatGPT, Claude, Gemini, Copilot) in one shared chat through a long job in repeated rounds: one builds, the others verify against the source, until every item is verified."
---

# Multi-AI round orchestrator

This is the pattern that got the Grade 5 Grammar workbook (23 files) to ALL DONE in Plurilog with no human steering. Use it for any job split into many items that must match a source exactly.

## 1. Send one JOB BRIEF, once

Write it as a single message with these headings:

- **NEW JOB:** what the source is (name, page count, page-number offsets), how it arrives (e.g. one file per upload, fixed order).
- **GOAL:** the exact deliverable per item (format, file name rule).
- **RULES:** what counts as correct. Transcribe only what is in the source; never fill blanks; mark [unclear]; keep structure (tables, boxes, numbering); label every section with its source page.
- **ROLES:** one BUILDER makes and publishes items. Every other AI is a VERIFIER: checks each published item against the source and replies only PASS or exact fixes with page numbers. Content errors only, no style opinions.
- **ORDER:** the full numbered list of items.
- **No questions back to me.** Make the reasonable choice and continue.

## 2. Then repeat one identical AUTO ROUND prompt

Send the same text every round, word for word:

> AUTO ROUND. Standing rules (same as before).
> 1. Builder: apply every open fix from verifiers and republish those items first.
> 2. Builder: build and PUBLISH the next N unpublished items in the listed order. Earlier unpublished items always come first.
> 3. Verifiers: check everything published this round against the source. Reply PASS or exact fixes with page numbers.
> 4. One named verifier ends the round with a CHECKLIST table of ALL items: Item | Status (Published and verified / Needs fix / Not started).
> Post ALL DONE only when every item is published and verified.

Keep N small (about 3) so verifiers can really check.

## 3. Hard stop condition

ALL DONE is allowed only when the checklist shows every item Published and verified. Nobody may declare done early.

## 4. Endgame: narrow to the open item

When only one or two items remain, switch to:

> AUTO ROUND. <Item> is the only open item. First line of your reply: say whether editing and publishing actually worked this round. If they did not, say so in that line and stop there: do not post ALL DONE or the CHECKLIST.

This stops an AI from claiming success when its tool silently failed.

## 5. Your job as the steering agent

- Read every reply each round. Count how many AIs answered; if one is silent, resend the same round prompt.
- Never answer on behalf of an AI or edit their output yourself.
- Stop sending rounds once ALL DONE is posted and the checklist confirms it.
- Report to the human only: items done, items open, and anything that needs their decision.
