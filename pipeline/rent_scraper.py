"""3. Түрээсийн зар → хороо бүрийн медиан ₮/м² ба зарын тоо.

Бүтэц: сайт бүр = тусдаа Adapter class (`iter_listings()` → Listing). Шинэ сайт нэмэхдээ
SourceAdapter-аас удамшуулж ADAPTERS-д бүртгэнэ.

ДҮРЭМ (бүх adapter-т хамаарна, PoliteFetcher хэрэгжүүлнэ):
  * Ажиллахаас өмнө robots.txt-г татаж, хориглосон замыг ХЭЗЭЭ Ч татахгүй (* wildcard, $ дэмжинэ)
  * Хүсэлт хооронд 2–5 сек хүлээнэ; User-Agent = төслийн нэр (common.USER_AGENT)
  * Сайт блоклосон (403/429/Cloudflare) бол ТЭР ДОРОО зогсоно — тойрч гарахыг оролдохгүй
  * Listing-д зөвхөн: үнэ, талбай, байршлын текст, огноо, URL. Утас/нэр/имэйл хадгалахгүй.

2026-12-05 төлөв:
  * unegui.mn — Cloudflare манай User-Agent-ийг блоклосон ("Sorry, you have been blocked").
    Зөвшөөрөл авах хүртэл UneguiAdapter ажиллахгүй (блок илрүүлээд зогсоно).
  * remax.mn — JS апп; зар нь гуравдагч этгээдийн хаалттай API-аас ирдэг → adapter хийгээгүй.
  * ManualCsvAdapter — баг гараар цуглуулсан зарыг pipeline/raw/rent_listings.csv-ээс уншина.

Гаралт:
  pipeline/out/rent_listings.json   цэвэрлэсэн зарууд (хувийн мэдээлэлгүй)
  pipeline/out/rent_by_khoroo.json  {khoroo_id: {median_m2, count}} + дүүргийн медиан

Ажиллуулах: .venv/bin/python pipeline/rent_scraper.py [--sources manual,unegui] [--max-pages 20]
"""
from __future__ import annotations

import argparse
import csv
import re
import statistics
import sys
import urllib.parse
from dataclasses import asdict, dataclass
from datetime import date
from typing import Iterator

from bs4 import BeautifulSoup
from rapidfuzz import fuzz

from common import OUT, RAW, polite_sleep, session, write_json

# ───────────────────────────── Listing (зөвхөн зөвшөөрөгдсөн талбарууд) ─────────────────────────────


@dataclass
class Listing:
    source: str
    url: str
    price_mnt: float              # сарын түрээс, ₮
    area_m2: float
    location_text: str
    posted_at: str = ""           # ISO огноо, мэдэгдэхгүй бол ""
    title: str = ""               # зарын гарчиг (давхардал шалгахад); утас/нэрийг цэвэрлэнэ
    district: str | None = None
    khoroo_number: int | None = None
    khoroo_id: str | None = None
    match: str = "unmatched"      # khoroo | district | unmatched

    @property
    def price_m2(self) -> float:
        return self.price_mnt / self.area_m2


_PHONE = re.compile(r"(?:\+?976[\s-]?)?\b\d{4}[\s-]?\d{4}\b")
_EMAIL = re.compile(r"\S+@\S+\.\S+")


def scrub(text: str) -> str:
    """Утасны дугаар, имэйлийг арилгана (гарчиг/байршлын текстэнд санамсаргүй орсон байж болно)."""
    return _EMAIL.sub("", _PHONE.sub("", text or "")).strip()


# ───────────────────────────── Үнэ, талбай parse ─────────────────────────────

_NUM = r"(\d[\d\s.,]*)"


def _to_float(s: str) -> float | None:
    s = s.replace(" ", "").replace(" ", "")
    if s.count(",") and s.count("."):
        s = s.replace(",", "")
    elif s.count(",") == 1 and len(s.split(",")[1]) <= 2:
        s = s.replace(",", ".")
    else:
        s = s.replace(",", "")
    if s.count(".") > 1:
        s = s.replace(".", "")
    try:
        return float(s)
    except ValueError:
        return None


