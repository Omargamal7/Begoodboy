# Begoodboy Cloudflare Worker Dispatcher ($0/month)

Bypasses GitHub Actions' best-effort `schedule` queue (which drifted 9–12 hours late and dropped Toddle sync ticks) by calling `workflow_dispatch` directly on a native `Africa/Cairo` schedule (DST-proof across Egypt's April/October transitions).

## Schedule (~355 requests/month; <0.02% of Cloudflare's 100k/day free tier)
- **Daily 06:13 Cairo:** dispatches `ci-pipeline.yml` (refreshes `now.json` & `README.md` on time every morning).
- **Sun–Thu 09:13–23:13 Cairo:** dispatches `toddle-sync.yml` with 1 automatic retry on HTTP 429/5xx, and checks the latest completed run to alert within ≤1 hour if `TODDLE_JWT` expires.
- **Fri–Sat 09:00, 18:00, and 23:00 Cairo:** the GitHub workflow schedules these directly with `Africa/Cairo`; the Worker does not dispatch them.

## 3-Step Deploy
1. Create a **Fine-Grained GitHub PAT** scoped ONLY to `Omargamal7/Begoodboy` with **Actions: Read and write** (no Contents/Secrets permissions).
2. From this directory (`tools/toddle/dispatcher-worker/`), run:
   ```bash
   npx wrangler login
   npx wrangler secret put GH_PAT
   # Optional: ntfy.sh topic URL (e.g. https://ntfy.sh/begoodboy-alerts-<random>)
   npx wrangler secret put ALERT_WEBHOOK_URL
   npx wrangler deploy
   ```
3. Verify live logs on the next `:13` tick with `npx wrangler tail`.
