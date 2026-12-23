# Grade 5 Arabic: reviewer guide

**Start with [grade-5-arabic-t1-review-index.json](grade-5-arabic-t1-review-index.json).** It is the canonical entry point for the 13 review copies, SHA-256 checksums, and leave-unchanged decisions. This guide explains how to check those files. The [structured exceptions](grade-5-arabic-ai-review-exceptions.json) add per-mark evidence, not a competing index. If notes disagree, report the conflict without editing a transcript. Use the index's exact `reviewed-copy.md` files, not original ZIPs, intermediate files, old HOLD reports, or change proposals. Coverage of PDF pages 1–154 does not certify every mark.

## What counts as correct

- Compare with the original PDF images. Confirm the 154-page source with SHA-256 `9d09641b074b40d93ba2d8f9560bc5d91cfe717d80f90fc15d05b8539c5065d8`. Page numbers in the JSON are **physical PDF pages, 1-based**; do not substitute the printed footer.
- Copy what is printed, including unconventional spelling, printing slips, deliberate wrong-answer choices, and inconsistent vocalization. Do not repair grammar or harmonize repeated text. An absent mark is not an invitation to supply one.
- Identify the exact occurrence by heading, box, exercise, nearby text, and whether it is the first or later occurrence. Check that location at high zoom before reading a proposal. Do not copy marks across nearby examples.
- Compare marks by base letter and type. Shadda plus a vowel counts as two marks. Canonical combining-mark order on the same letter, spacing, and line wrapping are not mark errors. Don't infer attachment when the printed ligature is ambiguous. Use the PDF text layer only to locate, never to settle a mark.
- Keep captions in brackets distinct from printed text. Do not turn dotted blanks, layout, or an unreadable seal into transcribed words.

## Read the decision labels literally

| Label | Reviewer action |
|---|---|
| keep_as_printed | Preserve this exact source occurrence, even if it looks unusual. |
| hold | Leave unchanged. Say what is visible and what cannot be resolved. |
| known_print_difference | An earlier note reports a specific difference still present in the preserved copy. Check it directly and report it separately. Do not mistake the existing transcript for the printed source or auto-apply an edit. |
| separate_candidate | Not in the applied correction set. Independently verify and report apart from new errors. |
| editorial_note / content_flag | Separate content or layout issue, not a vowel correction. |

The `marks` array gives one record per individually identified mark or held locus. A null `letter` means its attachment is unknown. The `regions` array handles low-resolution or structural issues where a reliable mark-by-mark list is not possible. Existing reviewed files are preserved; source disagreements are not silently normalized.

## Return results, not edits

Return one row per finding: `pdf_page | file | exact_location | exact_before | exact_printed | base_letter | mark | verdict | evidence`. Include covered physical pages and mark unreviewed pages explicitly. Set `exact_printed` to null when unresolved. Report source printing slips separately from transcription errors. Do not modify any transcript; propose changes in a new output only.
