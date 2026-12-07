import { lokiAt } from '../sources/grafana.mjs';
const d = [new Date().toISOString().slice(0, 10)];
for (const q of [
  'sum(count_over_time({service_name="teachers-assistant-agent"} |= "turn_record" [7d]))',
  'sum by (deploy_env) (count_over_time({service_name="teachers-assistant-agent"} |= "turn_record" [7d]))',
  'sum(count_over_time({service_name="teachers-assistant-agent"} | deploy_env="prod" |= "turn_record" [7d]))',
  'sum(count_over_time({service_name="teachers-assistant-agent"} | deploy_env=~".*" |= "turn_record" | json | evt="turn_record" [7d]))',
]) { try { console.log(q, '=>', JSON.stringify(await lokiAt(q)(d))); } catch (e) { console.log(q, 'ERR', e.message); } }
// all series for by-env
const r = await fetch(`https://observe.tutorbot.bodhan.ai/api/datasources/proxy/uid/viewer-logs/loki/api/v1/query?` + new URLSearchParams({ query: 'sum by (deploy_env, deployment_environment) (count_over_time({service_name="teachers-assistant-agent"} |= "turn_record" [7d]))' }), { headers: { Authorization: `Bearer ${process.env.GRAFANA_TOKEN}` } });
console.log(JSON.stringify((await r.json()).data?.result?.map((x) => [x.metric, x.value[1]])));
