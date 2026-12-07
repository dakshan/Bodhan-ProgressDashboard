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
