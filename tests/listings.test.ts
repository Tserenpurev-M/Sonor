// unegui.mn түрээсийн зар: өгөгдлийн шалгалт, шүүлтүүр, unegui холбоос, баримт, дараалал
import { test } from "node:test";
import assert from "node:assert/strict";
import { ctx, readJson } from "./helpers.ts";
import {
  listingFacts, listingHref, listingTypeFor, listingsNear, matchesFilter, parseFilter, sortListings, uneguiSearchUrl,
  type ListingWithFacts, type RentListing,
} from "../lib/listings.ts";

const listings = readJson<RentListing[]>("data/rent_listings.json");

test("listing data: unegui https links only, UB coords, no phone numbers, known enums", () => {
  assert.ok(listings.length > 0);
  const ids = new Set<string>();
  for (const l of listings) {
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
  assert.match(nal.url, /ulan-bator\/$/);
  assert.equal(uneguiSearchUrl("all", null).url, "https://www.unegui.mn/l-hdlh/l-hdlh-treesllne/ulan-bator/");
});

test("listing without its own URL jumps to the unegui area search", () => {
  const l = listings.find((x) => !x.url)!;
  assert.match(listingHref(l, { id: "BZD-01", name: "x" }), /^https:\/\/www\.unegui\.mn\/l-hdlh\/l-hdlh-treesllne\//);
});

test("facts: khoroo + households from NSO, same-category and bus stops within 500 m", () => {
  const l = listings.find((x) => x.id === "unegui:9475225")!; // UB Tower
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
  assert.ok(near.some((x) => x.id === "unegui:9475225"));
  assert.ok(near.every((x, i) => x.distance_m <= 500 && (i === 0 || near[i - 1].distance_m <= x.distance_m)));
});
