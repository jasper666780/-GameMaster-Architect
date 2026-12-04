// Spending protection. Per-minute and per-day request caps. In-memory counters are kept
// per Worker instance (best effort); with a KV namespace bound as USAGE the daily cap is
// shared across instances. The hard limit is the spending limit on your OpenAI project.
const minute = { start: 0, count: 0 };
const day = { key: '', count: 0 };

export async function checkLimits(env, now = Date.now()) {
  const perMinute = Number(env.RATE_PER_MINUTE) || 20;
  const perDay = Number(env.DAILY_CAP) || 400;
  if (now - minute.start >= 60000) { minute.start = now; minute.count = 0; }
  if (minute.count >= perMinute) return { ok: false, code: 'rate_limited', retryAfterMs: 60000 - (now - minute.start) };
  const key = `day-${new Date(now).toISOString().slice(0, 10)}`;
  if (day.key !== key) { day.key = key; day.count = 0; }
  let used = day.count;
  if (env.USAGE) { try { used = Math.max(used, Number(await env.USAGE.get(key)) || 0); } catch { /* KV optional */ } }
  if (used >= perDay) return { ok: false, code: 'daily_cap', retryAfterMs: 0 };
  minute.count++;
  day.count = used + 1;
  if (env.USAGE) { try { await env.USAGE.put(key, String(day.count), { expirationTtl: 172800 }); } catch { /* KV optional */ } }
  return { ok: true };
}
export function resetLimits() { minute.start = 0; minute.count = 0; day.key = ''; day.count = 0; }
