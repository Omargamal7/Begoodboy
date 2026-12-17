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

| Work | State | Evidence or next action |
| --- | --- | --- |
| Source freshness, link validation, selective browser tests and parallel Science checks | Merged | PRs #18–21 and #24–26. Keep content and index checks on main. |
| Toddle attachment checkout | Replay passed | PR #28. One new PDF, 245 existing PDFs reused during extraction, 17 restored for links. Confirm on the next real attachment sync. |
| CLI result parsing and exact page replay | Merged | PR #28. Object and event-array tests, two pages selected in dry run. Preserve clipped-source review flags. |
| Arabic pilot | Hold rollout | Selected printed marks retained rose from 35/39 to 36/39 but the new output added two wrong marks. These are selected positions only. |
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
