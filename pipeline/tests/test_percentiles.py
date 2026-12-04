from lai.percentiles import percentiles


def cells(feature, values):
    return {k: {feature: v, "building_count": 1} for k, v in values.items()}


def test_percentile_basic():
    p = percentiles(cells("office_count", {"a": 1, "b": 2, "c": 3}), ["office_count"])
    assert {k: v["office_count"] for k, v in p.items()} == {"a": 0.0, "b": 0.5, "c": 1.0}


def test_percentile_ties():
    p = percentiles(cells("office_count", {"a": 1, "b": 1, "c": 3}), ["office_count"])
    assert p["a"]["office_count"] == p["b"]["office_count"] == 0.25
    assert p["c"]["office_count"] == 1.0


def test_road_inverted():
    p = percentiles(cells("main_road_dist_m", {"a": 100, "b": 2000}), ["main_road_dist_m"])
    assert p["a"]["main_road_dist_m"] == 1.0 and p["b"]["main_road_dist_m"] == 0.0


def test_none_stays_none_and_single_value():
    p = percentiles(cells("rent_median_m2", {"a": None, "b": 5000}), ["rent_median_m2"])
    assert p["a"]["rent_median_m2"] is None and p["b"]["rent_median_m2"] == 1.0


def test_empty_cells_excluded():
    c = cells("office_count", {"a": 1, "b": 2})
    c["z"] = {"office_count": 99, "building_count": 0}
    p = percentiles(c, ["office_count"])
    assert "z" not in p and p["b"]["office_count"] == 1.0