def parse_price(text: str) -> float | None:
    """'2.5 сая ₮', '2,500,000₮', '800 мянга' → ₮. Олдохгүй бол None."""
    t = text.lower()
    m = re.search(_NUM + r"\s*(тэрбум|сая|мянга|мян|k)?", t)
    if not m:
        return None
    v = _to_float(m.group(1))
    if v is None:
        return None
    mult = {"тэрбум": 1e9, "сая": 1e6, "мянга": 1e3, "мян": 1e3, "k": 1e3}.get(m.group(2) or "", 1)
    return v * mult


def parse_area(text: str) -> float | None:
    m = re.search(_NUM + r"\s*(м2|м²|мкв|m2|m²|кв\.?\s*м)", text.lower())
    return _to_float(m.group(1)) if m else None


# ───────────────────────────── Байршлын текст → дүүрэг/хороо ─────────────────────────────

DISTRICT_ALIASES = {
    "Баянзүрх": ["баянзүрх", "бзд"], "Сүхбаатар": ["сүхбаатар", "сбд"], "Чингэлтэй": ["чингэлтэй", "чд"],
    "Баянгол": ["баянгол", "бгд"], "Хан-Уул": ["хан-уул", "хан уул", "худ"],
    "Сонгинохайрхан": ["сонгинохайрхан", "схд"], "Налайх": ["налайх"], "Багануур": ["багануур"],
    "Багахангай": ["багахангай"],
}
_KHOROO = re.compile(r"(\d{1,2})\s*-?\s*(?:р|дугаар|-р)?\s*хороо(?!лол)")  # "хороолол" = хотхон, хороо биш


def parse_location(text: str, khoroo_ids: dict[tuple[str, int], str]) -> tuple[str | None, int | None, str | None, str]:
    t = " " + (text or "").lower() + " "
    district = None
    for name, aliases in DISTRICT_ALIASES.items():
        if any(re.search(rf"(?<![а-яөүё]){re.escape(a)}(?![а-яөүё])", t) for a in aliases):
            district = name
            break
    m = _KHOROO.search(t)
    num = int(m.group(1)) if m else None
    if district and num and (district, num) in khoroo_ids:
        return district, num, khoroo_ids[(district, num)], "khoroo"
    if district:
        return district, None, None, "district"
    return None, None, None, "unmatched"


# ───────────────────────────── robots.txt (wildcard дэмжинэ) ─────────────────────────────


class RobotsRules:
    """robots.txt-ийн `*`, `$` бүхий дүрмийг дэмжинэ (Python-ы robotparser дэмждэггүй).
    Хамгийн урт таарсан дүрэм ялна; тэнцвэл Allow ялна (Google-ийн тодорхойлолт)."""

    def __init__(self, text: str, agent: str):
        self.rules: list[tuple[bool, str]] = []
        groups: list[tuple[list[str], list[tuple[bool, str]]]] = []
        cur_agents: list[str] = []
        cur_rules: list[tuple[bool, str]] = []
        last_was_agent = False
        for raw in text.splitlines():
            line = raw.split("#", 1)[0].strip()
            if ":" not in line:
                continue
            k, v = (x.strip() for x in line.split(":", 1))
            k = k.lower()
            if k == "user-agent":
                if not last_was_agent and cur_agents:
                    groups.append((cur_agents, cur_rules))
                    cur_agents, cur_rules = [], []
                cur_agents.append(v.lower())
                last_was_agent = True
            elif k in ("allow", "disallow"):
                last_was_agent = False
                if v:
                    cur_rules.append((k == "allow", v))
        if cur_agents:
            groups.append((cur_agents, cur_rules))
        token = agent.split("/")[0].lower()
        specific = [r for a, r in groups if any(x != "*" and x in token for x in a)]
        default = [r for a, r in groups if "*" in a]
        chosen = specific or default
        self.rules = [rule for rs in chosen for rule in rs]

    @staticmethod
    def _regex(pattern: str) -> re.Pattern:
        end = pattern.endswith("$")
        body = re.escape(pattern.rstrip("$")).replace(r"\*", ".*")
        return re.compile("^" + body + ("$" if end else ""))

    def allowed(self, url: str) -> bool:
        p = urllib.parse.urlsplit(url)
        path = (p.path or "/") + (("?" + p.query) if p.query else "")
        best: tuple[int, bool] | None = None
        for allow, pat in self.rules:
            if self._regex(pat).match(path):
                cand = (len(pat), allow)
                if best is None or cand[0] > best[0] or (cand[0] == best[0] and allow):
                    best = cand
        return True if best is None else best[1]


class SiteBlocked(RuntimeError):
    pass


