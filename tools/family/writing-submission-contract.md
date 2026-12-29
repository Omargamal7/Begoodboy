# Private Grade 5 writing feedback

Only the reserved Grade 5 child profile, authenticated on its canonical Study Hub, can upload or read its own active writing submission; only the authenticated parent at the family dashboard can read/review it. Guest, classmates, other grades, cross-origin requests and stale sessions are denied. Photos never go to GitHub/static hosting, other AI providers, or browser progress records. The child should take a picture of the handwritten work and not include faces or other unrelated material. One to three JPEG pages, each max 450 KiB, JPEG structural marker/segment/scan validation and bounded dimensions; this is not a full entropy decoder or proof of legibility. Client should re-encode on canvas to omit EXIF, verify legibility and not save images in localStorage. While pending, another submission cannot overwrite it. A reviewed submission may be replaced, deleting its old photos and feedback. Up to 256 tiny, immutable request identifiers (not images or feedback) are retained solely to prevent delayed retries and stale reviews; beyond this bound submit fails closed. No permanent photo or feedback history is retained by this feature.

Apply `writing-submission-migration.sql` to the shared D1 only after exact deployed readers are confirmed. Existing study rewards and exam rubric approval are independent; submitting or receiving feedback does not automatically qualify for the bonus. Authenticated parent review is text feedback, not rubric approval. Dot's authorized operator review is also text feedback, **not parent approval**.

## HTTP
All routes under `/api/family`, canonical hosts only:
- GET `writing/status` (Grade 5 child) or `parent/writing/status` (parent): `{submission:null|{id,status,submittedAt,reviewedAt,feedback,pageCount,hasPhoto:true}}`. Epoch seconds. Status pending or reviewed.
- POST `writing/submit`: `{requestId:<32 lowercase hex>,expectedPreviousId:<null or exact current reviewed ID>,photos:[<standard base64 JPEG>,...]}` (1–3 photos; no data URI). Same current request ID retry is idempotent; different ID while pending or stale predecessor/retired request ID gives 409; oversized gives 413. Pin requestId and predecessor on first send, never silently rebase stale retries. Submission plus predecessor and active session are checked in one atomic batch. Returns same status metadata shape.
- GET `writing/photo?id=<id>&page=<1..3>` (child), or `parent/writing/photo` (parent). Authenticated image/jpeg response, private no-store and same-origin resource policy. Never public URLs.
- POST `parent/writing/review`: `{id,feedback}` bounded 1–4000 characters; only pending exact ID, atomically set reviewed. Feedback rendered as text, not HTML.

## Authorized Dot review operator (private, no HTTP token exposed)
Use the existing authorized D1 connector, not anonymous public routes. Read metadata only initially:
```sql
SELECT id, submitted_at, page_count FROM family_writing_submissions
WHERE profile_id='child-5' AND status='pending';
```
For the specific pending ID, query one page at a time with bound string id and integer page (no arbitrary profile):
```sql
SELECT f.jpeg_base64 FROM family_writing_photos f
JOIN family_writing_submissions w ON w.id=f.submission_id
WHERE w.profile_id='child-5' AND w.status='pending' AND w.id=? AND f.page=?;
```
Do not print returned base64 into user chat, model text or tool logs; store transiently in the approved connector tool session and decode only into a private review artifact, emit the JPEG only to the reviewing assistant via an image-capable tool, or report a blocker if that route is unavailable. Never attach/repost the child's writing unless separately requested. For Cloudflare connector D1 /query, use response filtering in the private tool session (not public output); if necessary query substr() chunks and reassemble only within that private session. Delete temporary files after review.
Once feedback on the actual observed writing is ready, execute the parameterized statement with exact ID, reviewer feedback, UTC epoch seconds:
```sql
UPDATE family_writing_submissions SET status='reviewed',reviewed_at=?,feedback=?
WHERE id=? AND profile_id='child-5' AND status='pending';
```
Check exactly one change, otherwise reread metadata only and do not overwrite. The text should clearly identify writing feedback (not parent approval). No bonus or exam-observation SQL in this workflow. Synthetic test validates exact update, duplicate/stale guard and reward isolation. Do not claim live asynchronous review until the pending queue monitor is configured and the operator image path is verified.
