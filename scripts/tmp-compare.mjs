import { botMetrics } from '../sources/grafana.mjs';
const NT = 'session_kind!~"dev-client|probe|demo-room.*|tutor_probe.*" | room!~"dev-client|probe|demo-room.*|tutor_probe.*"';
const d = new Date().toISOString().slice(0, 10);
for (const [k, s] of Object.entries({ prod: '{service_name=~"teachers-assistant-agent|vihaan-agent"} | deploy_env="prod"', any: '{service_name=~"teachers-assistant-agent|vihaan-agent"}' })) {
  const m = botMetrics(s, NT);
  for (const n of ['activeUsers', 'questionsPerUser', 'turnsPerConversation']) {
    try { console.log('CMP', k, n, JSON.stringify(await m[n]([d]))); } catch (e) { console.log('CMP', k, n, 'ERR', e.message); }
  }
}
