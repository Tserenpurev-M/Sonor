"""WorldPop 2025 (100 м) → сонгосон цэгийн РАДИУС доторх хүн амын тооцоо.

Эх сурвалж: WorldPop R2025A v1, constrained, 2025, Монгол, 3 arc-second (~100 м)
  https://hub.worldpop.org/geodata/summary?id=74415   DOI 10.5258/SOTON/WP00839   CC BY 4.0
  Файл: https://data.worldpop.org/GIS/Population/Global_2015_2030/R2025A/2025/MNG/v1/100m/constrained/mng_pop_2025_CN_100m_R2025A_v1.tif
  → pipeline/raw/worldpop/ (git-д оруулахгүй, ~10 MB)

Энэ нь хиймэл дагуулын зураг, барилгын байршлаас Random Forest загвараар хүн амыг 100 м нүдэнд
хуваарилсан ТООЦОО (Загварчилсан). Тооллого биш. Alpha хувилбар — шинэчлэгдэж болно.

Алхам: gdal_translate-аар УБ-ын хүрээг тайрна → хүн амтай нүднүүдийг мөр бүрээр шахаж хадгална →
хороо бүрийн WorldPop нийлбэрийг ҮСХ 2025-тай харьцуулж meta.validation-д бичнэ.

Гаралт: data/worldpop_ub.json
Ажиллуулах: cd pipeline && ../.venv/bin/python worldpop.py   (gdal_translate хэрэгтэй: brew install gdal)
"""
from __future__ import annotations

import base64
import json
import re
import subprocess
import tempfile
from pathlib import Path

import numpy as np
import shapely
from shapely.geometry import shape

ROOT = Path(__file__).resolve().parent.parent
TIF = ROOT / "pipeline/raw/worldpop/mng_pop_2025_CN_100m_R2025A_v1.tif"
OUT = ROOT / "data/worldpop_ub.json"
# УБ-ын 204 хорооны хилийн хүрээ (106.36–108.50, 47.30–48.27) + бага зэрэг зай
BBOX = (106.35, 48.29, 108.51, 47.29)  # ulx uly lrx lry


def crop() -> tuple[np.ndarray, float, float, float]:
    with tempfile.TemporaryDirectory() as d:
        b = Path(d) / "ub.bin"
        subprocess.run(["gdal_translate", "-q", "-projwin", *map(str, BBOX), "-of", "ENVI", str(TIF), str(b)], check=True)
        h = (Path(d) / "ub.hdr").read_text()
        W = int(re.search(r"samples\s*=\s*(\d+)", h).group(1))
        H = int(re.search(r"lines\s*=\s*(\d+)", h).group(1))
        mi = re.search(r"map info = \{[^,]+, 1, 1, ([\d.]+), ([\d.]+), ([\d.]+)", h)
        x0, y0, px = (float(mi.group(i)) for i in (1, 2, 3))
        a = np.fromfile(b, dtype=np.float32).reshape(H, W)
    a[~np.isfinite(a) | (a < 0)] = 0
    return a, x0, y0, px


def validate(a: np.ndarray, x0: float, y0: float, px: float) -> dict:
    """Хороо бүрийн нүдний төвүүдийн нийлбэрийг ҮСХ 2025-тай харьцуулна."""
    k = json.loads((ROOT / "data/khoroo.json").read_text(encoding="utf-8"))["khoroos"]
    rr, cc = np.nonzero(a)
    pts = shapely.points(x0 + (cc + 0.5) * px, y0 - (rr + 0.5) * px)
    tree = shapely.STRtree(pts)
    vals = a[rr, cc]
    rows = []
    for r in k:
        if not r.get("population"):
            continue
        idx = tree.query(shape(r["geometry"]), predicate="contains")
        rows.append((r["id"], float(r["population"]), float(vals[idx].sum())))
    nso = np.array([x[1] for x in rows]); wp = np.array([x[2] for x in rows])
    ratio = wp / nso
    rank = lambda v: v.argsort().argsort()
    by_d: dict[str, list] = {}
    for r in k:
        by_d.setdefault(r["district"], []).append(r)
    districts = []
    for d, rs in by_d.items():
        idx = tree.query(shapely.union_all([shape(r["geometry"]) for r in rs]), predicate="contains")
        n = sum(r["population"] or 0 for r in rs)
        districts.append({"district": d, "nso": round(n), "worldpop": round(float(vals[idx].sum())),
                          "ratio": round(float(vals[idx].sum()) / n, 3)})
    return {
        "note": "Дүүргийн түвшинд ойролцоо таардаг; хорооны түвшинд зөрүү их — албан бус хорооны хил болон загварын алдаа хоёул нөлөөлнө.",
        "districts": districts,
        "khoroos": len(rows),
        "ub_total_worldpop": round(float(wp.sum())),
        "ub_total_nso": round(float(nso.sum())),
        "spearman_khoroo": round(float(np.corrcoef(rank(nso), rank(wp))[0, 1]), 3),
        "ratio_median": round(float(np.median(ratio)), 3),
        "ratio_p10_p90": [round(float(np.percentile(ratio, 10)), 3), round(float(np.percentile(ratio, 90)), 3)],
        "within_25pct": int(((ratio > 0.75) & (ratio < 1.25)).sum()),
        "worst": [{"id": i, "nso": round(n), "worldpop": round(w)} for i, n, w in
                  sorted(rows, key=lambda x: -abs(np.log(max(x[2], 1) / x[1])))[:5]],
    }


def main() -> None:
    a, x0, y0, px = crop()
    H, W = a.shape
    q = np.round(a * 10).astype(np.uint32)  # 0.1 хүний нарийвчлал
    assert q.max() < 65536
    row_ptr, cols, pops = [0], [], []
    for r in range(H):
        c = np.nonzero(q[r])[0]
        cols.append(c.astype("<u2")); pops.append(q[r, c].astype("<u2"))
        row_ptr.append(row_ptr[-1] + len(c))
    v = validate(a, x0, y0, px)
    OUT.write_text(json.dumps({
        "meta": {
            "source": "WorldPop R2025A v1 (constrained), 2025, 100 м",
            "url": "https://hub.worldpop.org/geodata/summary?id=74415",
            "doi": "10.5258/SOTON/WP00839",
            "license": "CC BY 4.0",
            "citation": "Bondarenko M. et al. 2025. WorldPop, University of Southampton. DOI:10.5258/SOTON/WP00839",
            "year": 2025,
            "unit": "хүн (нүдний утгыг 10-аар үржүүлсэн бүхэл тоо)",
            "validation": v,
        },
        "x0": x0, "y0": y0, "px": px, "width": W, "height": H,
        "row_ptr": row_ptr,
        "cols_b64": base64.b64encode(np.concatenate(cols).tobytes()).decode(),
        "pop10_b64": base64.b64encode(np.concatenate(pops).tobytes()).decode(),
    }, ensure_ascii=False), encoding="utf-8")
    print(f"✓ {row_ptr[-1]:,} нүд, {OUT.stat().st_size / 1e6:.2f} MB → {OUT.relative_to(ROOT)}")
    print("  ҮСХ-тай харьцуулалт:", json.dumps(v, ensure_ascii=False))


if __name__ == "__main__":
    main()
