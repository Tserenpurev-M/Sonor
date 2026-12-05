"""Pipeline-ийн нийтлэг тохиргоо: замууд, User-Agent, эелдэг HTTP, Overpass."""
from __future__ import annotations

import json
import random
import time
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parent.parent
PIPELINE = ROOT / "pipeline"
RAW = PIPELINE / "raw"        # гараар татсан CSV (1212.mn, газар дээрх тооллого)
OUT = PIPELINE / "out"        # завсрын үр дүн (git-д орно — дахин татахгүйн тулд)
DATA = ROOT / "data"          # Next.js апп уншдаг эцсийн JSON

for d in (RAW, OUT, DATA):
    d.mkdir(parents=True, exist_ok=True)

# Төслийн нэрийг тодорхой бичнэ. Хувь хүний мэдээлэл (имэйл, нэр) оруулахгүй.
USER_AGENT = "BairshilAI-research/0.1 (AI Changemakers student capstone; one-off batch, 2-5s delay)"

UTM = "EPSG:32648"  # UTM 48N — Улаанбаатарт талбай/зай метрээр тооцох


def session() -> requests.Session:
    s = requests.Session()
    s.headers["User-Agent"] = USER_AGENT
    s.headers["Accept-Language"] = "mn,en;q=0.5"
    return s


def polite_sleep(lo: float = 2.0, hi: float = 5.0) -> None:
    time.sleep(random.uniform(lo, hi))


OVERPASS_URLS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
]


def overpass(query: str, s: requests.Session | None = None, tries: int = 4) -> dict:
    """Overpass QL ажиллуулна. 429/504 үед хүлээгээд дахин оролдоно."""
    s = s or session()
    last = None
    for i in range(tries):
        url = OVERPASS_URLS[i % len(OVERPASS_URLS)]
        try:
            r = s.post(url, data={"data": query}, timeout=300)
            if r.status_code == 200:
                return r.json()
            last = f"HTTP {r.status_code}"
        except (requests.RequestException, json.JSONDecodeError) as e:
            last = repr(e)
        wait = 15 * (i + 1)
        print(f"  overpass: {last} — {wait}s хүлээгээд дахин оролдоно")
        time.sleep(wait)
    raise RuntimeError(f"Overpass амжилтгүй: {last}")


def write_json(path: Path, obj) -> None:
    path.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
