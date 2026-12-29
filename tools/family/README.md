# Family study profiles and private parental dashboard

The three Cloudflare Pages projects share one D1 database. The GitHub Pages fallback still works without accounts and provides an explicit export of supported local scores for optional import into a signed-in cloud profile. Original local guest storage is never deleted by sign-in or import.

## Deployment (production only; do not commit secrets)

1. Create one D1 database, e.g. `begoodboy-family-progress`. Apply the idempotent SQL in `tools/family/schema.sql`. Keep D1 backups and access permissions private.
2. Bind that same database as `FAMILY_DB` on **all three** Pages projects: `begoodboy`, `g5a`, `g6f`.
3. Set `FAMILY_AUTH_PEPPER` as the same cryptographically random secret (at least 32 bytes) on all three **production** environments. Keep a secure copy: losing/rotating it invalidates password verification. Never put it in code, logs, static build assets, or a GitHub workflow variable.
4. Set a separate random `FAMILY_SETUP_SECRET` (minimum 24 characters) as a secret on only the parent project `begoodboy`. Enter it privately on the setup screen and choose a parent password (2–128 characters are accepted; very short passwords are easy to guess, particularly for the parent dashboard). The parent account is created only once via an atomic singleton insert; later setup attempts cannot reset it. Remove the setup secret after successful setup.
5. Add `functions/*` and `tools/family/*` to Pages production path filters alongside existing build/source directories (including `app/*` and the stager). Do not enable previews or modify the Toddle sync dispatcher. Existing grade/family build commands are unchanged. Pages Functions are located in root `functions/`, with the staging output `_routes.json` limiting dynamic execution to `/api/family/*`.
6. Open `begoodboy.pages.dev` and set Jimmy's and Murad's chosen passwords using the private dashboard. Grade 5 and 6 sites have public self-registration for friends using unique name + password, and guest mode. Family names/aliases are reserved; friends and guests are never included in the family dashboard. Friends should use a nickname, not a full legal name. They may change their password with their current password. No email or other recovery details are collected. For forgotten passwords or permanent deletion, they must ask the person who shared the hub to arrange a verified request with the site owner. The owner can remove the verified friend profile row from D1 (foreign keys cascade sessions, scores and progress) after explicit confirmation; do not delete an account merely because someone claims its nickname. A lost parent password is an owner-recovery operation, not a public reset. Parent password reset of either child revokes that child's existing sessions without deleting study history.

Family labels are returned only by the corresponding production API (not hard-coded into shareable static learner output); profile IDs and other names are never made public. The allowlist is intentionally the three production hostnames. Preview and GitHub hostnames use the old local/guest functionality. If no D1 binding exists, sign-in fails safely and guest study remains available.

## Coverage and limits

- Every published grade lesson/activity HTML receives the same profile UI, regardless of template. Existing lesson engines retain their data keys but signed-in localStorage is namespaced per account. Guests use existing raw keys; friend accounts cannot read another profile's study storage through the normal UI. Shared devices should sign out when finished.
- Supported cloud first-attempt records: explained packs (`DATA.key`, `first`), verified revision sheets (`D.meta.storageKey`, `answers.first`), and the older verified revision templates where stored prompts match the current question. For older revision templates, no first-choice index is invented; `choice=-1` means only correctness was stored.
- Supported structured cross-device progress: grade-specific bookmarks/recent routes, Grade 5 science reading checkmarks, and Binder engine completion/stat summaries. Personal written notes, unverified game scores and other template-specific state remain local, separated by account. Parent reports clearly distinguish question-level first scores from Binder/reading completion. The parent can assign tasks (with due date and priority) and daily minute targets; the child can reopen or mark the assigned task done.
- Active study time is an estimate based on a visible supported lesson or Binder sitting and recent interaction, collected in deduplicated 30-second intervals. No keystrokes, video, screen capture, or note text transmitted. Only the first recorded score wins on a cloud profile; restarts do not erase earlier synced history. Offline scores stay in the account's local namespace and retry when connected.
- The optional migration screen previews local guest scores or a GitHub export and requires explicit import into the currently authenticated profile. It filters to the correct grade, current question IDs and supported templates; does not overwrite cloud first scores or original guest data.

All profile password forms accept two or more characters (up to 128 existing UTF-16 units); one-character passwords are rejected before deriving credentials. Two-character choices are deliberately permitted, not recommended. Existing longer passwords remain valid. The server receives only a fixed-length derived credential, so it cannot determine the original password's character count; server verification and rate limits are unchanged.

Authentication: native PBKDF2-SHA256 600,000 iterations in the browser, profile-specific pseudorandom salt from server HMAC, server-only secret HMAC verifier, host-only Secure/HttpOnly/SameSite=Strict session cookie and hashed tokens stored in D1. The credential sent over HTTPS is password-equivalent and must not be logged. Client passwords never leave the password input as plaintext. Every data mutation requires same-origin authenticated scope and profile-ID matching; parent role is valid only on the parent origin. Rate limits protect public registration/sign-in. No account directory is published. Public display names are user-selected; family children are parent-managed.

## Tests

```sh
node tools/family/test-api.mjs
NODE_PATH=/path/to/node_modules node tools/family/test-browser.mjs
NODE_PATH=/path/to/node_modules node tools/check/study-homes.mjs
```

Node 24+ is required for the local SQLite simulator. Browser regression uses the actual staged hosts intercepted locally and the same API handler (no production data). Verify real Cloudflare Free CPU/authentication and bindings after provisioning before declaring live; local simulation cannot certify Cloudflare runtime limits.

## Nile City integration

See [Nile City API contract and additive deployment migration](nile-contract.md). The same grade-scoped accounts are reused without a second password store. Separate app-scoped bearer sessions and per-profile snapshots prevent Study Hub/Nile City/other users from mixing. Private parent reporting uses recorded Nile activity, not raw saves or friend data. Apply `nile-migration.sql` first; existing account and study rows are preserved.

## English exam completion reward (default disabled)
See [exact exam manifest, historical completion recognition and separately authorized activation](exam-bonus-contract.md). The additive migration and source hooks do not enable any grant on their own. Never roll back to a receipt reader that does not include the separate exam bonus ledger after any award.
