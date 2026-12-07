// Source: Grafana (observe.tutorbot.bodhan.ai). Runs PromQL against a Prometheus/Mimir data source through Grafana's
// data source proxy, using a Viewer service-account token (GitHub secret GRAFANA_TOKEN).
const BASE = process.env.GRAFANA_URL || 'https://observe.tutorbot.bodhan.ai';
const TOKEN = process.env.GRAFANA_TOKEN;

// Value of `expr` at the end of each date (23:59:59 IST). One instant query per date keeps windows like [7d] exact.
export async function promAt(datasourceUid, expr, dates) {
  if (!TOKEN) throw new Error('GRAFANA_TOKEN is not set');
  const out = [];
  for (const date of dates) {
    const time = Math.min(Math.floor(Date.parse(`${date}T23:59:59+05:30`) / 1000), Math.floor(Date.now() / 1000));
    const url = `${BASE}/api/datasources/proxy/uid/${datasourceUid}/api/v1/query?` + new URLSearchParams({ query: expr, time });
    const res = await fetch(url, { headers: { Authorization: `Bearer ${TOKEN}` } });
    if (!res.ok) throw new Error(`Grafana ${res.status}: ${(await res.text()).slice(0, 300)}`);
    const body = await res.json();
    const r = body.data && body.data.result && body.data.result[0];
    out.push({ date, value: r ? Number(r.value[1]) : null });
  }
  return out;
}
