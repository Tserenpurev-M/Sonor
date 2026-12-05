from rent_scraper import (Listing, RobotsRules, dedupe, iqr_filter, parse_area, parse_location,
                          parse_price, scrub)

IDS = {("Сүхбаатар", 1): "SBD-01", ("Баянзүрх", 26): "BZD-26"}

UNEGUI_ROBOTS = """User-agent: *
Disallow: /api
Disallow: /profile
Disallow: */edit
Disallow: *---*
Disallow: /map/

User-agent: ClaudeBot
User-agent: GPTBot
Disallow: /api
Disallow: /map/
"""


def test_parse_price():
    assert parse_price("2.5 сая ₮") == 2_500_000
    assert parse_price("2,500,000₮") == 2_500_000
    assert parse_price("1.200.000 ₮") == 1_200_000
    assert parse_price("800 мянга") == 800_000
    assert parse_price("1,5 сая") == 1_500_000
    assert parse_price("үнэ тохиролцоно") is None


def test_parse_area():
    assert parse_area("Худалдааны талбай 60м2 түрээслүүлнэ") == 60
    assert parse_area("120 м² оффис") == 120
    assert parse_area("талбай тодорхойгүй") is None


def test_parse_location():
    assert parse_location("Сүхбаатар, 1-р хороо, Их тойруу", IDS)[2:] == ("SBD-01", "khoroo")
    assert parse_location("БЗД 26 хороо", IDS)[2:] == ("BZD-26", "khoroo")
    assert parse_location("Баянзүрх, 3-р хороолол", IDS)[3] == "district"  # хороолол ≠ хороо
    assert parse_location("Худалдааны талбай", IDS)[3] == "unmatched"     # "худ" дүүрэг биш
    assert parse_location("Зайсан", IDS)[3] == "unmatched"


def test_scrub_removes_phone_and_email():
    out = scrub("Талбай 60м2, утас 9911-2233, a@b.mn")
    assert "9911" not in out and "@" not in out and "60м2" in out


def test_robots_wildcards():
    r = RobotsRules(UNEGUI_ROBOTS, "BairshilAI-research/0.1")
    assert r.allowed("https://www.unegui.mn/l-hdlh/l-hdlh-treesllne/ofis/?page=2")
    assert not r.allowed("https://www.unegui.mn/adv/123---x/")
    assert not r.allowed("https://www.unegui.mn/adv/123/edit")
    assert not r.allowed("https://www.unegui.mn/api/x")
    claude = RobotsRules(UNEGUI_ROBOTS, "ClaudeBot/1.0")
    assert claude.allowed("https://www.unegui.mn/adv/123/edit")  # тусгай бүлэг сонгогдсон
    assert not claude.allowed("https://www.unegui.mn/map/")


def _l(price, area, loc="Сүхбаатар 1-р хороо", title="Талбай"):
    l = Listing("t", "u", price, area, loc, title=title)
    l.district, l.khoroo_number, l.khoroo_id, l.match = parse_location(loc, IDS)
    return l


def test_dedupe():
    a = _l(2_500_000, 60, title="Их тойруу дагуу 60м2 талбай")
    b = _l(2_520_000, 60, title="Их тойруу дагуу 60м2 талбай түрээслүүлнэ")
    c = _l(2_500_000, 60, loc="Баянзүрх 26 хороо")
    assert len(dedupe([a, b, c])) == 2


def test_iqr_drops_outlier():
    ls = [_l(40_000 * 50 + i * 1000, 50) for i in range(10)] + [_l(400_000 * 50, 50)]
    assert len(iqr_filter(ls)) == 10
