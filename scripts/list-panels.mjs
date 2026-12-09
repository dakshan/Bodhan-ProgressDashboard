// Prints the panels and queries of the Grafana dashboards the metrics come from, and checks the data sources answer.
// Used to copy the right PromQL into metrics.config.mjs. Needs GRAFANA_TOKEN.
const BASE = process.env.GRAFANA_URL || 'https://observe.tutorbot.bodhan.ai';
const H = { Authorization: `Bearer ${process.env.GRAFANA_TOKEN}` };
const get = async (p) => { const r = await fetch(BASE + p, { headers: H }); const t = await r.text(); if (!r.ok) throw new Error(`${p} ${r.status} ${t.slice(0, 200)}`); return JSON.parse(t); };

for (const uid of (process.env.UIDS || 'tutorbot-product-overview,ta-exec-overview').split(',')) {
  const { dashboard: d } = await get(`/api/dashboards/uid/${uid}`);
  console.log(`\n=== ${d.title} (${uid})`);
  for (const v of d.templating?.list || []) console.log(`var ${v.name} type=${v.type} query=${JSON.stringify(v.query)} current=${JSON.stringify(v.current?.value)}`);
  const walk = (ps) => { for (const p of ps || []) { if (p.panels) walk(p.panels);
    if (!p.targets) { if (p.type === 'row') console.log(`\n-- row: ${p.title}`); continue; }
    console.log(`\n[${p.type}] ${p.title}  ds=${JSON.stringify(p.datasource)}${p.description ? `\n  desc: ${p.description}` : ''}`);
    for (const t of p.targets) console.log(`  ${t.refId}: ${t.expr || t.rawSql || JSON.stringify(t).slice(0, 200)}`); } };
  walk(d.panels);
}
try { const ds = await get('/api/datasources'); for (const x of ds) console.log(`datasource ${x.name} uid=${x.uid} type=${x.type}`); }
catch (e) { console.log('datasources list:', e.message); }
for (const name of ['viewer-prom']) {
  try { const x = await get(`/api/datasources/name/${name}`); console.log(`by name ${name}: uid=${x.uid} type=${x.type}`); } catch (e) { console.log(e.message); }
}
