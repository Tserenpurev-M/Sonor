"""5. Бүгдийг нэгтгэж Next.js апп уншдаг JSON гаргана.

  data/khoroo.json  — хороо бүр: хил (хялбаршуулсан), POI тоо, хүн ам, түрээс, хүний урсгал,
                      data_quality. ОНОО ЭНД ТООЦОХГҮЙ — /lib/scoring.ts тооцно (жин, бизнесийн
                      төрлөөс хамаарна).
  data/poi.json     — POI цэгүүд (дэлгэрэнгүй газрын зурагт)

Дараалал: boundaries.py → poi.py → rent_scraper.py → population_nso.py → population.py → build.py
"""
from __future__ import annotations

import json
from datetime import date

import geopandas as gpd

from common import DATA, OUT, RAW, write_json

MIN_RENT_LISTINGS = 3  # хорооны медиан итгэлтэй гэж үзэх хамгийн бага зарын тоо


def _load(name, default):
    p = OUT / name
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else default


def _pop_source() -> str:
    """population_nso.py бичсэн эх сурвалж/он, эсвэл гараар оруулсан CSV."""
    p = RAW / "population_source.json"
    if p.exists():
        s = json.loads(p.read_text(encoding="utf-8"))
        return f"Үндэсний статистикийн хороо (1212.mn), {s['year']} он"
    return "1212.mn (гараар)"


def pct_rank(values: dict[str, float]) -> dict[str, float]:
    """0–100 percentile rank (тэнцүү утга → дундаж байр)."""
    items = sorted(values.items(), key=lambda kv: kv[1])
    n = len(items)
    out, i = {}, 0
    while i < n:
        j = i
        while j + 1 < n and items[j + 1][1] == items[i][1]:
            j += 1
        r = ((i + j) / 2) / (n - 1) * 100 if n > 1 else 50
        for k in range(i, j + 1):
            out[items[k][0]] = r
        i = j + 1
    return out


