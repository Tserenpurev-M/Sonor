// unegui.mn түрээсийн зар: өгөгдлийн шалгалт, шүүлтүүр, unegui холбоос, баримт, дараалал
import { test } from "node:test";
import assert from "node:assert/strict";
import { ctx, readJson } from "./helpers.ts";
import {
  isFresh, listingFacts, listingHref, listingTypeFor, listingsNear, matchesFilter, parseFilter, sortListings, uneguiSearchUrl,
  type ListingWithFacts, type RentListing,
} from "../lib/listings.ts";

const data = readJson<RentListing[]>("data/rent_listings.json");

// Тестийн тогтмол жишээ (бодит зар биш) — data файл хоосон байж болно
const fx = (id: string, o: Partial<RentListing>): RentListing => ({
  id, type: "office", title: "Тест зар", price_mnt: 3_000_000, price_basis: "monthly", area_m2: 60,
  lat: 47.9126036, lng: 106.9314486, location_precision: "building", location_note: "тест",
  url: `https://www.unegui.mn/adv/${id.replace(/\D/g, "")}_test/`, link_kind: "ad", source: "team", seen_at: "2026-12-09", ...o,
});
const listings: RentListing[] = [
  fx("unegui:1", {}),
  fx("unegui:2", { type: "retail", price_mnt: 1_500_000, lat: 47.9053316, lng: 106.9307024 }),
  fx("unegui:3", { price_mnt: null, price_basis: null, area_m2: 120, lat: 47.9187905, lng: 106.8870456 }),
  fx("row:4", { url: null, link_kind: null, type: "retail", lat: 47.9170700, lng: 106.9382637 }),
];

