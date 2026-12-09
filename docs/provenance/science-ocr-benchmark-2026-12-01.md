# Science OCR baseline — 2026-12-01

## Scope and method

- Source snapshot: `765d1e4` local checkout plus the original Grade 5 scan archived in `cfe62df`. 26 Science PDFs across Grades 5 and 6; 30 sampled PDF pages, one per PDF plus two additional pages per MLS binder.
- Deterministic Python random seed: 20261201; sort canonical source paths, sample 1 page per file or 3 for a binder, bounded by page count.
- Baseline: Poppler `pdftotext -layout -enc UTF-8` versus fresh Tesseract `eng --psm 3` on a 250 DPI grayscale Poppler raster; word sequence similarity via Python SequenceMatcher over lowercased regex word tokens. Word-level Tesseract mean confidence is uncalibrated, not accuracy.
- The local phone has only English traineddata; production uses ara+eng, so this is a diagnostic comparison, not a bit-identical production test. Gate labels approximate the current sparse/unexpected-script checks for English, not independent ground truth.
- Both empty results are N/A, not a perfect transcription. No manual gold transcription, CER/WER or alternative OCR engine benchmark yet.
- 30 pages processed, 0 execution errors, 50.93 s elapsed with three workers on pong. All page numbers below are PDF indices, not printed book numbers.

## Findings

13 pages passed the native-text gate, 5 were flagged check, 12 failed. Four of the 13 accepted pages showed sequence agreement below 0.80; this is a triage signal, not proof that OCR is superior. Twelve of 17 flagged pages yielded at least 50 word tokens in the fresh OCR. Two pages produced no tokens with either method. The Grade 6 saliva activity had 21 native tokens versus 259 fresh OCR tokens; inspect visually before selecting a transcription. Grade 5 binder page 19 is illustration-heavy and disagreement is not necessarily an error. Page 20 has mixed reading order; page 32 has sparse/garbled worksheet text.

The original Grade 5 scan SHA-256 is `008d2a0f4fdc0e1f0dbb0e34571dd7e92255fb72a5fd7b8bc10d42abf1dd5aae`. All 90 JPEGs exported separately by FairScan match the embedded PDF JPEGs byte-for-byte and in page order. Keep PDF canonical; use lossless image extraction where suitable. Do not duplicate source photos.

## Page-level results

