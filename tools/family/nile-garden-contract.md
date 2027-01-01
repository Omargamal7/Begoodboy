# Nile City permanent garden expansion — cloud transaction v2

The virtual price is exactly **120,000 coins**. The existing Nile City bank balance is client-managed and included in the normal accepted cloud save envelope. This transaction is server-executed against that accepted balance, not a claim of an anti-cheat or server-verified earning ledger. A modified client could still manipulate ordinary coins as it could previously. Do not change the Study Hub signed cumulative reward receipt, old balances, game rewards, or existing save format to claim otherwise.

## Contract

Canonical Nile City origin only, matching grade cloud host, authenticated child or friend bearer; guest/local-only remains independent. The matching stable profile is always authenticated by the server.

POST /api/family/nile/garden-expand with JSON exactly:

    {"profile":"<same authenticated stable profile>","baseRevision":1,"mutationId":"<unique 8–96 URL-safe chars>","expectedPrice":120000}

Requires an already synchronized cloud envelope and sufficient valid integer `data.all.house.coins`. First success returns:

    {"ok":true,"revision":2,"data":{"version":1,"core":null,"all":{"house":{"coins":8000,"homeGardenExpansion":true}}},"updatedAt":1234567890,"gardenExpanded":true,"charged":120000,"alreadyPurchased":false,"purchaseRevision":2}

Actual `data` is the complete authoritative current save envelope, including every existing key, any core save, items/furniture, receipts, and other packs. Only `all.house.coins` and `all.house.homeGardenExpansion` change; do **not** subtract coins on the client. The same exact mutation ID (including after a later ordinary save), or an already-owned request at current revision, returns the current authoritative envelope, charged=0, alreadyPurchased=true, and original purchaseRevision. A successful response may have a newer revision than purchaseRevision if another device already saved on top. Do not replace unsynced local work; use existing conflict/recovery journal. An unrelated stale base is 409 and cannot charge. Persist request ID/base before sending and reuse exact pair on uncertain network retry. An old guest backup with a local-only expansion marker may not introduce a cloud entitlement.

GET /api/family/nile/save?profile=... keeps the existing response format and reads authoritative envelope + marker consistently. Cloud save POST retains CAS, signed Study Hub receipt and size checks. Introducing/removing the purchased marker or reusing purchase mutation ID through ordinary save/restore returns 409 GARDEN_ENTITLEMENT_CONFLICT. Do not silently rebase stale/guest restores; preserve their local export.

Errors:
* 401 no valid bearer; 403 wrong origin/site; 409 profile mismatch.
* 400 malformed request/marker.
* 409 GARDEN_SAVE_CONFLICT, current revision/updatedAt where available; stale or changed purchase base.
* 409 GARDEN_SYNC_REQUIRED, missing save or malformed existing balance.
* 409 GARDEN_PRICE_CHANGED: missing, stale or mismatched price quote; reload, no debit.
* 409 GARDEN_INSUFFICIENT_FUNDS, valid balance below price.
* 409 GARDEN_ENTITLEMENT_CONFLICT, marker conflict.
* 413 GARDEN_SAVE_TOO_LARGE, adding marker would exceed 512 KiB.
* 503 GARDEN_UNAVAILABLE, migration/reconciliation required; no debit.
* 429 rate limited; keep local pending state and retry safely.

No purchase telemetry or reward is needed to establish entitlement. A client may record informational activity after successful authoritative response, with deterministic event ID where appropriate.

## Atomicity and rollout

`nile-garden-migration.sql` is additive: one table and six triggers. It never modifies existing rows on application. A conditional single SQL INSERT to immutable per-profile entitlement (valid bearer + same revision + safe balance + no prior purchase) triggers exactly one revision-incrementing JSON debit/marker update in the same statement. Unique profile prevents duplicate purchase. Triggers reject an ordinary old-reader insert/update that introduces/removes the marker. Direct privileged profile deletion still cascades as existing account removal. The server additionally checks marker/entitlement and returns specific conflicts, including partial schema rollback fail-closed for purchased profiles.

Price-upgrade release (existing 12,000 schema and paid garden entitlements):
1. Verify the exact current schema and all deployed readers, and capture a private D1 Time Travel bookmark. Do not reset any existing marker, entitlement, reward, save, or balance. Existing owned gardens remain owned at their historic charge.
2. Deploy this compatible backend on both grades and parent first. Its ordinary read/save accepts either complete valid trigger pair. New garden purchases deliberately return 503 until the new trigger pair is present. Confirm every canonical origin and previous-worker expiry before schema change; old readers cannot understand the upgraded price schema.
3. Apply `nile-garden-price-v2-migration.sql` atomically in one D1 transaction/batch, replacing only two purchase triggers. Verify exact trigger SQL and unchanged existing rows/counts. New API only purchases at 120,000 and only after a matching quote; a cached old client with missing or old quote receives 409 without debit.
4. Deploy paired Nile City client with 120,000 displayed and quoted. Test independent guest contexts and synthetic authenticated profiles only; never charge real profiles. Existing cached offline guest software may retain original prices until refreshed: guest purchases are client-managed, not server-authoritative. No retroactive wallet edits.
5. Rollback: disable purchases while preserving read/save and all existing paid entitlements. Never restore an older DB backup that erases legitimate purchases. A full price rollback needs a coordinated migration to restore BOTH original price triggers atomically plus matching quote-aware API and UI; do not deploy old readers. Preserve immutable entitlement and save guards throughout.

Synthetic tests use SQLite with actual SQL triggers, authenticated real API handler, no live D1. Run `node tools/family/test-nile-garden.mjs` plus existing Nile/reward/history/profile API suites and native paired browser fixture.
