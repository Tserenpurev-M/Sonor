"""4a. Хүн ам, өрхийн тоо — Үндэсний статистикийн хорооны НЭЭЛТТЭЙ API (1212.mn, PxWeb v1).

  https://data.1212.mn/api/v1/mn/NSO/...
  DT_NSO_0300_004V5 — Оршин суугаа хүн амын тоо, байршил, баг, хороо, жилээр
  DT_NSO_0300_006V5 — Өрхийн тоо, байршил, баг, хороо, жилээр

Улаанбаатар (код 511) → 9 дүүрэг (5 оронтой код) → 204 хороо (7 оронтой код).
Хамгийн сүүлийн оны "Бүгд" (хот+хөдөө) утгыг авна.

Гаралт: pipeline/raw/population.csv (district, khoroo, population, households) — population.py уншина
        pipeline/raw/population_source.json — эх сурвалж, он, татсан огноо (UI-д харуулна)

Ажиллуулах: cd pipeline && ../.venv/bin/python population_nso.py
"""
from __future__ import annotations

import csv
import json
from datetime import date
from urllib.parse import quote

from common import RAW, polite_sleep, session, write_json

API = "https://data.1212.mn/api/v1/mn/NSO/"
FOLDER = "Population, household/1_Population, household/"
TABLES = {"population": "DT_NSO_0300_004V5.px", "households": "DT_NSO_0300_006V5.px"}
UB = "511"


def _var(meta: dict, *names: str) -> dict:
    for v in meta["variables"]:
        if v["code"] in names or v["text"] in names:
            return v
    raise SystemExit(f"Хувьсагч олдсонгүй {names}: {[v['code'] for v in meta['variables']]}")


def fetch(s, table: str) -> tuple[dict[str, float], dict[str, str], dict[str, str], str]:
    """→ ({khoroo_code: value}, {code: khoroo_text}, {district_code: name}, year)"""
    url = API + quote(FOLDER + table)
    meta = s.get(url, timeout=60).json()
    region, loc, year = _var(meta, "Бүс"), _var(meta, "Байршил"), _var(meta, "Он")
    names = dict(zip(region["values"], region["valueTexts"]))
    districts = {c: t for c, t in names.items() if c.startswith(UB) and len(c) == len(UB) + 2}
    khoroos = {c: t for c, t in names.items() if c.startswith(UB) and len(c) == len(UB) + 4}
    years = dict(zip(year["values"], year["valueTexts"]))
    y_code = max(years, key=lambda c: int(years[c]))
    all_code = loc["values"][loc["valueTexts"].index("Бүгд")]

    polite_sleep()
    body = {
        "query": [
            {"code": region["code"], "selection": {"filter": "item", "values": sorted(khoroos)}},
            {"code": loc["code"], "selection": {"filter": "item", "values": [all_code]}},
            {"code": year["code"], "selection": {"filter": "item", "values": [y_code]}},
        ],
        "response": {"format": "json"},
    }
    res = s.post(url, json=body, timeout=120)
    res.raise_for_status()
    data = res.json()
    i = [c["code"] for c in data["columns"]].index(region["code"])
    values = {}
    for row in data["data"]:
        v = row["values"][0]
        values[row["key"][i]] = int(float(v)) if v not in ("", "..", "-") else None
    return values, khoroos, districts, years[y_code]


def main() -> None:
    s = session()
    pop, khoroos, districts, year = fetch(s, TABLES["population"])
    polite_sleep()
    hh, _, _, hh_year = fetch(s, TABLES["households"])

    rows = []
    for code, text in sorted(khoroos.items()):
        rows.append({"district": districts[code[: len(UB) + 2]], "khoroo": text,
                     "population": pop.get(code), "households": hh.get(code)})
    path = RAW / "population.csv"
    with path.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=["district", "khoroo", "population", "households"])
        w.writeheader()
        w.writerows(rows)
    write_json(RAW / "population_source.json", {
        "source": "Үндэсний статистикийн хороо (1212.mn) нээлттэй API",
        "tables": [FOLDER + t for t in TABLES.values()],
        "year": int(year), "households_year": int(hh_year),
        "retrieved": date.today().isoformat(),
    })
    total = sum(r["population"] or 0 for r in rows)
    print(f"✓ {len(rows)} хороо, {year} он, нийт {total:,.0f} хүн → {path.relative_to(RAW.parent.parent)}")


if __name__ == "__main__":
    main()
