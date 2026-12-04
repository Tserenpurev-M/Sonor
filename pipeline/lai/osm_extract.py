"""OSM .pbf/.osm → jsonl files for Ulaanbaatar.

Outputs (in out_dir):
  buildings.jsonl {id, lat, lon, footprint:[[lat,lon],…], kind, height_m, has_levels, name?}
  pois.jsonl      {id, lat, lon, kind, name?}         (from nodes and from closed ways)
  roads.jsonl     {id, class, coords:[[lat,lon],…]}  (class ∈ trunk, primary, secondary)
  areas.jsonl     {id, admin_level, name, polygon:[[[lat,lon],…]]}  (outer rings only)
  names.jsonl     {name, lat, lon, kind}              (gazetteer for geocoding)

Usage: python -m lai.osm_extract <in.pbf> <out_dir>
"""
from __future__ import annotations

import json
import re
import sys
from collections import Counter
from pathlib import Path
from typing import Literal

import osmium

from lai import config

RESIDENTIAL = {"apartments", "residential", "house", "dormitory", "detached", "terrace"}
OFFICE_BUILDINGS = {"office", "commercial"}
EDUCATION_BUILDINGS = {"university", "school", "college", "kindergarten"}
HEALTH_BUILDINGS = {"hospital", "clinic"}
ROAD_CLASSES = {"trunk", "primary", "secondary"}

_NUM = re.compile(r"^\s*(\d+(?:[.,]\d+)?)\s*(m|м)?\s*$")


def _num(v: str | None) -> float | None:
    if not v:
        return None
    m = _NUM.match(v)
    return float(m.group(1).replace(",", ".")) if m else None


def building_height(tags: dict[str, str]) -> tuple[float, bool]:
    """height tag → levels×3.35+1.3 → 10 m (has_levels False)."""
    h = _num(tags.get("height"))
    if h is not None and h > 0:
        return h, True
    lv = _num(tags.get("building:levels"))
    if lv is not None and lv > 0:
        return round(lv * 3.35 + 1.3, 2), True
    return 10.0, False


def classify_building(tags: dict[str, str]) -> Literal["residential", "office", "commercial", "education", "health", "other"]:
    b = tags.get("building", "")
    if b in RESIDENTIAL:
        return "residential"
    if b in OFFICE_BUILDINGS or "office" in tags:
        return "office"
    if b in EDUCATION_BUILDINGS or tags.get("amenity") in {"university", "college", "school", "kindergarten"}:
        return "education"
    if b in HEALTH_BUILDINGS or tags.get("amenity") in {"hospital", "clinic"}:
        return "health"
    if b in {"retail", "supermarket", "kiosk"} or "shop" in tags:
        return "commercial"
    return "other"


def classify_poi(tags: dict[str, str]) -> str | None:
    a, s = tags.get("amenity"), tags.get("shop")
    if a == "cafe":
        return "cafe"
    if s in {"convenience", "supermarket", "grocery"}:
        return "grocery"
    if a == "pharmacy" or s == "chemist":
        return "pharmacy"
    if s in {"beauty", "hairdresser"}:
        return "beauty"
    if a in {"restaurant", "fast_food"}:
        return "restaurant"
    if "office" in tags:
        return "office"
    if a in {"university", "college"}:
        return "university"
    if a in {"school", "kindergarten"}:
        return "school"
    if a in {"hospital", "clinic", "doctors"}:
        return "hospital"
    if s in {"mall", "department_store"}:
        return "mall"
    if tags.get("highway") == "bus_stop" or (tags.get("public_transport") == "platform" and tags.get("bus") == "yes"):
        return "bus_stop"
    return None


def _in_bbox(lat: float, lon: float, bbox) -> bool:
    s, w, n, e = bbox
    return s <= lat <= n and w <= lon <= e


def _centroid(pts: list[list[float]]) -> tuple[float, float]:
    ring = pts[:-1] if len(pts) > 1 and pts[0] == pts[-1] else pts
    return sum(p[0] for p in ring) / len(ring), sum(p[1] for p in ring) / len(ring)


