const H = { Authorization: `Bearer ${process.env.GRAFANA_TOKEN}` };
const B = 'https://observe.tutorbot.bodhan.ai/api/datasources/proxy/uid/viewer-logs/loki/api/v1';
const now = Date.now() * 1e6, ago = (d) => String(now - d * 864e11);
const show = async (label, path, p) => { const r = await fetch(`${B}/${path}?` + new URLSearchParams(p), { headers: H }); console.log(label, r.status, (await r.text()).slice(0, 1500)); };
await show('service_name values 30d:', 'label/service_name/values', { start: ago(30), end: String(now) });
await show('labels 30d:', 'labels', { start: ago(30), end: String(now) });
await show('TA lines 30d:', 'query', { query: 'sum by (service_name) (count_over_time({service_name=~".*assistant.*|.*teacher.*|ta.*"}[30d]))' });