def main() -> None:
    kh = gpd.read_file(OUT / "khoroo_boundaries.geojson")
    counts = _load("poi_counts.json", {})
    rent = _load("rent_by_khoroo.json", {"khoroo": {}, "district": {}, "sources": []})
    pop = _load("population.json", {})
    field = _load("field_counts.json", {})
    points = _load("poi_points.json", [])

    area = dict(zip(kh["id"], kh["area_km2"]))
    dens = lambda kid, *kinds: sum(counts.get(kid, {}).get(k, 0) for k in kinds) / max(area[kid], 0.01)  # noqa: E731

    # Хүний урсгалын ОРЛУУЛАХ үзүүлэлт (proxy): 3 нягтралын percentile-ийн дундаж, 0–100.
    #   автобусны буудал/км² + (их сургууль+оффис+ТӨВ)/км² + нийт POI/км²
    r_bus = pct_rank({k: dens(k, "bus_stop") for k in area})
    r_anchor = pct_rank({k: dens(k, "university", "office", "mall") for k in area})
    r_all = pct_rank({k: sum(counts.get(k, {}).values()) / max(area[k], 0.01) for k in area})
    proxy = {k: round((r_bus[k] + r_anchor[k] + r_all[k]) / 3, 1) for k in area}

    simple = kh.copy()
    simple["geometry"] = simple.geometry.simplify(0.0002, preserve_topology=True)
    geoms = json.loads(simple[["id", "geometry"]].to_json())["features"]
    geom_by_id = {g["properties"]["id"]: g["geometry"] for g in geoms}

    def rnd(coords):
        return [rnd(c) for c in coords] if isinstance(coords[0], list) else [round(coords[0], 5), round(coords[1], 5)]

    out = []
    for _, r in kh.iterrows():
        kid = r["id"]
        c = counts.get(kid, {})
        p = pop.get(kid, {})
        population = p.get("population")
        households = p.get("households")

        rk = rent["khoroo"].get(kid)
        rd = rent["district"].get(r["district"])
        if rk and rk["count"] >= MIN_RENT_LISTINGS:
            rent_obj = {"median_m2": rk["median_m2"], "count": rk["count"], "level": "khoroo"}
        elif rd:
            rent_obj = {"median_m2": rd["median_m2"], "count": rd["count"], "level": "district"}
        else:
            rent_obj = {"median_m2": None, "count": 0, "level": None}

        if kid in field:
            ft = {"value": field[kid], "kind": "field", "proxy": proxy[kid]}
        else:
            ft = {"value": proxy[kid], "kind": "proxy", "proxy": proxy[kid]}

        # data_quality: 4 төрлийн өгөгдлөөс хэд нь бүрэн. 1 = бүрэн, 0.5 = ойролцоо/дүүргийн түвшин, 0 = алга
        q = {
            "poi": 1.0 if sum(c.values()) > 0 else 0.0,
            "population": 1.0 if population else 0.0,
            "rent": 1.0 if rent_obj["level"] == "khoroo" else 0.5 if rent_obj["level"] == "district" else 0.0,
            "foot_traffic": 1.0 if ft["kind"] == "field" else 0.5,
        }
        out.append({
            "id": kid, "district": r["district"], "khoroo": r["khoroo"], "khoroo_number": int(r["khoroo_number"]),
            "name": f"{r['district']}, {r['khoroo']}",
            "lat": r["lat"], "lng": r["lng"], "area_km2": r["area_km2"],
            "poi": {k: int(v) for k, v in c.items()},
            "population": population, "households": households,
            "pop_density": round(population / r["area_km2"]) if population else None,
            "rent": rent_obj,
            "foot_traffic": ft,
            "data_quality": {"fields": q, "score": sum(q.values()), "of": len(q),
                             "missing": [k for k, v in q.items() if v == 0],
                             "approx": [k for k, v in q.items() if v == 0.5]},
            "geometry": {"type": geom_by_id[kid]["type"], "coordinates": rnd(geom_by_id[kid]["coordinates"])},
        })

    meta = {
        "built": date.today().isoformat(),
        "count": len(out),
        "sources": {
            "boundaries": kh["boundary_source"].iat[0],
            "poi": "OpenStreetMap (Overpass API)",
            "rent": rent.get("sources") or [],
            "population": _pop_source() if pop else None,
            "foot_traffic": "газар дээр тоолсон" if field else "ойролцоо тооцоо (OSM proxy)",
        },
    }
    write_json(DATA / "khoroo.json", {"meta": meta, "khoroos": out})

    kinds = sorted({p["kind"] for p in points})
    write_json(DATA / "poi.json", {"kinds": kinds, "points": [
        [kinds.index(p["kind"]), p["lat"], p["lng"], p["name"], p["khoroo_id"]] for p in points]})

    # MVP (Task #011): апп-ын сервер талын ойр POI хайлт ба хорооны тодорхойлолт эх файлуудыг
    # БАЙТ ТҮВШИНД хуулж ашиглана (audit хийсэн SHA-256-тай таарах ёстой → tests/data.test.ts).
    import shutil
    shutil.copyfile(OUT / "poi_points.json", DATA / "poi_points.json")
    shutil.copyfile(OUT / "khoroo_boundaries.geojson", DATA / "khoroo_boundaries.json")

    full = sum(1 for k in out if not k["data_quality"]["missing"])
    print(f"✓ data/khoroo.json: {len(out)} хороо (бүх төрлийн өгөгдөлтэй {full}), data/poi.json: {len(points)} цэг")
    print("  Дутуу өгөгдөл:", {f: sum(f in k["data_quality"]["missing"] for k in out) for f in ("poi", "population", "rent")})
    print("  Хэмжээ:", {p.name: f"{p.stat().st_size / 1024:.0f} KB" for p in (DATA / "khoroo.json", DATA / "poi.json")})


if __name__ == "__main__":
    main()
