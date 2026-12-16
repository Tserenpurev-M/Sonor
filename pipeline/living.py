"""Амьжиргааны түвшний ТООЦОО — хорооны гол цэгээс 1 км доторх барилгын бүтэц (OpenStreetMap).

Орон сууцны үнийн зар нээлттэй эх сурвалжаас авах боломжгүй (unegui 403, omch AI ботыг хориглосон,
zar.mn API төлбөртэй) тул барилгын өгөгдлөөр орлуулна (2026-12-16):
  ger_share = 1 км доторх барилгын шалны тооцоолсон талбайн хэдэн хувь нь гэр хорооллын тусдаа байшин вэ.
Бага байх тусам орон сууц, оффисын хороолол давамгай → худалдан авах чадвар өндөр байх магадлалтай.
Энэ нь орлогын ШУУД хэмжүүр биш: «чинээлэг» ба «энгийн» орон сууцыг ялгахгүй.

Оролт:  raw/osm/mongolia-latest.osm.pbf  (https://download.geofabrik.de/asia/mongolia-latest.osm.pbf, ~63 MB, ODbL)
        data/khoroo_model.json           (гол цэг — model.py)
Гаралт: data/khoroo_living.json

    ../.venv/bin/python living.py
"""
from __future__ import annotations

import datetime as dt
import json
import math

import numpy as np
import osmium

from common import DATA, RAW, write_json

PBF = RAW / "osm" / "mongolia-latest.osm.pbf"
RADIUS_M = 1000
MIN_BUILDINGS = 30  # 1 км-т үүнээс цөөн барилга бүртгэлтэй бол OSM дутуу байж болзошгүй → null
BBOX = (47.75, 106.6, 48.05, 107.3)  # S, W, N, E — Улаанбаатар
GER_TAGS = {"house", "detached", "hut", "ger", "cabin", "bungalow", "semidetached_house"}
SMALL_M2 = 150


def ring_area_m2(pts: list[tuple[float, float]]) -> tuple[float, float, float]:
    """(lat, lon) хаалттай олон өнцөгт → (талбай м², төвийн lat, төвийн lon). Жижиг талбайд хавтгай ойролцоолол."""
    cy = sum(p[0] for p in pts) / len(pts)
    cx = sum(p[1] for p in pts) / len(pts)
    kx = 111_320 * math.cos(math.radians(cy))
    xs = [p[1] * kx for p in pts]
    ys = [p[0] * 110_540 for p in pts]
    a = abs(sum(xs[i] * ys[i + 1] - xs[i + 1] * ys[i] for i in range(len(xs) - 1))) / 2
    return a, cy, cx


def is_ger_house(building: str, area: float, levels: float | None) -> bool:
    if building in GER_TAGS:
        return True
    return building in ("yes", "residential") and area < SMALL_M2 and (levels is None or levels <= 2)


def est_levels(area: float, levels: float | None) -> float:
    if levels:
        return levels
    return 1 if area < SMALL_M2 else 2 if area < 400 else 5


def load_buildings():
    S, W, N, E = BBOX
    lat, lng, floor, ger = [], [], [], []
    fp = osmium.FileProcessor(str(PBF)).with_locations().with_filter(osmium.filter.KeyFilter("building"))
    for o in fp:
        if not isinstance(o, osmium.osm.Way):
            continue
        try:
            pts = [(n.lat, n.lon) for n in o.nodes]
        except osmium.InvalidLocationError:
            continue
        if len(pts) < 4:
            continue
        a, cy, cx = ring_area_m2(pts)
        if not (S < cy < N and W < cx < E):
            continue
        b = o.tags.get("building")
        try:
            lv = float(o.tags.get("building:levels"))
        except (TypeError, ValueError):
            lv = None
        lat.append(cy); lng.append(cx)
        floor.append(a * est_levels(a, lv))
        ger.append(is_ger_house(b, a, lv))
    return np.array(lat), np.array(lng), np.array(floor), np.array(ger, dtype=bool)


def main() -> None:
    model = json.loads((DATA / "khoroo_model.json").read_text(encoding="utf-8"))
    lat, lng, floor, ger = load_buildings()
    print(f"УБ барилга: {len(lat)}, үүнээс гэр хорооллын байшин: {int(ger.sum())}")
    out: dict[str, dict | None] = {}
    for kid, k in model["khoroos"].items():
        a = k["anchor"]
        kx = 111_320 * math.cos(math.radians(a["lat"]))
        m = np.hypot((lng - a["lng"]) * kx, (lat - a["lat"]) * 110_540) <= RADIUS_M
        n = int(m.sum())
        total = float(floor[m].sum())
        if n < MIN_BUILDINGS or total <= 0:
            out[kid] = None
            continue
        out[kid] = {"ger_share": round(float(floor[m & ger].sum()) / total, 3), "buildings": n}
    r = osmium.io.Reader(str(PBF), osmium.osm.osm_entity_bits.NOTHING)
    osm_date = (r.header().get("osmosis_replication_timestamp") or "")[:10] or None  # OSM өгөгдлийн огноо (татсан өдөр биш)
    r.close()
    write_json(DATA / "khoroo_living.json", {
        "meta": {
            "source": "OpenStreetMap барилга (Geofabrik mongolia-latest)",
            "osm_date": osm_date,
            "built": dt.datetime.now(dt.UTC).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "radius_m": RADIUS_M,
            "min_buildings": MIN_BUILDINGS,
            "method": "1 км доторх барилгын шалны тооцоолсон талбайд гэр хорооллын тусдаа байшингийн эзлэх хувь",
        },
        "khoroos": out,
    })
    ok = sum(v is not None for v in out.values())
    print(f"data/khoroo_living.json: {ok}/{len(out)} хороо")


if __name__ == "__main__":
    main()
