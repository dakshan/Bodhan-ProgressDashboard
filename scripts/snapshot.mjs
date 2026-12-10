// Takes the Friday snapshot of every metric and saves it in data/snapshots.json.
//   node scripts/snapshot.mjs              this Friday (or the latest past Friday), IST
//   node scripts/snapshot.mjs --backfill 26   also fill the 26 Fridays before it from stored history
// A metric that fails is reported and skipped; the others are still saved. Exits 1 if any failed.
import { readFile, writeFile } from 'node:fs/promises';
import { programmes } from '../metrics.config.mjs';

const FILE = new URL('../data/snapshots.json', import.meta.url);
const args = process.argv.slice(2);
const backfill = args.includes('--backfill') ? Number(args[args.indexOf('--backfill') + 1] || 26) : 0;
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;

export function latestFriday(now = new Date()) {
  const ist = new Date(now.getTime() + 5.5 * 3600e3);          // calendar date in India
  ist.setUTCDate(ist.getUTCDate() - ((ist.getUTCDay() + 2) % 7)); // back to Friday (getUTCDay 5)
  return ist.toISOString().slice(0, 10);
}
const minusDays = (iso, n) => new Date(Date.parse(iso) - n * 864e5).toISOString().slice(0, 10);

const friday = latestFriday();
const dates = Array.from({ length: backfill + 1 }, (_, i) => minusDays(friday, 7 * (backfill - i)));

let store;
try { store = JSON.parse(await readFile(FILE, 'utf8')); } catch { store = { metrics: {} }; }

let failed = 0;
for (const p of programmes) for (const m of p.metrics) {
  if (only && m.id !== only) continue;
  if (!m.read) { console.log(`--   ${m.id}: coming soon, not read`); continue; }
  try {
    const points = await m.read(dates);
    const series = Object.fromEntries((store.metrics[m.id] || []).map((x) => [x.date, x]));
    for (const pt of points) if (pt.value != null && Number.isFinite(pt.value)) series[pt.date] = { date: pt.date, value: pt.value };
    store.metrics[m.id] = Object.values(series).sort((a, b) => a.date.localeCompare(b.date));
    console.log(`ok   ${m.id}: ${points.map((x) => x.value).join(', ')}`);
  } catch (e) { failed++; console.error(`FAIL ${m.id}: ${e.message}`); }
}
// Programme extras shown beside the cards (e.g. the list of models); kept from last time if a read fails.
store.details = store.details || {};
for (const p of programmes) if (p.details && (!only || p.metrics.some((m) => m.id === only))) {
  try { store.details[p.id] = await p.details(); console.log(`ok   ${p.id} details`); }
  catch (e) { failed++; console.error(`FAIL ${p.id} details: ${e.message}`); }
}
store.programmes = programmes.map(({ metrics, details, ...p }) => ({ ...p, metrics: metrics.map(({ read, ...m }) => m) }));
store.updated = new Date().toISOString();
store.latestFriday = friday;
if (!args.includes('--dry-run')) await writeFile(FILE, JSON.stringify(store, null, 1) + '\n');
process.exit(failed ? 1 : 0);
