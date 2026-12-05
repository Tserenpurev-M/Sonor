"""1. Хорооны хил → pipeline/out/khoroo_boundaries.geojson

Эх сурвалж:
  * OSM-д УБ-ын хорооны хил (admin_level 7–10) БАЙХГҮЙ (2026-12-05 шалгасан: 0 relation).
    OSM-д зөвхөн дүүргийн хил (admin_level=6) бий.
  * Тиймээс үндсэн эх сурвалж = github.com/Tuvshin-Level/khoroo-map (0BSD, 204 хороо,
    АЛБАН БУС, олон нийтийн бэлтгэсэн). Тогтвортой байлгахын тулд commit-оор нь бэхэлсэн.
  * Татаж чадахгүй / 150-аас цөөн хороо ирвэл OSM-ийн дүүргийн хил рүү fallback хийж,
    анхааруулга хэвлэнэ (дүүрэг бүрийг нэг "хороо" гэж үзнэ).

Ажиллуулах: .venv/bin/python pipeline/boundaries.py
"""
from __future__ import annotations

import re
import sys

import geopandas as gpd
from shapely.geometry import LineString, shape
from shapely.ops import polygonize, unary_union
from shapely.validation import make_valid

from common import OUT, UTM, overpass, session, write_json

KHOROO_MAP_SHA = "821ba8379d404790900bb07bf61771f4ae7abfb7"
KHOROO_MAP_URL = f"https://raw.githubusercontent.com/Tuvshin-Level/khoroo-map/{KHOROO_MAP_SHA}/khoroos.json"

# Дүүргийн богино код (id-д ашиглана)
DISTRICT_CODE = {
    "Багануур": "BN", "Багахангай": "BH", "Баянгол": "BGD", "Баянзүрх": "BZD",
    "Налайх": "NAL", "Сонгинохайрхан": "SKHD", "Сүхбаатар": "SBD", "Хан-Уул": "KHUD",
    "Чингэлтэй": "CHD",
}
UB_BBOX = (47.20, 106.40, 48.30, 108.60)  # S, W, N, E — алслагдсан дүүргүүдийг багтаана


def _polygonal(geom):
    g = make_valid(geom)
    if g.geom_type == "GeometryCollection":
        g = unary_union([p for p in g.geoms if p.geom_type in ("Polygon", "MultiPolygon")])
    return g


def from_khoroo_map() -> gpd.GeoDataFrame:
    r = session().get(KHOROO_MAP_URL, timeout=60)
    r.raise_for_status()
    rows = []
    for k in r.json():
        district = k["district"].strip()
        num = int(k["khoroo_number"])
        rows.append({
            "id": f"{DISTRICT_CODE.get(district, district[:3].upper())}-{num:02d}",
            "district": district,
            "khoroo": k["khoroo"].strip(),
            "khoroo_number": num,
            "geometry": _polygonal(shape(k["geometry"])),
        })
    gdf = gpd.GeoDataFrame(rows, crs="EPSG:4326")
    gdf["boundary_source"] = "khoroo-map (албан бус)"
    return gdf


_MONG_SCRIPT = re.compile(r"[᠀-᢯᠎]+")


def from_osm_districts() -> gpd.GeoDataFrame:
    s, w, n, e = UB_BBOX
    data = overpass(f"[out:json][timeout:180];rel[boundary=administrative][admin_level=6]({s},{w},{n},{e});out geom;")
    rows = []
    for rel in data["elements"]:
        lines = [LineString([(p["lon"], p["lat"]) for p in m["geometry"]])
                 for m in rel.get("members", []) if m.get("type") == "way" and m.get("role") in ("outer", "") and m.get("geometry")]
        poly = unary_union(list(polygonize(unary_union(lines))))
        if poly.is_empty:
            continue
        tags = rel["tags"]
        name = tags.get("name:mn") or _MONG_SCRIPT.sub("", tags.get("name", "")).strip()
        name = name.replace(" дүүрэг", "").strip()
        if name not in DISTRICT_CODE:  # bbox-д орсон Төв аймгийн сумдыг хасна
            continue
        rows.append({"id": f"{DISTRICT_CODE.get(name, name[:3].upper())}-00", "district": name,
                     "khoroo": "(дүүрэг бүхэлдээ)", "khoroo_number": 0, "geometry": _polygonal(poly)})
    gdf = gpd.GeoDataFrame(rows, crs="EPSG:4326")
    gdf["boundary_source"] = "OSM дүүрэг (fallback)"
    return gdf


def main() -> None:
    try:
        gdf = from_khoroo_map()
        if len(gdf) < 150:
            raise ValueError(f"зөвхөн {len(gdf)} хороо ирлээ")
    except Exception as e:  # noqa: BLE001
        print(f"⚠️  АНХААР: хорооны хил татаж чадсангүй ({e}). ДҮҮРГИЙН түвшин рүү fallback хийлээ.", file=sys.stderr)
        gdf = from_osm_districts()

    dup = gdf["id"].duplicated()
    if dup.any():
        raise SystemExit(f"Давхардсан id: {gdf.loc[dup, 'id'].tolist()}")

    gdf["area_km2"] = (gdf.to_crs(UTM).area / 1e6).round(3)
    c = gdf.to_crs(UTM).centroid.to_crs("EPSG:4326")
    gdf["lat"], gdf["lng"] = c.y.round(6), c.x.round(6)
    gdf = gdf.sort_values(["district", "khoroo_number"]).reset_index(drop=True)

    path = OUT / "khoroo_boundaries.geojson"
    write_json(path, gdf.__geo_interface__)
    print(f"✓ {len(gdf)} нэгж → {path.relative_to(OUT.parent.parent)}  (эх сурвалж: {gdf['boundary_source'].iat[0]})")
    print(gdf.groupby("district").size().to_string())
    print(f"Талбай: мин {gdf.area_km2.min()} км², медиан {gdf.area_km2.median()} км², макс {gdf.area_km2.max()} км²")


if __name__ == "__main__":
    main()