test("listing data: unegui https links only, UB coords, no phone numbers, known enums", () => {
  const ids = new Set<string>();
  for (const l of data) {
    assert.ok(!ids.has(l.id), `duplicate ${l.id}`); ids.add(l.id);
    assert.ok(l.type === "office" || l.type === "retail");
    if (l.url) assert.match(l.url, /^https:\/\/www\.unegui\.mn\//);
    assert.ok(l.lat > 47 && l.lat < 48.6 && l.lng > 106 && l.lng < 109, l.id);
    assert.doesNotMatch(l.title, /\d{4}[\s-]?\d{4}/, "утасны дугаар");
    assert.ok(["building", "area"].includes(l.location_precision));
    assert.ok(["team", "search_index"].includes(l.source));
    assert.match(l.seen_at, /^\d{4}-\d{2}-\d{2}$/);
  }
});

test("business type picks the space type: coffee → retail, office → office", () => {
  assert.equal(listingTypeFor("coffee"), "retail");
  assert.equal(listingTypeFor("restaurant"), "retail");
  assert.equal(listingTypeFor("office_service"), "office");
  assert.equal(listingTypeFor(null), "all");
});

test("filter: type, max price, area; unknown price never passes a price filter", () => {
  const base: RentListing = { ...listings[0], type: "office", price_mnt: 3_000_000, area_m2: 60 };
  const f = parseFilter(new URLSearchParams("type=office&maxPrice=5000000&minArea=50&maxArea=100"));
  assert.ok(matchesFilter(base, f));
  assert.ok(!matchesFilter({ ...base, type: "retail" }, f));
  assert.ok(!matchesFilter({ ...base, price_mnt: 6_000_000 }, f));
  assert.ok(!matchesFilter({ ...base, price_mnt: null }, f));
  assert.ok(!matchesFilter({ ...base, area_m2: 120 }, f));
  assert.ok(matchesFilter({ ...base, price_mnt: null }, parseFilter(new URLSearchParams("type=all"))));
});

test("unegui search link uses the district's khoroo slug, city fallback otherwise", () => {
  assert.equal(uneguiSearchUrl("office", { id: "SBD-09", name: "x" }).url,
    "https://www.unegui.mn/l-hdlh/l-hdlh-treesllne/azhlyin-bajroffis/sukhbaatar-khoroo-9/");
  assert.equal(uneguiSearchUrl("retail", { id: "SKHD-38", name: "x" }).url,
    "https://www.unegui.mn/l-hdlh/l-hdlh-treesllne/hudaldaa-jlchilgeenij-talbaj-treesllne/songinohajrhan-horoo-38/");
  const nal = uneguiSearchUrl("retail", { id: "NAL-01", name: "x" });
  assert.equal(nal.scope, "city");
  assert.match(nal.url, /\/ulaanbaatar\/$/);
  assert.equal(uneguiSearchUrl("all", null).url, "https://www.unegui.mn/l-hdlh/l-hdlh-treesllne/ulaanbaatar/");
});

// 2026-12-10 unegui дээр гараар шалгасан (Chrome): «ulan-bator» нь хот биш, Сүхбаатар ДҮҮРГИЙГ нээдэг;
// Баянзүрхийн «bayanzүrh-horoo-N» нь шүүлтгүй «Бүх зарууд» нээдэг; хорооны хаяг нь жигд биш (26horoo, bayanzurh10horoo).
test("Bayanzurkh: verified khoroo slugs only, otherwise the whole district — never an unfiltered page", () => {
  const z26 = uneguiSearchUrl("office", { id: "BZD-26", name: "x" });
  assert.equal(z26.url, "https://www.unegui.mn/l-hdlh/l-hdlh-treesllne/azhlyin-bajroffis/26horoo/");
  assert.equal(z26.scope, "khoroo");
  assert.match(uneguiSearchUrl("office", { id: "BZD-10", name: "x" }).url, /\/bayanzurh10horoo\/$/);
  const z5 = uneguiSearchUrl("retail", { id: "BZD-05", name: "x" });
  assert.equal(z5.url, "https://www.unegui.mn/l-hdlh/l-hdlh-treesllne/hudaldaa-jlchilgeenij-talbaj-treesllne/bayanzrh/");
  assert.equal(z5.scope, "district");
  for (let n = 1; n <= 43; n++) assert.doesNotMatch(uneguiSearchUrl("office", { id: `BZD-${n}`, name: "x" }).url, /bayanz%D2%AFrh-horoo|ulan-bator/);
});

test("the button caption says honestly how wide the unegui search is", () => {
  assert.match(uneguiSearchUrl("office", { id: "SBD-09", name: "Сүхбаатар, 9-р хороо" }).caption, /^Сүхбаатар, 9-р хороо · /);
  assert.match(uneguiSearchUrl("office", { id: "BZD-05", name: "Баянзүрх, 5-р хороо" }).caption, /Баянзүрх дүүрэг бүхэлдээ/);
  assert.match(uneguiSearchUrl("office", { id: "NAL-01", name: "Налайх, 1-р хороо" }).caption, /^Улаанбаатар бүхэлдээ/);
});

test("listing without its own URL jumps to the unegui area search", () => {
  const l = listings.find((x) => !x.url)!;
  assert.match(listingHref(l, { id: "BZD-01", name: "x" }), /^https:\/\/www\.unegui\.mn\/l-hdlh\/l-hdlh-treesllne\//);
});

test("facts: khoroo + households from NSO, same-category and bus stops within 500 m", () => {
  const l = listings[0]; // UB Tower орчим
  const f = listingFacts(ctx, l, "coffee");
  assert.ok(f.khoroo, "хороо олдох ёстой");
  assert.equal(f.households, ctx.khorooById.get(f.khoroo!.id)!.households);
  assert.equal(typeof f.same_category_500m, "number");
  assert.ok(f.bus_stops_500m >= 0);
  assert.equal(listingFacts(ctx, l, "other").same_category_500m, null);
});

test("sorting is user-chosen and puts missing values last; no score field", () => {
  const items: ListingWithFacts[] = listings.map((l) => ({ ...l, facts: listingFacts(ctx, l, "coffee") }));
  const byPrice = sortListings(items, "price_asc").map((x) => x.price_mnt);
  const known = byPrice.filter((x) => x != null) as number[];
  assert.deepEqual(known, [...known].sort((a, b) => a - b));
  assert.ok(byPrice.indexOf(null) === -1 || byPrice.slice(byPrice.indexOf(null)).every((x) => x == null));
  for (const k of ["score", "rank", "tier", "suitability"]) assert.ok(!(k in items[0]) && !(k in items[0].facts), k);
});

test("listingsNear returns only listings inside the radius, nearest first", () => {
  const ub = { lat: 47.9126036, lng: 106.9314486 };
  const near = listingsNear(listings, ub.lat, ub.lng, 500);
  assert.ok(near.some((x) => x.id === "unegui:1"));
  assert.ok(!near.some((x) => x.id === "unegui:3"));
  assert.ok(near.every((x, i) => x.distance_m <= 500 && (i === 0 || near[i - 1].distance_m <= x.distance_m)));
});

test("only team-checked listings seen within 14 days are shown", () => {
  const now = new Date("2026-12-20T00:00:00Z");
  assert.ok(isFresh(fx("a", { seen_at: "2026-12-09" }), now));
  assert.ok(!isFresh(fx("b", { seen_at: "2026-12-01" }), now), "14 хоногоос хуучин");
  assert.ok(!isFresh(fx("c", { source: "search_index" }), now), "шалгаагүй эх сурвалж");
});
