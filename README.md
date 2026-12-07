# Programme progress dashboard

A public page that shows how each programme and product is doing, week by week.

- **Every Friday at 19:00 IST** a GitHub Action (`.github/workflows/friday-snapshot.yml`) reads each metric and adds that
  Friday's value to `data/snapshots.json`, then copies it to `public/snapshots.json`.
- **The page** (`public/`, deployed on Vercel) shows for each metric the latest Friday value, the % change since the
  previous Friday with that date, and a trend line of the last 12 Fridays.
- **History:** run the workflow by hand with `backfill` = 26 to fill the earlier Fridays from each source's stored history.

## Sources
| Source | File | Access |
|---|---|---|
| AI Literacy app database (Supabase) | `sources/supabase.mjs` | Public function `public_programme_metrics()` (aggregates only), added by `db/068_public_programme_metrics.sql` in the ai-literacy-dashboard repo |
| Grafana (tutor bot, teaching assistant) | `sources/grafana.mjs` | Secret `GRAFANA_TOKEN`: a Viewer service-account token |

## Adding a metric
Add an entry to `metrics.config.mjs` with a label, a plain-language explanation and a `read(dates)` function. A new kind
of source gets its own file in `sources/`.

## Running locally
`GRAFANA_TOKEN=... node scripts/snapshot.mjs` (add `--backfill 26` for history, `--only <metric-id>` for one metric).

## Notes on the Grafana numbers
- The bots' numbers come from Loki (`viewer-logs`), from the `turn_record` log line, the same way the Grafana panels count
  them, over the 7 days to each Friday, production only.
- Loki keeps **31 days**, so a backfill can only reach Fridays up to about 24 days back. Fridays before that are left empty;
  the trend grows by one point every week from now on.
- The Teaching Assistant cards show "Coming soon" for now (no `read`). It logs as `vihaan-agent`. The Grafana dashboard `ta-exec-overview` still asks for
  `teachers-assistant-agent`, which has sent nothing in the last 30 days (checked 2026-12-07).
- `node scripts/list-panels.mjs` prints every panel's query on the two dashboards, to copy new metrics from.
