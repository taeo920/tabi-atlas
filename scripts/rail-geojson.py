"""Split Osmium GeoJSON sequences into the three published rail layers."""

from contextlib import ExitStack
import json
from pathlib import Path
import sys


def rail_tier(tags):
    railway = tags.get("railway")
    if railway not in {"rail", "subway", "light_rail", "tram", "monorail", "narrow_gauge", "funicular"}:
        return None
    if tags.get("service") or tags.get("usage") in {"industrial", "military", "test", "tourism"}:
        return None
    names = " ".join(tags.get(key, "") for key in ("name", "name:ja", "name:en", "official_name"))
    if railway == "rail" and (
        tags.get("highspeed") == "yes" or "新幹線" in names or "shinkansen" in names.lower()
    ):
        return "shinkansen"
    if railway == "rail" and tags.get("usage") == "main":
        return "major"
    return "minor"


def write_rail_layers(source, output_directory):
    tiers = ("shinkansen", "major", "minor")
    counts = dict.fromkeys(tiers, 0)
    with ExitStack() as stack:
        files = {
            tier: stack.enter_context((output_directory / f"{tier}.geojson").open("w"))
            for tier in tiers
        }
        for output in files.values():
            output.write('{"type":"FeatureCollection","features":[')
        for line in source:
            feature = json.loads(line.lstrip("\x1e"))
            tier = rail_tier(feature["properties"])
            if tier is None or feature["geometry"]["type"] != "LineString":
                continue
            # Five decimal places preserve approximately one-metre precision.
            coords = []
            for lon, lat in feature["geometry"]["coordinates"]:
                point = (round(lon, 5), round(lat, 5))
                if not coords or coords[-1] != point:
                    coords.append(point)
            if len(coords) < 2:
                continue
            output = files[tier]
            if counts[tier]:
                output.write(",")
            feature["geometry"]["coordinates"] = coords
            feature["properties"] = {}
            json.dump(feature, output, separators=(",", ":"))
            counts[tier] += 1
        for output in files.values():
            output.write("]}\n")
    if not all(counts.values()):
        raise SystemExit(f"Missing rail tiers in the source data: {counts}")
    print(f"Rail ways per layer: {counts}")


if __name__ == "__main__":
    write_rail_layers(sys.stdin, Path(sys.argv[1]))
