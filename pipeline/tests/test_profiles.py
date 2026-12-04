from pathlib import Path

import pytest

from lai.profiles import load_profiles

DATA = Path(__file__).resolve().parents[2] / "data"


def test_profiles_load_real_csvs():
    p = load_profiles(DATA)
    assert set(p["profiles"]) == {"coffee", "grocery", "pharmacy", "beauty", "restaurant"}
    assert p["profiles"]["coffee"]["weights"]["comp_cafe"] == -0.25
    assert p["profiles"]["coffee"]["label_mn"] == "Кофе шоп"
    assert p["profiles"]["restaurant"]["default_area_m2"] == 120
    assert p["segments"]["families"]["deltas"]["school_count"] == 0.15
    assert p["segments"]["general"]["deltas"] == {}


def _write(d: Path, profiles_rows: str):
    (d / "profile_meta.csv").write_text("business_type,label_mn,default_area_m2\ncoffee,Кофе шоп,60\n")
    (d / "profiles.csv").write_text("business_type,feature,weight\n" + profiles_rows)
    (d / "segments.csv").write_text("segment,label_mn,feature,delta\ngeneral,Ерөнхий,,\n")


def test_profiles_reject_unknown_feature(tmp_path):
    _write(tmp_path, "coffee,foo,0.2\n")
    with pytest.raises(ValueError):
        load_profiles(tmp_path)


def test_profiles_reject_weight_out_of_range(tmp_path):
    _write(tmp_path, "coffee,office_count,1.5\n")
    with pytest.raises(ValueError):
        load_profiles(tmp_path)
