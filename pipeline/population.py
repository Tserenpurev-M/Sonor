"""4. Хүн ам, өрхийн тоо (1212.mn-ээс ГАРААР татсан CSV) → хороо бүрээр.

1212.mn → Хүн ам → Улаанбаатар хотын хүн ам, өрх хороогоор → CSV татаж
  pipeline/raw/population.csv гэж хадгална.
Баганын нэрийг уян хатан таньдаг: дүүрэг ("Дүүрэг"/"district"), хороо ("Хороо"/"khoroo",
"1-р хороо" эсвэл зөвхөн тоо), хүн ам ("Хүн ам"/"population"), өрх ("Өрх"/"households").
Загвар: pipeline/raw/population_TEMPLATE.csv

Мөн газар дээр тоолсон хүний урсгал (байвал): pipeline/raw/field_counts.csv
  багана: district, khoroo, foot_traffic (өдрийн дундаж хүн)

Гаралт: pipeline/out/population.json {khoroo_id: {population, households}}
        pipeline/out/field_counts.json {khoroo_id: foot_traffic}
"""
from __future__ import annotations

import json
import re
import sys

import pandas as pd

from common import OUT, RAW, write_json
from rent_scraper import DISTRICT_ALIASES

COLS = {
    "district": ["дүүрэг", "district", "duureg"],
    "khoroo": ["хороо", "khoroo", "horoo"],
    "khoroo_id": ["khoroo_id"],
    "population": ["хүн ам", "хүн амын тоо", "population", "нийт хүн ам"],
    "households": ["өрх", "өрхийн тоо", "households"],
    "foot_traffic": ["foot_traffic", "хүний урсгал"],
}


def _find(df: pd.DataFrame, key: str) -> str | None:
    norm = {c: str(c).strip().lower() for c in df.columns}
    for want in COLS[key]:
        for c, n in norm.items():
            if n == want:
                return c
    for want in COLS[key]:
        for c, n in norm.items():
            if want in n:
                return c
    return None


def _district(v) -> str | None:
    s = str(v).strip().lower().replace(" дүүрэг", "").strip()
    for d, aliases in DISTRICT_ALIASES.items():
        if s in aliases or any(s.startswith(a) for a in aliases if len(a) > 4):
            return d
    return None


def _num(v) -> float | None:
    if pd.isna(v):
        return None
    s = re.sub(r"[^\d.]", "", str(v).replace(",", ""))
    return float(s) if s else None


def load_ids() -> dict[tuple[str, int], str]:
    gj = json.loads((OUT / "khoroo_boundaries.geojson").read_text(encoding="utf-8"))
    return {(f["properties"]["district"], f["properties"]["khoroo_number"]): f["properties"]["id"] for f in gj["features"]}


def read_khoroo_csv(path, value_keys: list[str]) -> tuple[dict[str, dict], list[str]]:
    """CSV → {khoroo_id: {key: value}}. Таарахгүй мөрүүдийг буцаана."""
    ids = load_ids()
    valid = set(ids.values())
    df = pd.read_csv(path, encoding="utf-8-sig")
    c_id, c_d, c_k = _find(df, "khoroo_id"), _find(df, "district"), _find(df, "khoroo")
    cols = {k: _find(df, k) for k in value_keys}
    missing = [k for k, c in cols.items() if c is None]
    if missing or not (c_id or (c_d and c_k)):
        raise SystemExit(f"{path.name}: багана олдсонгүй {missing or 'district/khoroo'}. Байгаа: {list(df.columns)}")
    out, bad = {}, []
    for _, r in df.iterrows():
        kid = str(r[c_id]).strip() if c_id else None
        if not kid or kid not in valid:
            d = _district(r[c_d]) if c_d else None
            m = re.search(r"\d+", str(r[c_k])) if c_k else None
            kid = ids.get((d, int(m.group()))) if d and m else None
        if not kid:
            bad.append(" / ".join(str(r[c]) for c in (c_d, c_k) if c))
            continue
        out[kid] = {k: _num(r[c]) for k, c in cols.items()}
    return out, bad


def main() -> None:
    pop_path = RAW / "population.csv"
    if pop_path.exists():
        pop, bad = read_khoroo_csv(pop_path, ["population", "households"])
        print(f"✓ хүн ам: {len(pop)} хороо" + (f"; таараагүй {len(bad)}: {bad[:5]}" if bad else ""))
    else:
        pop = {}
        print(f"⚠️  {pop_path.relative_to(RAW.parent.parent)} алга — хүн амын өгөгдөл ДУТУУ гэж тэмдэглэгдэнэ.",
              file=sys.stderr)
    write_json(OUT / "population.json", pop)

    fc_path = RAW / "field_counts.csv"
    fc = {}
    if fc_path.exists():
        rows, bad = read_khoroo_csv(fc_path, ["foot_traffic"])
        fc = {k: v["foot_traffic"] for k, v in rows.items() if v["foot_traffic"] is not None}
        print(f"✓ газар дээрх тооллого: {len(fc)} хороо" + (f"; таараагүй {bad[:5]}" if bad else ""))
    write_json(OUT / "field_counts.json", fc)


if __name__ == "__main__":
    main()
