# Nile City ↔ Study Hub account and save contract (v1)

The existing Study Hub grade-scoped profiles are the single account store. Nile City uses its own app-scoped session and save tables in the same FAMILY_DB. No additional Cloudflare account, password database, or secret is required on Nile City's hosting project.

## Deployment order

1. Apply `tools/family/nile-migration.sql` to the existing production `FAMILY_DB` on the Study Hub's Cloudflare account **before deploying the new API**. This additive idempotent migration creates three tables and indexes only; it never changes or deletes existing profile, session, assignment, score or progress rows. The full fresh-install `schema.sql` includes the same tables.
2. The existing grade Pages projects have `FAMILY_DB` and the same `FAMILY_AUTH_PEPPER` binding; no new binding on `nilecity.pages.dev`. Existing `functions/*`, `tools/family/*`, `app/*` build watch paths suffice. No changes to school sync.
3. Deploy the server API and parent dashboard from the reviewed Begoodboy commit, then verify the canonical **https://nilecity.pages.dev** frontend against it before releasing cloud login. GitHub Pages and offline HTML retain local guest use; do not allow auth on `omargamal7.github.io`, since its origin is shared by every repo under that account.

## Origin, credentials and response format

Base by selected profile grade:
- Grade 5: `https://g5a.pages.dev/api/family/nile/`
- Grade 6: `https://g6f.pages.dev/api/family/nile/`

The only accepted requesting origin is **https://nilecity.pages.dev**. The server requires that exact Origin on every Nile request, including GET/OPTIONS. It returns CORS headers only for that origin, **no Access-Control-Allow-Credentials**; frontend must use `credentials:'omit'`. Never forward Study Hub cookies, parent credentials or parent tokens. Use `Authorization: Bearer <token>` for authenticated calls. Keep bearer token in Nile origin memory/sessionStorage only, not URL, localStorage, save/export or logs. A Nile session belongs only to a single child/friend grade profile and expires after seven days; password change or parent reset revokes its Nile sessions as well as existing Study Hub sessions. Nile logout revokes only its own token, not independent Study Hub cookies.

All non-preflight responses JSON, `Cache-Control: private, no-store`. Errors `{error:string}`, except 409 stale save also returns revision metadata. Preflight OPTIONS 204, allowed GET/POST/OPTIONS, Authorization and Content-Type. 400 invalid input; 401 incorrect password/expired session; 403 disallowed origin; 409 name taken/profile changed/stale save; 413 too large; 415 JSON required; 429 throttled; 503 temporary unavailability. Never log credentials, bearer tokens or save contents.

| Request | Payload | Success |
|---|---|---|
| GET `challenge?name=<name>` | — | `{salt,iterations:600000,version:1}` |
| POST `login` | `{name,credential}` | `{profile:{id,grade,name,role},token,expires}` |
| POST `register` | `{name,credential}` | same as login |
| GET `me` | bearer | `{profile,expires}` |
| POST `logout` | `{profile:<id>}`, bearer | `{ok:true}` |
| GET `save?profile=<id>` | bearer | `{revision,data,updatedAt}` |
| POST `save` | below, bearer | `{ok:true,revision,updatedAt}` |
| POST `events` | below, bearer | `{ok:true,accepted,tracked}` |

Use the exact same PBKDF2-SHA256, 600,000 iterations, 256-bit output and hex salt/credential encoding as Study Hub. Two-character minimum and existing 128-unit maximum in UI, nonblocking short-password warning. The password-equivalent derived credential crosses HTTPS only; plaintext passwords never sent. Existing server HMAC verifier and grade-scoped canonical username rules are shared. Parent/family reserved names cannot be registered as friends, public nickname signup requires no parental approval. Login/registration throttles are **shared**, not independent second attempts. Friends' accounts save their own data; they are never included in the parent's dashboard.

## Save protocol: separate per-user game snapshots

`GET save?profile=<authenticated-id>` returns `{revision:0,data:null,updatedAt:null}` when no cloud save exists, otherwise the current authoritative save and revision. Each profile has its own row; Nile saves are separate from all Study Hub data.

```json
{
  "profile": "<authenticated stable profile.id>",
  "baseRevision": 0,
  "mutationId": "<unique UUID or 8–96 ASCII letters/digits/_/->",
  "data": {"version":1, "core":null, "all":{}}
}
```

`core` is null or an object; `all` is an object of the current game's validated save fragments. Only those three top-level fields are permitted. The server stores an opaque JSON snapshot ≤512 KiB (UTF-8 bytes); request body max 516 KiB. It never treats client coin balances, rewards or game results as server-authoritative. Client must validate/import only game-state keys for this active profile, not another player's guest keys, tokens, private notes or arbitrary site storage. Reject oversized uploads with 413; keep the local copy and offer export. Save requests additionally capped at 120/min/profile. Timestamp fields `expires` and `updatedAt` are Unix seconds.

The server atomically checks `baseRevision` and only increments when it matches the row; concurrent writers cannot silently overwrite each other. An identical retry of the latest mutation (including original base, idempotency ID and exact snapshot) returns its original committed revision/time. A changed or stale request gets 409 `{error,revision,updatedAt}`; never blindly rebase/overwrite. The client must retain its pending local snapshot and present explicit resolution: download current cloud copy, keep/export local, or explicitly choose to replace cloud after seeing both. Preserve anonymous/guest and other profile data. Import an old anonymous save only after an explicit preview/choice; don't automatically attach it to a new login.

## Activity events and parent dashboard

```json
{
  "profile":"<authenticated stable profile.id>",
  "events":[
    {"id":"unique-event-uuid","kind":"lesson","action":"completed","code":"MA18","label":"Prime factors","correct":8,"total":10},
    {"id":"another-event-uuid","kind":"clubhouse","action":"placed","code":"bench","label":"Locker bench"}
  ]
}
```

Up to 20 events per request (60 requests/min/profile). Event IDs 8–96 ASCII letters/digits/_/-; kinds exactly `lesson`, `game`, `clubhouse`; action lower-case slug 1–48 characters; code 1–120 ASCII letters/digits or . _ : / -; label plain text 1–120 characters, no control characters. Optional correct/total both present, nonnegative integers, correct ≤ total ≤ 10000. Send actual game events only, no synthetic scores or free text. The server derives user/grade from bearer session and requires body/profile query match, never trusts a submitted other identity. Duplicate event IDs are idempotent. `accepted` acknowledges the batch, including duplicates; friend accounts return `{ok:true,accepted:0,tracked:false}` (no family monitoring events stored). Guest mode doesn't call the cloud. Event times are when the server recorded them, not reconstructed offline times.

The authenticated parent dashboard's two family cards separately report `nile:{available,today,totals,recent,save}`, only for Jimmy and Murad. Recent events report kind, action, code, label, optional scores and recordedAt. Save metadata reports revision/time only, never raw save state. Nile game-reported counts and scores are distinct from Study Hub first-attempt school scores. If the additive migration isn't applied yet, the parent dashboard shows Nile reporting unavailable while the previous Study Hub data remains usable.

## QA

```sh
node tools/family/test-api.mjs
node tools/family/test-nile-api.mjs
NODE_PATH=/path/to/node_modules node tools/family/test-nile-browser.mjs
```

Tests use isolated SQLite D1-compatible simulator and staged real Chromium origins, not real family accounts. Verify the production Cloudflare Free runtime, CORS, account/session isolation and real integrated Nile frontend before claiming live.