class PoliteFetcher:
    def __init__(self, base: str):
        self.base = base.rstrip("/")
        self.s = session()
        r = self.s.get(self.base + "/robots.txt", timeout=30)
        self._check_block(r)
        self.robots = RobotsRules(r.text if r.status_code == 200 else "", self.s.headers["User-Agent"])

    @staticmethod
    def _check_block(r) -> None:
        body = r.text[:3000].lower() if r.headers.get("content-type", "").startswith("text") else ""
        if r.status_code in (403, 429, 503) or "you have been blocked" in body or "attention required" in body:
            raise SiteBlocked(f"{r.url} → HTTP {r.status_code}. Сайт блоклосон тул зогслоо (тойрч гарахгүй).")

    def get(self, url: str) -> str:
        url = urllib.parse.urljoin(self.base + "/", url)
        if not self.robots.allowed(url):
            raise PermissionError(f"robots.txt хориглосон: {url}")
        polite_sleep(2, 5)
        r = self.s.get(url, timeout=30)
        self._check_block(r)
        r.raise_for_status()
        return r.text


# ───────────────────────────── Adapters ─────────────────────────────


class SourceAdapter:
    name = "base"

    def iter_listings(self, max_pages: int) -> Iterator[Listing]:
        raise NotImplementedError


class ManualCsvAdapter(SourceAdapter):
    """Баг гараар цуглуулсан зар. Багана: source,url,price_mnt,area_m2,location_text,posted_at,title
    (загвар: pipeline/raw/rent_listings_TEMPLATE.csv). price_mnt нь '2.5 сая' гэх мэт текст байж болно."""
    name = "manual"
    path = RAW / "rent_listings.csv"

    def iter_listings(self, max_pages: int) -> Iterator[Listing]:
        if not self.path.exists():
            print(f"  manual: {self.path.name} алга — алгаслаа")
            return
        with self.path.open(encoding="utf-8-sig") as f:
            for row in csv.DictReader(f):
                price = parse_price(row.get("price_mnt", "") or "")
                area = _to_float(row.get("area_m2", "") or "") or parse_area(row.get("area_m2", "") or "")
                if not price or not area:
                    continue
                yield Listing(source=(row.get("source") or "manual").strip(), url=(row.get("url") or "").strip(),
                              price_mnt=price, area_m2=area, location_text=scrub(row.get("location_text", "")),
                              posted_at=(row.get("posted_at") or "").strip(), title=scrub(row.get("title", "")))


class UneguiAdapter(SourceAdapter):
    """unegui.mn — худалдаа үйлчилгээний талбай, оффис түрээслүүлнэ.
    АНХААР: 2026-12-05-нд Cloudflare блоклосон тул HTML selector-уудыг бодит хуудсан дээр
    ШАЛГААГҮЙ. Зөвшөөрөл авсны дараа эхний хуудсыг хадгалж selector-уудыг баталгаажуулна."""
    name = "unegui"
    base = "https://www.unegui.mn"
    categories = [
        "/l-hdlh/l-hdlh-treesllne/hudaldaa-uilchilgeenij-talbaj/",
        "/l-hdlh/l-hdlh-treesllne/ofis/",
    ]

    def iter_listings(self, max_pages: int) -> Iterator[Listing]:
        f = PoliteFetcher(self.base)  # robots.txt + блок шалгалт энд эхэлнэ
        for cat in self.categories:
            for page in range(1, max_pages + 1):
                html = f.get(f"{cat}?page={page}")
                cards = BeautifulSoup(html, "html.parser").select(".advert")
                if not cards:
                    break
                for c in cards:
                    title = c.select_one(".advert__content-title")
                    price = c.select_one(".advert__content-price")
                    place = c.select_one(".advert__content-place")
                    when = c.select_one(".advert__content-date")
                    link = c.select_one("a[href]")
                    t = scrub(title.get_text(" ", strip=True) if title else "")
                    p = parse_price(price.get_text(" ", strip=True)) if price else None
                    a = parse_area(t)
                    if not (p and a and link):
                        continue
                    yield Listing(source=self.name, url=urllib.parse.urljoin(self.base, link["href"]),
                                  price_mnt=p, area_m2=a, title=t,
                                  location_text=scrub(place.get_text(" ", strip=True) if place else t),
                                  posted_at=when.get_text(" ", strip=True) if when else "")


