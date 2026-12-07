#!/usr/bin/env bash
# Builds public/details.json from the newest deck in deck/inbox (newest = latest "updated as of" date on its title slide).
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
best=""; bestdate=""
for f in deck/inbox/*.pptx; do
  [ -e "$f" ] || continue
  python3 -I deck/from_pptx.py "$f" "$tmp/deck.json" >/dev/null
  python3 -I deck/extract.py "$tmp/deck.json" "$tmp/details.json" >/dev/null || true
  d=$(python3 -I -c "import json,sys; print(json.load(open(sys.argv[1]))['updatedAsOf'] or '')" "$tmp/details.json")
  if [[ "$d" > "$bestdate" ]]; then bestdate="$d"; best="$f"; cp "$tmp/details.json" "$tmp/best.json"; fi
done
[ -n "$best" ] || { echo "No deck in deck/inbox yet; keeping the current public/details.json"; exit 0; }
cp "$tmp/best.json" public/details.json
echo "Details from $best (updated as of $bestdate)"
