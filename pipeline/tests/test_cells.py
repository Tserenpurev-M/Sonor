import math

import h3

from lai import config
from lai.cells import cell_of, compute_features, footprint_area_m2

LAT0, LON0 = 47.9188, 106.9176
M_LAT = 110574.0
M_LON = 111320.0 * math.cos(math.radians(LAT0))


def at(dn: float, de: float = 0.0) -> tuple[float, float]:
    """Point dn metres north and de metres east of the reference."""
    return LAT0 + dn / M_LAT, LON0 + de / M_LON


def square(cn: float, ce: float, side: float) -> list[list[float]]:
    h = side / 2
    pts = [at(cn - h, ce - h), at(cn - h, ce + h), at(cn + h, ce + h), at(cn + h, ce - h)]
    return [list(p) for p in pts + [pts[0]]]


def bldg(i, cn, ce, side=20.0, kind="other", height=10.0, has_levels=False):
    lat, lon = at(cn, ce)
    return {"id": i, "lat": lat, "lon": lon, "footprint": square(cn, ce, side), "kind": kind,
            "height_m": height, "has_levels": has_levels}


def centre_cell_feats(buildings, pois=(), roads=()):
    feats = compute_features(list(buildings), list(pois), list(roads))
    return feats[cell_of(LAT0, LON0)]


def test_cell_of_res9():
    assert h3.get_resolution(cell_of(47.9188, 106.9176)) == 9


def test_features_list_exact():
    assert config.FEATURES == [
        "res_floor_m2", "office_count", "university_count", "school_count", "hospital_count", "mall_count",
        "bus_stop_count", "main_road_dist_m",
        "comp_cafe", "comp_grocery", "comp_pharmacy", "comp_beauty", "comp_restaurant",
        "building_count", "completeness", "rent_median_m2", "listing_count",
    ]


def test_footprint_area():
    assert abs(footprint_area_m2(square(0, 0, 20)) - 400) < 4


def test_counts_within_500m():
    # cell centre is not exactly the reference point; measure from the centre
    clat, clon = h3.cell_to_latlng(cell_of(LAT0, LON0))
    dn0 = (clat - LAT0) * M_LAT
    de0 = (clon - LON0) * M_LON
    pois = [{"id": k, "lat": at(dn0 + d, de0)[0], "lon": at(dn0 + d, de0)[1], "kind": "cafe"}
            for k, d in enumerate([100, 300, 450, 650])]
    f = centre_cell_feats([bldg(1, dn0, de0)], pois)
    assert f["comp_cafe"] == 3


def test_res_floor():
    clat, clon = h3.cell_to_latlng(cell_of(LAT0, LON0))
    dn0, de0 = (clat - LAT0) * M_LAT, (clon - LON0) * M_LON
    f = centre_cell_feats([bldg(1, dn0 + 50, de0, side=20, kind="residential", height=31.45, has_levels=True),
                           bldg(2, dn0, de0)])
    expected = 400 * 31.45 / 3.35
    assert abs(f["res_floor_m2"] - expected) / expected < 0.01


def test_completeness():
    f = centre_cell_feats([bldg(1, 0, 0, has_levels=True), bldg(2, 30, 30, has_levels=False)])
    assert f["completeness"] == 0.5
    assert f["building_count"] == 2


def test_main_road_cap():
    f = centre_cell_feats([bldg(1, 0, 0)])
    assert f["main_road_dist_m"] == 3000


def test_main_road_distance():
    clat, clon = h3.cell_to_latlng(cell_of(LAT0, LON0))
    dn0 = (clat - LAT0) * M_LAT
    road = {"id": 9, "class": "primary", "coords": [list(at(dn0 + 200, -500)), list(at(dn0 + 200, 500))]}
    f = centre_cell_feats([bldg(1, 0, 0)], roads=[road])
    assert abs(f["main_road_dist_m"] - 200) < 3


def test_rent_placeholders_and_centre():
    f = centre_cell_feats([bldg(1, 0, 0)])
    assert f["rent_median_m2"] is None and f["listing_count"] == 0
    assert (f["lat"], f["lon"]) == h3.cell_to_latlng(cell_of(LAT0, LON0))
