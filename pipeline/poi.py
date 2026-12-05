"""2. OSM Overpass → POI → хороо бүрээр тоолно.

Гаралт:
  pipeline/out/poi_points.json   [{kind, lat, lng, name, osm}]  (бүх цэг)
  pipeline/out/poi_counts.json   {khoroo_id: {kind: count}}

Ажиллуулах: .venv/bin/python pipeline/poi.py
(boundaries.py-г эхэлж ажиллуулсан байх ёстой.)
"""
from __future__ import annotations

import json

import geopandas as gpd
import pandas as pd

from common import OUT, overpass, session, write_json

# kind → Overpass шүүлтүүрүүд. Шинэ төрөл нэмэхдээ энд болон classify()-д нэмнэ.
# (Эрэмбэ чухал: нэг объект хэд хэдэн шүүлтүүрт таарвал эхнийх нь ялна.)
POI_KINDS: dict[str, list[str]] = {
    "cafe":       ['["amenity"="cafe"]'],
    "restaurant": ['["amenity"~"^(restaurant|fast_food|food_court)$"]'],
    "grocery":    ['["shop"~"^(convenience|supermarket|grocery|greengrocer|general)$"]'],
    "salon":      ['["shop"~"^(hairdresser|beauty|cosmetics)$"]'],
    "university": ['["amenity"~"^(university|college)$"]'],
    "school":     ['["amenity"~"^(school|kindergarten)$"]'],
    "mall":       ['["shop"~"^(mall|department_store)$"]'],
    "hospital":   ['["amenity"~"^(hospital|clinic)$"]'],
    "office":     ['["office"]', '["building"="office"]'],
    "bus_stop":   ['["highway"="bus_stop"]', '["public_transport"="platform"]["bus"="yes"]'],
    "tourism":    ['["tourism"~"^(hotel|hostel|guest_house|museum|attraction|gallery)$"]'],
}


def classify(tags: dict) -> str | None:
    a, s, t = tags.get("amenity", ""), tags.get("shop", ""), tags.get("tourism", "")
    if a == "cafe": return "cafe"
    if a in ("restaurant", "fast_food", "food_court"): return "restaurant"
    if s in ("convenience", "supermarket", "grocery", "greengrocer", "general"): return "grocery"
    if s in ("hairdresser", "beauty", "cosmetics"): return "salon"
    if a in ("university", "college"): return "university"
    if a in ("school", "kindergarten"): return "school"
    if s in ("mall", "department_store"): return "mall"
    if a in ("hospital", "clinic"): return "hospital"
    if "office" in tags or tags.get("building") == "office": return "office"
    if tags.get("highway") == "bus_stop" or (tags.get("public_transport") == "platform" and tags.get("bus") == "yes"):
        return "bus_stop"
    if t in ("hotel", "hostel", "guest_house", "museum", "attraction", "gallery"): return "tourism"
    return None


def fetch(bounds: tuple[float, float, float, float]) -> list[dict]:
    w, s, e, n = bounds
    bbox = f"{s:.4f},{w:.4f},{n:.4f},{e:.4f}"
    parts = "\n".join(f"  nwr{f}({bbox});" for fs in POI_KINDS.values() for f in fs)
    q = f"[out:json][timeout:240];\n(\n{parts}\n);\nout center tags;"
    data = overpass(q, session())
    pts, seen = [], set()
    for el in data["elements"]:
        key = (el["type"], el["id"])
        if key in seen:
            continue
        seen.add(key)
        lat = el.get("lat") or el.get("center", {}).get("lat")
        lng = el.get("lon") or el.get("center", {}).get("lon")
        kind = classify(el.get("tags", {}))
        if lat is None or kind is None:
            continue
        pts.append({"kind": kind, "lat": round(lat, 6), "lng": round(lng, 6),
                    "name": el.get("tags", {}).get("name", ""), "osm": f"{el['type'][0]}{el['id']}"})
    return pts


def main() -> None:
    kh = gpd.read_file(OUT / "khoroo_boundaries.geojson")
    print(f"Overpass-аас {len(POI_KINDS)} төрлийн POI татаж байна (1–3 мин)…")
    pts = fetch(tuple(kh.total_bounds))
    gp = gpd.GeoDataFrame(pts, geometry=gpd.points_from_xy([p["lng"] for p in pts], [p["lat"] for p in pts]), crs="EPSG:4326")
    j = gpd.sjoin(gp, kh[["id", "geometry"]], how="inner", predicate="within")
    j = j[~j.index.duplicated()]  # хилийн давхцал байвал нэг л хороонд тоолно
    counts = (j.groupby(["id", "kind"]).size().unstack(fill_value=0)
                .reindex(index=kh["id"], columns=list(POI_KINDS), fill_value=0))

    inside = j.drop(columns=["geometry", "index_right"]).rename(columns={"id": "khoroo_id"})
    write_json(OUT / "poi_points.json", inside.to_dict("records"))
    write_json(OUT / "poi_counts.json", {k: {c: int(v) for c, v in row.items()} for k, row in counts.iterrows()})

    print(f"✓ {len(pts)} POI татсан, {len(inside)} нь хорооны хил дотор")
    print(counts.sum().to_string())
    zero = (counts.sum(axis=1) == 0).sum()
    print(f"POI огт байхгүй хороо: {zero}/{len(kh)}")


if __name__ == "__main__":
    main()
