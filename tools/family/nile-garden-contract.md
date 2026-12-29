# Nile City permanent garden expansion — cloud transaction v1

The virtual price is exactly **12,000 coins**. The existing Nile City bank balance is client-managed and included in the normal accepted cloud save envelope. This transaction is server-executed against that accepted balance, not a claim of an anti-cheat or server-verified earning ledger. A modified client could still manipulate ordinary coins as it could previously. Do not change the Study Hub signed cumulative reward receipt, old balances, game rewards, or existing save format to claim otherwise.

## Contract

Canonical Nile City origin only, matching grade cloud host, authenticated child or friend bearer; guest/local-only remains independent. The matching stable profile is always authenticated by the server.

POST /api/family/nile/garden-expand with JSON exactly:

    {"profile":"<same authenticated stable profile>","baseRevision":1,"mutationId":"<unique 8–96 URL-safe chars>"}

Requires an already synchronized cloud envelope and sufficient valid integer `data.all.house.coins`. First success returns:

    {"ok":true,"revision":2,"data":{"version":1,"core":null,"all":{"house":{"coins":8000,"homeGardenExpansion":true}}},"updatedAt":1234567890,"gardenExpanded":true,"charged":12000,"alreadyPurchased":false,"purchaseRevision":2}

Actual `data` is the complete authoritative current save envelope, including every existing key, any core save, items/furniture, receipts, and other packs. Only `all.house.coins` and `all.house.homeGardenExpansion` change; do **not** subtract coins on the client. The same exact mutation ID (including after a later ordinary save), or an already-owned request at current revision, returns the current authoritative envelope, charged=0, alreadyPurchased=true, and original purchaseRevision. A successful response may have a newer revision than purchaseRevision if another device already saved on top. Do not replace unsynced local work; use existing conflict/recovery journal. An unrelated stale base is 409 and cannot charge. Persist request ID/base before sending and reuse exact pair on uncertain network retry. An old guest backup with a local-only expansion marker may not introduce a cloud entitlement.

GET /api/family/nile/save?profile=... keeps the existing response format and reads authoritative envelope + marker consistently. Cloud save POST retains CAS, signed Study Hub receipt and size checks. Introducing/removing the purchased marker or reusing purchase mutation ID through ordinary save/restore returns 409 GARDEN_ENTITLEMENT_CONFLICT. Do not silently rebase stale/guest restores; preserve their local export.

Errors:
* 401 no valid bearer; 403 wrong origin/site; 409 profile mismatch.
* 400 malformed request/marker.
* 409 GARDEN_SAVE_CONFLICT, current revision/updatedAt where available; stale or changed purchase base.
* 409 GARDEN_SYNC_REQUIRED, missing save or malformed existing balance.
* 409 GARDEN_INSUFFICIENT_FUNDS, valid balance below price.
* 409 GARDEN_ENTITLEMENT_CONFLICT, marker conflict.
* 413 GARDEN_SAVE_TOO_LARGE, adding marker would exceed 512 KiB.
* 503 GARDEN_UNAVAILABLE, migration/reconciliation required; no debit.
* 429 rate limited; keep local pending state and retry safely.

No purchase telemetry or reward is needed to establish entitlement. A client may record informational activity after successful authoritative response, with deterministic event ID where appropriate.

## Atomicity and rollout

`nile-garden-migration.sql` is additive: one table and six triggers. It never modifies existing rows on application. A conditional single SQL INSERT to immutable per-profile entitlement (valid bearer + same revision + safe balance + no prior purchase) triggers exactly one revision-incrementing JSON debit/marker update in the same statement. Unique profile prevents duplicate purchase. Triggers reject an ordinary old-reader insert/update that introduces/removes the marker. Direct privileged profile deletion still cascades as existing account removal. The server additionally checks marker/entitlement and returns specific conflicts, including partial schema rollback fail-closed for purchased profiles.

Production preflight (aggregate only, no private save export):
1. Verify actual current main and all deployed readers, exact prior signed-reward migration/bindings, no pre-existing true garden markers. If any marker exists from an unrelated/legacy prototype, stop and reconcile; do not retroactively grant or deduct. Require no existing garden schema objects or verify their exact SQL matches the 12,000-price migration; never silently accept obsolete 1,200-price triggers. Capture private D1 Time Travel bookmark.
2. Apply exact additive migration first (safe with old readers, no purchases and no existing markers). Verify one new table/six triggers, zero entitlement rows, existing counts/reward aggregates unchanged apart from ordinary ongoing legitimate study. Old clients cannot forge a marker; legitimate marker-free saves keep working.
3. Deploy compatible Begoodboy backend to BOTH grade origins and parent reader; verify exact immutable/canonical builds, guest/CORS auth and unchanged runtime binding. A pre-migration new backend is also safe: ordinary marker-free saves work, purchase returns 503. Never activate client while any old reader could be reached. Test exact integrated synthetic D1 before release.
4. Deploy exact paired Nile City client only after backend/migration verified across both grades. Guests may purchase locally in their separate guest bank; signed-in paid expansion is online-only, after flushing acknowledged cloud revision. Never test with real child credentials, grant real entitlement manually or charge production test balances.
5. Keep migration and marker guards permanently once any purchase happens. Do not drop table/triggers, reset entitlement, restore a pre-purchase DB bookmark or remove marker in a client rollback (would erase genuine paid progress). A client rollback must preserve marker; old code without marker causes conflict rather than loss. Disable purchase UI/endpoint if necessary while retaining valid entitlements; coordinate recovery from current cloud state. Existing ordinary client coin model (including its prior backup manipulation limitations) remains unchanged.

Synthetic tests use SQLite with actual SQL triggers, authenticated real API handler, no live D1. Run `node tools/family/test-nile-garden.mjs` plus existing Nile/reward/history/profile API suites and native paired browser fixture.
