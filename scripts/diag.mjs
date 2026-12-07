const H = { Authorization: `Bearer ${process.env.GRAFANA_TOKEN}` };
const B = 'https://observe.tutorbot.bodhan.ai/api/datasources/proxy/uid/viewer-logs/loki/api/v1';
const q = async (query) => { const r = await fetch(`${B}/query?` + new URLSearchParams({ query }), { headers: H }); const j = await r.json(); console.log(query, '=>', r.status, JSON.stringify(j.data?.result?.map((x) => [x.metric, x.value[1]]) ?? j).slice(0, 600)); };
await q('sum by (service_name, deployment_environment) (count_over_time({service_name=~"vihaan.*|teacher-backend"} |= "turn_record" [7d]))');
await q('sum by (service_name, deployment_environment, deploy_env, session_kind) (count_over_time({service_name=~"vihaan.*|teacher-backend"} |= "turn_record" | json | evt="turn_record" [7d]))');
const r = await fetch(`${B}/query_range?` + new URLSearchParams({ query: '{service_name="vihaan-agent"} |= "turn_record"', limit: '1', start: String((Date.now() - 864e5) * 1e6), end: String(Date.now() * 1e6) }), { headers: H });
const j = await r.json(); const s = j.data?.result?.[0]; console.log('sample labels:', JSON.stringify(s?.stream)); console.log('sample keys:', s ? Object.keys(JSON.parse(s.values[0][1])).join(',') : 'none');
