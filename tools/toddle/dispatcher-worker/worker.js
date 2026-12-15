// Zero-cost Cloudflare Worker scheduler for Omargamal7/Begoodboy.
// Cron trigger: "13 * * * *" (runs hourly at :13 UTC).
// Evaluates Africa/Cairo natively (DST-proof across April/October transitions):
//   - Daily 06:13 Cairo: dispatches ci-pipeline.yml (on-time daily asOf rollover)
//   - Sun-Thu 09:13-23:13 Cairo: dispatches toddle-sync.yml + checks last run health (<=1h JWT expiry alert)

const REPO = 'Omargamal7/Begoodboy';
const SCHOOL_DAYS = new Set(['Sun', 'Mon', 'Tue', 'Wed', 'Thu']);

function getCairoParts(date = new Date()) {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Africa/Cairo',
    weekday: 'short',
    hour: '2-digit',
    hour12: false,
  });
  const parts = Object.fromEntries(fmt.formatToParts(date).map(p => [p.type, p.value]));
  const hour = Number(parts.hour) % 24;
  return { weekday: parts.weekday, hour };
}

async function ghFetch(url, token, options = {}) {
  const init = {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'begoodboy-toddle-dispatcher',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(options.headers || {}),
    },
  };
  let resp = await fetch(url, init);
  if (resp.status === 429 || resp.status >= 500) {
    await new Promise(r => setTimeout(r, 1500));
    resp = await fetch(url, init);
  }
  return resp;
}

async function dispatchWorkflow(workflowFile, token, inputs = null) {
  const url = `https://api.github.com/repos/${REPO}/actions/workflows/${workflowFile}/dispatches`;
  const payload = { ref: 'main', ...(inputs ? { inputs } : {}) };
  const resp = await ghFetch(url, token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!resp.ok) {
    const body = await resp.text();
    throw new Error(`Dispatch ${workflowFile} failed (${resp.status}): ${body.slice(0, 200)}`);
  }
}

async function sendAlert(env, message) {
  if (!env.ALERT_WEBHOOK_URL) return;
  await fetch(env.ALERT_WEBHOOK_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain; charset=utf-8', Title: 'Begoodboy Sync Alert' },
    body: message,
  });
}

const ALERT_RECENCY_MS = 65 * 60 * 1000;

async function checkToddleHealth(env) {
  const url = `https://api.github.com/repos/${REPO}/actions/workflows/toddle-sync.yml/runs?status=completed&per_page=2`;
  const resp = await ghFetch(url, env.GH_PAT);
  if (!resp.ok) return;
  const data = await resp.json();
  const runs = data.workflow_runs || [];
  const latest = runs[0];
  const previous = runs[1];
  if (!latest || latest.conclusion !== 'failure') return;

  // Deduplicate alerts: only fire when the failure completed within the last 65 minutes
  // and represents a fresh transition into failure (so an expired JWT alerts once instead of 15x/day).
  const completedAt = Date.parse(latest.updated_at || latest.created_at || '');
  const ageMs = Date.now() - completedAt;
  if (!Number.isFinite(completedAt) || ageMs < 0 || ageMs > ALERT_RECENCY_MS) return;
  if (previous && previous.conclusion === 'failure') return;

  await sendAlert(
    env,
    `toddle-sync.yml failed (${latest.updated_at || latest.created_at}). Check TODDLE_JWT and run toddle_jwt_trigger.py on pong. ${latest.html_url}`
  );
}

export default {
  async scheduled(event, env, ctx) {
    if (!env.GH_PAT) throw new Error('Missing GH_PAT secret');
    const { weekday, hour } = getCairoParts(new Date(event.scheduledTime || Date.now()));
    const tasks = [];

    if (hour === 6) {
      tasks.push(dispatchWorkflow('ci-pipeline.yml', env.GH_PAT, { indexes_only: 'true' }));
    }
    if (SCHOOL_DAYS.has(weekday) && hour >= 9 && hour <= 23) {
      tasks.push(dispatchWorkflow('toddle-sync.yml', env.GH_PAT));
      tasks.push(checkToddleHealth(env));
    }

    const results = await Promise.allSettled(tasks);
    const errors = results.filter(r => r.status === 'rejected').map(r => r.reason?.message || String(r.reason));
    if (errors.length) {
      await sendAlert(env, `Dispatcher error (${weekday} ${hour}:13 Cairo): ${errors.join('; ')}`);
      throw new Error(errors.join('; '));
    }
  },
};
