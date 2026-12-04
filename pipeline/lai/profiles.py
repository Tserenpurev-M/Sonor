"""Business profiles and customer segments from the marketers' CSVs."""
from __future__ import annotations

import csv
from pathlib import Path

from lai import config


def _rows(path: Path):
    with open(path, encoding="utf-8") as f:
        yield from csv.DictReader(line for line in f if not line.lstrip().startswith("#"))


def _check(feature: str, value: float, where: str) -> None:
    if feature not in config.FEATURES:
        raise ValueError(f"{where}: unknown feature {feature!r}")
    if not -1.0 <= value <= 1.0:
        raise ValueError(f"{where}: {feature} = {value} is outside [-1, 1]")


def load_profiles(data_dir: Path) -> dict:
    data_dir = Path(data_dir)
    profiles: dict[str, dict] = {}
    for r in _rows(data_dir / "profile_meta.csv"):
        profiles[r["business_type"]] = {"label_mn": r["label_mn"], "default_area_m2": int(r["default_area_m2"]), "weights": {}}
    for r in _rows(data_dir / "profiles.csv"):
        t = r["business_type"]
        if t not in profiles:
            raise ValueError(f"profiles.csv: unknown business_type {t!r}")
        w = float(r["weight"])
        _check(r["feature"], w, f"profiles.csv/{t}")
        profiles[t]["weights"][r["feature"]] = w
    segments: dict[str, dict] = {}
    for r in _rows(data_dir / "segments.csv"):
        s = segments.setdefault(r["segment"], {"label_mn": r["label_mn"], "deltas": {}})
        if r.get("feature"):
            d = float(r["delta"])
            _check(r["feature"], d, f"segments.csv/{r['segment']}")
            s["deltas"][r["feature"]] = d
    return {"profiles": profiles, "segments": segments}
