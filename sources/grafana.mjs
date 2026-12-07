// Source: Grafana (observe.tutorbot.bodhan.ai). Runs instant queries against its data sources through Grafana's data
// source proxy, using a Viewer service-account token (GitHub secret GRAFANA_TOKEN).
//   viewer-logs  Loki   (bodhan-cloud-logs) — the bot dashboards' adoption numbers come from the turn_record log line.
//                Keeps 31 days, so a 7-day window can only be read for Fridays up to ~24 days back.
//   viewer-prom  Mimir  (bodhan-cloud-prom)
const BASE = process.env.GRAFANA_URL || 'https://observe.tutorbot.bodhan.ai';
const TOKEN = process.env.GRAFANA_TOKEN;
const LOKI = 'viewer-logs', PROM = 'viewer-prom';

// Unix seconds at the end of the Friday (23:59:59 IST), or now if that is still ahead.
const endOf = (date) => Math.min(Math.floor(Date.parse(`${date}T23:59:59+05:30`) / 1000), Math.floor(Date.now() / 1000));

async function instant(path, expr, date) {
  if (!TOKEN) throw new Error('GRAFANA_TOKEN is not set');
  const url = `${BASE}${path}?` + new URLSearchParams({ query: expr, time: String(endOf(date)) });
  const res = await fetch(url, { headers: { Authorization: `Bearer ${TOKEN}` } });
  if (!res.ok) throw new Error(`Grafana ${res.status} for ${date}: ${(await res.text()).slice(0, 300)}`);
  const r = (await res.json()).data?.result?.[0];
  return r ? Number(r.value[1]) : null;
}

// Loki keeps 31 days: a 7-day window that starts before that would be only partly counted, so those Fridays are skipped.
const LOKI_DAYS = 31;
const each = (fn, keepDays = Infinity) => async (dates) => {
  const out = [];
  for (const date of dates) {
    if ((Date.now() / 1000 - endOf(date)) / 86400 + 7 > keepDays - 0.5) { out.push({ date, value: null }); continue; }
    try { out.push({ date, value: await fn(date) }); }
    catch (e) { console.warn(`  skipped ${date}: ${e.message.slice(0, 160)}`); out.push({ date, value: null }); }
  }
  if (out.every((x) => x.value == null)) throw new Error('no values returned');
  return out;
};

export const lokiAt = (expr) => each((d) => instant(`/api/datasources/proxy/uid/${LOKI}/loki/api/v1/query`, expr, d), LOKI_DAYS);
export const promAt = (expr) => each((d) => instant(`/api/datasources/proxy/uid/${PROM}/api/v1/query`, expr, d));

// The bots' adoption numbers, built the same way as the dashboard panels, over the 7 days to each Friday.
//   stream  the log stream selector (and filters on its labels)
//   after   filters on the parsed turn record, e.g. to leave out test sessions
export function botMetrics(stream, after = '', w = '7d') {
  const turns = `${stream} |= "turn_record" | json | evt="turn_record"${after ? ' | ' + after : ''}`;
  const questions = `sum(count_over_time(${turns} [${w}]))`;
  const users = `count(sum by (user_id)(count_over_time(${turns} | user_id != "" [${w}])))`;
  const conversations = `count(sum by (conversation_id)(count_over_time(${turns} | conversation_id != "" [${w}])))`;
  return {
    activeUsers: lokiAt(users),
    questionsPerUser: lokiAt(`${questions} / ${users}`),
    turnsPerConversation: lokiAt(`${questions} / ${conversations}`),
  };
}
