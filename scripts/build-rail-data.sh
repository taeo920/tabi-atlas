#!/usr/bin/env bash
set -euo pipefail

root=$(cd "$(dirname "$0")/.." && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

extract="${1:-}"
if [[ -z "$extract" ]]; then
  extract="$work/japan.osm.pbf"
  curl --fail --location --retry 3 \
    https://download.geofabrik.de/asia/japan-latest.osm.pbf --output "$extract"
fi

osmium tags-filter "$extract" w/railway=rail,subway,light_rail,tram,monorail,narrow_gauge,funicular \
  --output "$work/rail.osm.pbf"
osmium export "$work/rail.osm.pbf" --geometry-types=linestring --output-format=geojsonseq |
  python3 "$root/scripts/rail-geojson.py" "$work"

mkdir -p "$root/public/rail"
for tier in shinkansen major minor; do
  cp "$work/$tier.geojson" "$root/public/rail/$tier.geojson"
done