| Grade | Source PDF basename | PDF page | Gate | Native words | OCR words | Sequence agreement | OCR mean confidence |
|---|---|---:|---|---:|---:|---:|---:|
| 5 | Science_Primary5_T1_MLS_Binder_Partial_Scan.pdf | 19 | ok | 19 | 2 | 0.000 | 51.1 |
| 5 | Science_Primary5_T1_MLS_Binder_Partial_Scan.pdf | 20 | ok | 197 | 227 | 0.679 | 71.8 |
| 5 | Science_Primary5_T1_MLS_Binder_Partial_Scan.pdf | 32 | ok | 44 | 41 | 0.588 | 67.4 |
| 5 | Performance_and_Assessments_Grade5_Term1_2026-2027_English.pdf | 15 | check | 1 | 51 | 0.038 | 56.0 |
| 5 | Science_Grade5_Term1_2026-2027_English_Textbook.pdf | 25 | ok | 148 | 144 | 0.849 | 79.6 |
| 5 | Science_en_prim5_t1_Assmt.pdf | 22 | failed | 0 | 113 | 0.000 | 88.1 |
| 5 | Primary 5 - Science - Chapter 1 Homework Model Answers.pdf | 2 | failed | 0 | 0 | N/A | N/A |
| 5 | Primary 5 - Science - Chapter 2 Homework Model Answers.pdf | 1 | failed | 0 | 6 | 0.000 | 73.8 |
| 5 | Primary 5 - Science - Chapter 3 Homework Model Answers.pdf | 4 | failed | 0 | 195 | 0.000 | 89.9 |
| 6 | Science_Primary6_T1_MLS_Binder.pdf | 18 | check | 1 | 175 | 0.000 | 85.8 |
| 6 | Science_Primary6_T1_MLS_Binder.pdf | 42 | check | 1 | 6 | 0.000 | 71.0 |
| 6 | Science_Primary6_T1_MLS_Binder.pdf | 123 | check | 1 | 153 | 0.000 | 89.9 |
| 6 | investigating the effect of saliva on starch.pdf | 1 | ok | 21 | 259 | 0.150 | 77.3 |
| 6 | Science_EN_prim6_TR1.pdf | 59 | failed | 0 | 122 | 0.000 | 89.1 |
| 6 | Science_en_prim6_t1_Assmt.pdf | 23 | failed | 0 | 119 | 0.000 | 85.6 |
| 6 | 2nd_Week_Assessment_Model_Answers.pdf | 3 | ok | 167 | 167 | 0.988 | 91.0 |
| 6 | 4th_Week_Assessment_Model_Answers.pdf | 1 | ok | 213 | 221 | 0.982 | 90.6 |
| 6 | Assessment book homework page 14 & 15.pdf | 1 | ok | 248 | 248 | 1.000 | 91.1 |
| 6 | Assessment book model answers P. 4&5.pdf | 1 | ok | 282 | 285 | 0.956 | 90.1 |
| 6 | Assessment_Book_Homework_p19_Model_Answers.pdf | 1 | ok | 322 | 322 | 0.997 | 91.1 |
| 6 | Assessment_Book_Homework_p9_Model_Answers.pdf | 1 | ok | 386 | 386 | 0.997 | 90.9 |
| 6 | Chapter1_Homework_Model_Answers.pdf | 7 | failed | 0 | 246 | 0.000 | 86.3 |
| 6 | Chapter2_Homework_Model_Answers.pdf | 4 | failed | 0 | 0 | N/A | N/A |
| 6 | Monthly_Exam_1_Model_Answers.pdf | 3 | ok | 178 | 178 | 1.000 | 90.7 |
| 6 | Primary 6 - Science - El-Moasser Model Answers 2027.pdf | 38 | failed | 0 | 6 | 0.000 | 89.9 |
| 6 | chapter 3 homework model answers.pdf | 2 | failed | 0 | 375 | 0.000 | 80.7 |
| 6 | chapter 4 model answers.pdf | 5 | failed | 0 | 233 | 0.000 | 88.5 |
| 6 | model answers of the 3rd weekly assessment.pdf | 2 | ok | 200 | 204 | 0.980 | 89.7 |
| 6 | performance-tasks-and-assessments.pdf | 57 | check | 1 | 103 | 0.000 | 80.1 |
| 6 | chapter 5 model answers_927088.pdf | 1 | failed | 0 | 169 | 0.000 | 84.6 |

## Operational findings

[Run 46667738891](https://github.com/Omargamal7/Begoodboy/actions/runs/46667738891) was in progress at extraction on Dec 1. Four of the five preceding runs were failed/cancelled. [Run 46461393654](https://github.com/Omargamal7/Begoodboy/actions/runs/46461393654) reached later content validation and exited 1, so the extraction workflow can fail to publish generated text because of unrelated content checks. `docs/text/manifest.json` returned 404 at the time of inspection. Do not report generated text as successfully published until verified.

## Proposed next experiment (not implemented)

1. Preserve originals and existing native-text fast path. Generate page image hashes and flag scanned/hybrid pages and incomplete reading order, including text that passes length checks.
2. Benchmark Tesseract, Docling/PaddleOCR or a fixed image-capable cloud worker on the same page set with manually verified transcription and reading order. Keep unresolved text explicit; distinguish intentional blanks/illustrations.
3. Route only hard pages to a pinned vision model (e.g. an available free image-capable OpenRouter model or Gemini Flash/Lite), then selective stronger-model review; record engine, version, source hash, page index, confidence and errors. No inference billing or external transfer executed in this baseline.
4. Use GitHub Actions as the execution host; separate extraction publication validation from unrelated study-page builds; keep source hashes and current output contract. Do not change production before measuring quality.
5. Source references: [Docling](https://github.com/docling-project/docling), [PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR), [Marker](https://github.com/datalab-to/marker), [OmniDocBench](https://github.com/opendatalab/OmniDocBench), [Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing), [OpenRouter free models](https://openrouter.ai/collections/free-models/), [Mistral OCR](https://docs.mistral.ai/studio/document-processing/basic-ocr).
