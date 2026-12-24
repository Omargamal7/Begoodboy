# Begoodboy workflow optimization

Updated 2026-12-17. Use this register for the engineering handoff. Keep private
answer keys, raw CLI responses and page images outside the repository.

## Next decision

Keep automated Arabic corrections on hold. On 2026-12-17 the Sonnet reviewer
flagged both pages but the saved reports identified 0 of 3 seeded errors.
The fixture reproduced the pilot at 42 checked positions using the reviewed
transcript at 54343d8. Surrounding text and formatting differed from the pilot.
Page 2 had 26 report lines. Page 3 reached the old 40-line cap, so the raw
verdict on the last target is unknown. A separate blind crop test matched
none of the three target readings in the private key. Other reported differences
were not exhaustively adjudicated. Recheck ambiguous marks against a clearer
source before treating them as ground truth. Keep reviewed text intact.

For further comparisons, pass `--review-dir` with a private directory outside
the checkout. Score the full reports against an independent reference. The
shared manifest stores a bounded preview and marks truncated reports.

### Upcoming Arabic revision PDFs: do not promote repaired native text

PR #31 restored 13 source-confirmed marks on the pilot booklet's pages 2–3
without changing its base text. Post-merge Study hub checks passed.

In two upcoming Grade 5 and Grade 6 revision PDFs (attachments 688377 and
034431), a local probe mapped the named AbdoLine elongation glyph to U+0640 in
temporary copies. Rendered pixels stayed identical across all 65 source pages.
Pages with replacement characters fell from 32 to 9 and from 27 to 10,
respectively. But the repaired text still displaced printed marks, split words
and altered reading order. An unchanged control page also showed these issues.
Do not strip replacement characters to clear the queue, modify original PDFs,
or use this probe to approve the output.

### Reviewed pages kept out of OCR

`sourceReviewedPages` in `docs/text/ocr-policy.json` protects source-reviewed
text from automatic extraction and OCR, including targeted force runs, in
both grades and every subject. Explicit page provenance (`source-reviewed`,
`verifiedBy: image`, `sourceReview`, `direct-visual-transcription`, or
`listed-corrections-applied`) must have a matching source and page-text
SHA-256 pin. Machine-produced `ok`/`verified` alone is not manual review.
All known explicit reviews and prior pins are covered (442 pages across
nine sources); no quality or review flags are promoted by protection.
Missing or changed pins stop the writer before replacement, not reopen the
OCR queue. When correcting a reviewed page or changing the source, re-review
it and deliberately refresh the appropriate hashes. The test checks every
explicit review and pin, not just queue candidates. On a mixed-page write,
the original preamble and reviewed sections are kept. An existing nonempty
companion with no manifest record also stops native extraction; reconcile
its provenance before admitting it to the manifest. This prevents a generated
placeholder from replacing an unregistered manual transcription or note.
Unreviewed pages remain eligible under the existing OCR policy.

Independent offline Tesseract and PaddleOCR line-crop trials also failed the
fidelity gate: they misstated or omitted printed vowel marks and, on new pages,
misread or dropped printed numbers. A separate Qwen3-VL 2B local crop trial
also failed the gate: it missed a printed 70 and misread 86400, and did not
preserve the required pilot marks. It read the clean control question correctly.
These are small trials, not corpus-wide accuracy estimates. Use concentrated
source-image review for priority pages; require a stronger independent reviewer
and a passing held-out trial before approving any batch. Preserve actual
clipped text as clipped.

| Work | State | Evidence or next action |
| --- | --- | --- |
| Source freshness, link validation, selective browser tests and parallel Science checks | Merged | PRs #18–21 and #24–26. Keep content and index checks on main. |
| Toddle attachment checkout | Replay passed | PR #28. One new PDF, 245 existing PDFs reused during extraction, 17 restored for links. Confirm on the next real attachment sync. |
| CLI result parsing and exact page replay | Merged | PR #28. Object and event-array tests, two pages selected in dry run. Preserve clipped-source review flags. |
| Arabic pilot | Hold automated rollout | PR #31 restored 13 source-confirmed marks. Native repair and offline alternatives did not pass the fidelity gate. |
| Multi-page transcription | Experimental | One page by default. Test 2–4 with the same model, source, page IDs, DPI and per-page checks. Compare errors, elapsed time, quota and recovery before changing defaults. |
| Duplicate browser tests | Measure only | Run 49931108726 matched PR run 49930617456. One eligible example so far. Verify successful grade jobs and exact scope across more merges before skipping any checks. |
| Queue | Pending | Dry run at 152c755 found 2,755 pages, including 63 upcoming. Refresh counts before each rollout. Start with upcoming pages. |
| Multiple runners | Deferred | Measure single-runner throughput and quota first. Require disjoint page plans, a single validated writer and recovery from interrupted jobs. |
| Extra Science job and dependency cache | Deferred | Grade times converged and npm installation was short. Revisit only if timings change. |

A 12-page offline fixture produced identical transcripts and metadata at
group sizes 1, 2, 3 and 4. Including 12 individual image reviews, the mock
provider received 24, 18, 16 and 15 calls respectively. This measures request
counts only. Real elapsed time, credits and accuracy remain unmeasured.

## Verification

Run the following from a clean checkout. The two queue reports do not call a provider.

```sh
python3 tools/text/test_extract_cache.py
python3 tools/text/test_vision_ocr_queue.py
python3 tools/text/test_vision_ink_ratio.py
python3 tools/toddle/test_hash_index.py
node --test tools/check/ci-changes.test.mjs tools/check/browser-reuse.test.mjs
python3 tools/text/vision_ocr.py --provider claude-cli --dry-run
python3 tools/text/vision_ocr.py --provider claude-cli --dry-run --from-upcoming
```

Keep a single writer. Update this register with the measured result and next
decision when closing a task. Use a temporary branch and verify the merged
revision. Review changes to generated text against the source before publishing.