def _way_coords(w) -> list[list[float]] | None:
    try:
        return [[round(n.lat, 7), round(n.lon, 7)] for n in w.nodes]
    except osmium.InvalidLocationError:
        return None


def extract(pbf_path: Path, out_dir: Path, bbox=config.BBOX) -> dict[str, int]:
    out_dir = Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    files = {k: open(out_dir / f"{k}.jsonl", "w", encoding="utf-8") for k in ("buildings", "pois", "roads", "areas", "names")}
    counts: Counter = Counter()
    admin_levels: Counter = Counter()

    def write(kind: str, obj: dict) -> None:
        files[kind].write(json.dumps(obj, ensure_ascii=False) + "\n")
        counts[kind] += 1

    fp = osmium.FileProcessor(str(pbf_path)).with_locations().with_areas(osmium.filter.KeyFilter("boundary", "building"))
    try:
        for o in fp:
            tags = {t.k: t.v for t in o.tags}
            if o.is_node():
                lat, lon = o.location.lat, o.location.lon
                if not _in_bbox(lat, lon, bbox):
                    continue
                kind = classify_poi(tags)
                name = tags.get("name")
                if kind:
                    write("pois", {"id": o.id, "lat": lat, "lon": lon, "kind": kind, **({"name": name} if name else {})})
                if name and (kind or "place" in tags):
                    write("names", {"name": name, "lat": lat, "lon": lon, "kind": kind or "place"})
            elif o.is_way():
                coords = _way_coords(o)
                if not coords or len(coords) < 2:
                    continue
                name = tags.get("name")
                hw = tags.get("highway")
                if hw:
                    if not any(_in_bbox(p[0], p[1], bbox) for p in coords):
                        continue
                    if hw in ROAD_CLASSES:
                        write("roads", {"id": o.id, "class": hw, "coords": coords})
                    if name:
                        mid = coords[len(coords) // 2]
                        write("names", {"name": name, "lat": mid[0], "lon": mid[1], "kind": "street"})
                    continue
                if not o.is_closed() or len(coords) < 4:
                    continue
                lat, lon = _centroid(coords)
                if not _in_bbox(lat, lon, bbox):
                    continue
                if "building" in tags:
                    h, has = building_height(tags)
                    write("buildings", {"id": o.id, "lat": lat, "lon": lon, "footprint": coords,
                                        "kind": classify_building(tags), "height_m": h, "has_levels": has,
                                        **({"name": name} if name else {})})
                    if name:
                        write("names", {"name": name, "lat": lat, "lon": lon, "kind": "building"})
                kind = classify_poi(tags)
                if kind:
                    write("pois", {"id": o.id, "lat": lat, "lon": lon, "kind": kind, **({"name": name} if name else {})})
            elif o.is_area() and not o.from_way():
                rings = [[[round(n.lat, 7), round(n.lon, 7)] for n in r] for r in o.outer_rings()]
                if not rings:
                    continue
                lat, lon = _centroid(rings[0])
                if tags.get("boundary") == "administrative" and tags.get("name"):
                    if not any(_in_bbox(p[0], p[1], bbox) for r in rings for p in r):
                        continue
                    lvl = int(tags["admin_level"]) if tags.get("admin_level", "").isdigit() else None
                    admin_levels[lvl] += 1
                    write("areas", {"id": o.orig_id(), "admin_level": lvl, "name": tags["name"], "polygon": rings})
                elif "building" in tags and _in_bbox(lat, lon, bbox):
                    h, has = building_height(tags)
                    write("buildings", {"id": -o.orig_id(), "lat": lat, "lon": lon, "footprint": rings[0],
                                        "kind": classify_building(tags), "height_m": h, "has_levels": has,
                                        **({"name": tags["name"]} if tags.get("name") else {})})
    finally:
        for f in files.values():
            f.close()
    result = {k: counts[k] for k in ("buildings", "pois", "roads", "areas", "names")}
    result["admin_levels"] = dict(sorted(admin_levels.items(), key=lambda kv: (kv[0] is None, kv[0])))
    return result


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit("usage: python -m lai.osm_extract <in.pbf> <out_dir>")
    print(json.dumps(extract(Path(sys.argv[1]), Path(sys.argv[2])), ensure_ascii=False))
