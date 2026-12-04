"""H3 res-9 cells and per-cell features within RADIUS_M of the cell centre."""
from __future__ import annotations

import math
from collections import defaultdict

import h3
from shapely import STRtree
from shapely.geometry import LineString, Point

from lai import config

R_EARTH = 6371008.8
_K_RING = 3  # res-9 neighbours: 3 rings cover > 500 m from the centre


def cell_of(lat: float, lon: float) -> str:
    return h3.latlng_to_cell(lat, lon, config.H3_RES)


def haversine_m(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * R_EARTH * math.asin(math.sqrt(a))


def footprint_area_m2(footprint) -> float:
    """Shoelace area in a local equirectangular projection around the footprint."""
    pts = footprint[:-1] if len(footprint) > 1 and footprint[0] == footprint[-1] else footprint
    lat0 = sum(p[0] for p in pts) / len(pts)
    kx = 111320.0 * math.cos(math.radians(lat0))
    ky = 110574.0
    xy = [(p[1] * kx, p[0] * ky) for p in pts]
    s = 0.0
    for (x1, y1), (x2, y2) in zip(xy, xy[1:] + xy[:1]):
        s += x1 * y2 - x2 * y1
    return abs(s) / 2


class _Proj:
    """Fixed local projection (metres) for road distances."""

    def __init__(self, lat0: float, lon0: float):
        self.lat0, self.lon0 = lat0, lon0
        self.kx = 111320.0 * math.cos(math.radians(lat0))

    def __call__(self, lat: float, lon: float) -> tuple[float, float]:
        return (lon - self.lon0) * self.kx, (lat - self.lat0) * 110574.0


def _index(items):
    idx = defaultdict(list)
    for it in items:
        idx[cell_of(it["lat"], it["lon"])].append(it)
    return idx


def _near(idx, cell: str, clat: float, clon: float):
    for c in h3.grid_disk(cell, _K_RING):
        for it in idx.get(c, ()):
            if haversine_m(clat, clon, it["lat"], it["lon"]) <= config.RADIUS_M:
                yield it


def compute_features(buildings, pois, roads) -> dict[str, dict]:
    b_idx, p_idx = _index(buildings), _index(pois)
    s, w, n, e = config.BBOX
    proj = _Proj((s + n) / 2, (w + e) / 2)
    lines = [LineString([proj(p[0], p[1]) for p in r["coords"]]) for r in roads if len(r["coords"]) >= 2]
    tree = STRtree(lines) if lines else None
    areas = {id(b): footprint_area_m2(b["footprint"]) for b in buildings if b["kind"] == "residential"}

    out: dict[str, dict] = {}
    for cell in b_idx:
        clat, clon = h3.cell_to_latlng(cell)
        f = {"lat": clat, "lon": clon, **{k: 0 for k in config.FEATURES}}
        near_b = list(_near(b_idx, cell, clat, clon))
        f["building_count"] = len(near_b)
        f["completeness"] = sum(1 for b in near_b if b["has_levels"]) / len(near_b) if near_b else 0.0
        f["res_floor_m2"] = sum(areas[id(b)] * b["height_m"] / config.LEVEL_M for b in near_b if id(b) in areas)
        for p in _near(p_idx, cell, clat, clon):
            feat = config.POI_FEATURE.get(p["kind"])
            if feat:
                f[feat] += 1
        dist = config.ROAD_CAP_M
        if tree is not None:
            pt = Point(proj(clat, clon))
            hit = tree.query_nearest(pt, max_distance=config.ROAD_CAP_M, return_distance=True)
            if len(hit[1]):
                dist = min(float(hit[1].min()), config.ROAD_CAP_M)
        f["main_road_dist_m"] = dist
        f["rent_median_m2"] = None
        f["listing_count"] = 0
        out[cell] = f
    return out
