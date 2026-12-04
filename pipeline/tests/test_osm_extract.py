import json
from pathlib import Path

from lai.osm_extract import building_height, classify_building, classify_poi, extract

FIX = Path(__file__).parent / "fixtures" / "mini.osm"


def test_height_rule():
    assert building_height({"height": "105"}) == (105.0, True)
    assert building_height({"building:levels": "9"}) == (31.45, True)
    assert building_height({}) == (10.0, False)
    assert building_height({"height": "abc", "building:levels": "2"}) == (8.0, True)


def test_classify_poi():
    assert classify_poi({"amenity": "cafe"}) == "cafe"
    assert classify_poi({"shop": "hairdresser"}) == "beauty"
    assert classify_poi({"highway": "bus_stop"}) == "bus_stop"
    assert classify_poi({"shop": "shoes"}) is None


def test_classify_building():
    assert classify_building({"building": "apartments"}) == "residential"
    assert classify_building({"building": "yes", "office": "government"}) == "office"
    assert classify_building({"building": "university"}) == "education"
    assert classify_building({"building": "yes"}) == "other"


def test_extract_counts_on_fixture(tmp_path):
    counts = extract(FIX, tmp_path)
    assert counts["buildings"] == 4
    assert counts["pois"] == 6
    assert counts["roads"] == 2
    areas = [json.loads(l) for l in (tmp_path / "areas.jsonl").read_text().splitlines()]
    assert [a["name"] for a in areas] == ["Сүхбаатар дүүрэг"]
    b = [json.loads(l) for l in (tmp_path / "buildings.jsonl").read_text().splitlines()]
    apt = next(x for x in b if x["id"] == 1001)
    assert apt["kind"] == "residential" and apt["has_levels"] and len(apt["footprint"]) >= 4
