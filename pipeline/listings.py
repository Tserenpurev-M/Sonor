"""unegui.mn түрээсийн зар (CSV) → data/rent_listings.json

Баг шинэ зар нэмэхдээ pipeline/raw/unegui_listings.csv-д мөр нэмээд `npm run listings` ажиллуулна.
unegui.mn манай скриптийг Cloudflare-ээр хаасан тул АВТОМАТААР ТАТАХГҮЙ — хаалтыг тойрохгүй.

Багана:
  type               office | retail
  title              зарын гарчиг (утас, нэр БИЧИХГҮЙ)
  price_mnt          сарын нийт түрээс ₮ (мэдэхгүй бол хоосон)
  price_per_m2       м² тутмын үнэ ₮ (зөвхөн зар ингэж заасан бол)
  area_m2            талбай м²
  lat, lng           байршил (Google Maps дээр баруун товшоод хуулна)
  location_precision building (барилга яг) | area (орчим, ойролцоо)
  location_note      байршлыг хаанаас авсан
  url                https://www.unegui.mn/adv/... зарын холбоос (хоосон бол хорооны хайлт руу үсэрнэ)
  source             team (баг шалгасан) | search_index (хайлтын системээс, шалгаагүй)
  seen_at            YYYY-MM-DD — зарыг хамгийн сүүлд харсан огноо
"""
from __future__ import annotations

import csv
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "pipeline" / "raw" / "unegui_listings.csv"
DST = ROOT / "data" / "rent_listings.json"

URL_RE = re.compile(r"^https://www\.unegui\.mn/[\w\-/%.]+/?$")
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
PHONE_RE = re.compile(r"\d{4}[\s-]?\d{4}")


def num(v: str) -> float | None:
    v = (v or "").replace(" ", "").replace(",", "")
    return float(v) if v else None


def main() -> int:
    out, errors = [], []
    with SRC.open(encoding="utf-8") as f:
        for i, r in enumerate(csv.DictReader(f), start=2):
            where = f"мөр {i}"
            try:
                t = r["type"].strip()
                if t not in ("office", "retail"):
                    raise ValueError("type нь office эсвэл retail байна")
                lat, lng = num(r["lat"]), num(r["lng"])
                if lat is None or lng is None or not (47 <= lat <= 48.6 and 106 <= lng <= 109):
                    raise ValueError("lat/lng буруу эсвэл Улаанбаатараас гадуур")
                area = num(r["area_m2"])
                price, per_m2 = num(r["price_mnt"]), num(r["price_per_m2"])
                basis = "monthly"
                if price is None and per_m2 is not None and area:
                    price, basis = round(per_m2 * area), "per_m2_x_area"
                url = r["url"].strip() or None
                if url and not URL_RE.match(url):
                    raise ValueError("url нь https://www.unegui.mn/ -ээр эхэлнэ")
                title = r["title"].strip()
                if PHONE_RE.search(title):
                    raise ValueError("гарчигт утасны дугаар бүү бич")
                prec = r["location_precision"].strip()
                if prec not in ("building", "area"):
                    raise ValueError("location_precision нь building эсвэл area")
                src = r["source"].strip()
                if src not in ("team", "search_index"):
                    raise ValueError("source нь team эсвэл search_index")
                if not DATE_RE.match(r["seen_at"].strip()):
                    raise ValueError("seen_at нь YYYY-MM-DD")
                m = re.search(r"/adv/(\d+)", url or "")
                out.append({
                    "id": f"unegui:{m.group(1)}" if m else f"row:{i}",
                    "type": t, "title": title,
                    "price_mnt": price, "price_basis": basis if price is not None else None,
                    "area_m2": area, "lat": round(lat, 6), "lng": round(lng, 6),
                    "location_precision": prec, "location_note": r["location_note"].strip(),
                    "url": url, "link_kind": ("ad" if m else "area_search") if url else None,
                    "source": src, "seen_at": r["seen_at"].strip(),
                })
            except (ValueError, KeyError) as e:
                errors.append(f"{where}: {e}")
    if errors:
        print("✗ Алдаа:\n  " + "\n  ".join(errors))
        return 1
    DST.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"✓ {len(out)} зар → {DST.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
