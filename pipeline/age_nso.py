"""Хүн амын НАСНЫ бүлэг хороо бүрээр — ҮСХ нээлттэй API (1212.mn, PxWeb v1).

  DT_NSO_0300_067V2 — Монгол улсад оршин суугаа хүн амын тоо, насны бүлэг, баг, хороо, жилээр
  https://data.1212.mn/pxweb/mn/NSO/NSO__Population%2C%20household__1_Population%2C%20household/DT_NSO_0300_067V2.px/

Хамгийн сүүлийн оны 15 насны бүлэг (0-4 … 70+) + «Бүгд». Хорооны ID-тэй (дүүрэг, хорооны нэр)-ээр
холбоно. «Бүгд» нь 004V5-ын (data/khoroo.json) хүн амтай таарч байгааг шалгаж meta-д бичнэ.

Гаралт: data/khoroo_age.json
Ажиллуулах: cd pipeline && ../.venv/bin/python age_nso.py
"""
from __future__ import annotations

import json
from datetime import date
from pathlib import Path
from urllib.parse import quote

from common import polite_sleep, session

ROOT = Path(__file__).resolve().parent.parent
API = "https://data.1212.mn/api/v1/mn/NSO/"
TABLE = "Population, household/1_Population, household/DT_NSO_0300_067V2.px"
UB = "511"


def main() -> None:
    s = session()
    url = API + quote(TABLE)
    meta = s.get(url, timeout=60).json()
    var = {v["code"]: v for v in meta["variables"]}
    age, region, year = var["Насны бүлэг"], var["Бүс"], var["Он"]
    names = dict(zip(region["values"], region["valueTexts"]))
    districts = {c: t.strip() for c, t in names.items() if c.startswith(UB) and len(c) == len(UB) + 2}
    khoroos = {c: t.strip() for c, t in names.items() if c.startswith(UB) and len(c) == len(UB) + 4}
    years = dict(zip(year["values"], year["valueTexts"]))
    y = max(years, key=lambda c: int(years[c]))
    groups = [t.strip() for t in age["valueTexts"]]

    polite_sleep()
    res = s.post(url, json={
        "query": [
            {"code": age["code"], "selection": {"filter": "item", "values": age["values"]}},
            {"code": region["code"], "selection": {"filter": "item", "values": sorted(khoroos)}},
            {"code": year["code"], "selection": {"filter": "item", "values": [y]}},
        ],
        "response": {"format": "json"},
    }, timeout=120)
    res.raise_for_status()
    data = res.json()
    ci = [c["code"] for c in data["columns"]]
    ia, ir = ci.index(age["code"]), ci.index(region["code"])
    label = dict(zip(age["values"], groups))
    raw: dict[str, dict[str, int | None]] = {}
    for row in data["data"]:
        v = row["values"][0]
        raw.setdefault(row["key"][ir], {})[label[row["key"][ia]]] = int(float(v)) if v not in ("", "..", "-") else None

    ours = json.loads((ROOT / "data/khoroo.json").read_text(encoding="utf-8"))["khoroos"]
    by_name = {(r["district"], r["khoroo"]): r for r in ours}
    out, unmatched, total_mismatch = {}, [], []
    bands = [g for g in groups if g != "Бүгд"]
    for code, ktext in khoroos.items():
        d = districts[code[: len(UB) + 2]]
        r = by_name.get((d, ktext))
        if not r:
            unmatched.append(f"{d} / {ktext}")
            continue
        vals = raw.get(code, {})
        counts = [vals.get(g) for g in bands]
        out[r["id"]] = {"total": vals.get("Бүгд"), "groups": counts}
        if r.get("population") is not None and vals.get("Бүгд") != int(r["population"]):
            total_mismatch.append({"id": r["id"], "age_total": vals.get("Бүгд"), "population_004V5": r["population"]})
        if None not in counts and vals.get("Бүгд") is not None and sum(counts) != vals["Бүгд"]:
            total_mismatch.append({"id": r["id"], "sum_groups": sum(counts), "Бүгд": vals["Бүгд"]})

    (ROOT / "data/khoroo_age.json").write_text(json.dumps({
        "meta": {
            "source": "Үндэсний статистикийн хороо (1212.mn) нээлттэй API",
            "table": "DT_NSO_0300_067V2",
            "url": url,
            "year": int(years[y]),
            "retrieved": date.today().isoformat(),
            "license": "CC BY 4.0",
            "bands": bands,
            "matched": len(out),
            "unmatched": unmatched,
            "total_mismatch": total_mismatch,
        },
        "khoroos": out,
    }, ensure_ascii=False), encoding="utf-8")
    print(f"✓ {len(out)} хороо, {years[y]} он, {len(bands)} насны бүлэг; таараагүй {len(unmatched)}; зөрүү {len(total_mismatch)}")
    if unmatched:
        print("  таараагүй:", unmatched[:8])
    if total_mismatch:
        print("  зөрүү:", total_mismatch[:5])


if __name__ == "__main__":
    main()