ADAPTERS: dict[str, type[SourceAdapter]] = {"manual": ManualCsvAdapter, "unegui": UneguiAdapter}

# ───────────────────────────── Цэвэрлэгээ ─────────────────────────────


def sane(l: Listing) -> bool:
    """Утгагүй утгыг хасна (жишээ нь худалдах үнэ түрээсийн ангилалд орсон)."""
    return 5 <= l.area_m2 <= 5000 and 1_000 <= l.price_m2 <= 500_000


def dedupe(listings: list[Listing], sim: int = 85) -> list[Listing]:
    """Үнэ (±2%) + талбай (±2%) + байршил ижил + текст төстэй (rapidfuzz ≥ sim) бол давхардал."""
    kept: list[Listing] = []
    for l in listings:
        dup = False
        for k in kept:
            if (abs(l.price_mnt - k.price_mnt) <= 0.02 * k.price_mnt
                    and abs(l.area_m2 - k.area_m2) <= 0.02 * k.area_m2
                    and (l.khoroo_id or l.district) == (k.khoroo_id or k.district)
                    and fuzz.token_set_ratio(l.title + " " + l.location_text, k.title + " " + k.location_text) >= sim):
                dup = True
                break
        if not dup:
            kept.append(l)
    return kept


def iqr_filter(listings: list[Listing]) -> list[Listing]:
    vals = sorted(l.price_m2 for l in listings)
    if len(vals) < 8:
        return listings
    q1, _, q3 = statistics.quantiles(vals, n=4)
    lo, hi = q1 - 1.5 * (q3 - q1), q3 + 1.5 * (q3 - q1)
    return [l for l in listings if lo <= l.price_m2 <= hi]


def aggregate(listings: list[Listing]) -> dict:
    by_k: dict[str, list[float]] = {}
    by_d: dict[str, list[float]] = {}
    for l in listings:
        if l.khoroo_id:
            by_k.setdefault(l.khoroo_id, []).append(l.price_m2)
        if l.district:
            by_d.setdefault(l.district, []).append(l.price_m2)
    med = lambda xs: round(statistics.median(xs))  # noqa: E731
    return {
        "khoroo": {k: {"median_m2": med(v), "count": len(v)} for k, v in sorted(by_k.items())},
        "district": {d: {"median_m2": med(v), "count": len(v)} for d, v in sorted(by_d.items())},
    }


def load_khoroo_ids() -> dict[tuple[str, int], str]:
    import json
    gj = json.loads((OUT / "khoroo_boundaries.geojson").read_text(encoding="utf-8"))
    return {(f["properties"]["district"], f["properties"]["khoroo_number"]): f["properties"]["id"] for f in gj["features"]}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--sources", default="manual,unegui")
    ap.add_argument("--max-pages", type=int, default=20)
    args = ap.parse_args()
    ids = load_khoroo_ids()

    raw: list[Listing] = []
    for name in args.sources.split(","):
        adapter = ADAPTERS[name.strip()]()
        try:
            got = list(adapter.iter_listings(args.max_pages))
            print(f"  {name}: {len(got)} зар")
            raw += got
        except (SiteBlocked, PermissionError) as e:
            print(f"⚠️  {name}: {e}", file=sys.stderr)

    for l in raw:
        l.district, l.khoroo_number, l.khoroo_id, l.match = parse_location(l.location_text + " " + l.title, ids)
    clean = [l for l in raw if sane(l)]
    clean = dedupe(clean)
    clean = iqr_filter(clean)
    agg = aggregate(clean)
    unmatched = sum(1 for l in clean if l.match == "unmatched")

    write_json(OUT / "rent_listings.json", [asdict(l) | {"price_m2": round(l.price_m2)} for l in clean])
    write_json(OUT / "rent_by_khoroo.json", agg | {"built": date.today().isoformat(),
                                                   "sources": sorted({l.source for l in clean})})
    print(f"✓ {len(raw)} түүхий → {len(clean)} цэвэр зар (давхардал, outlier хассан); "
          f"хороотой {sum(l.match == 'khoroo' for l in clean)}, зөвхөн дүүрэгтэй "
          f"{sum(l.match == 'district' for l in clean)}, unmatched {unmatched}")
    print(f"  Түрээсийн медиантай хороо: {len(agg['khoroo'])}, дүүрэг: {len(agg['district'])}")


if __name__ == "__main__":
    main()
