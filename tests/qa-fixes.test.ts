// PO туршилтаас (2026-12-10) гарсан засварууд:
//  * шошго энгийн үгтэй, утга нь тайлбартай (утсан дээр title харагддаггүй)
//  * тооцоолуур «3,5» → 3.5, буруу оролтод тайлбар
//  * «Яагаад?» өгүүлбэр хорооны тоо ба радиусын тоог зөрчилгүй хэлнэ, мэргэжлийн үггүй
import { test } from "node:test";
import assert from "node:assert/strict";
import { factBadge } from "../lib/dataStatus.ts";
import { parseInput } from "../lib/breakeven.ts";
import { whyLine } from "../lib/why.ts";
import type { KhorooFacts } from "../lib/fit.ts";

// ── Шошго ────────────────────────────────────────────────────────────
test("badges use plain words a business owner understands, not data-team jargon", () => {
  const keys = ["population", "households", "age", "radius_population", "density", "activity", "similar", "low_competition", "bus_access", "budget"] as const;
  for (const k of keys) {
    for (const v of [1, null]) {
      const b = factBadge(k, v);
      assert.doesNotMatch(b.label, /Эхийн баримт|Загварчилсан|Таамаг|Дутуу/, `${k} ${v}: ${b.label}`);
      assert.ok(b.meaning.length > 20, `${k}: meaning should explain in a sentence`);
    }
  }
});

test("badge tells where the number came from: official statistics, the open map, or a calculation", () => {
  assert.equal(factBadge("households", 1).label, "Албан статистик");
  assert.equal(factBadge("bus_access", 1).label, "Газрын зургаас");
  assert.match(factBadge("bus_access", 1).meaning, /бүгд бүртгэгдээгүй/);
  assert.equal(factBadge("radius_population", 1).label, "Тооцоолсон");
  assert.match(factBadge("radius_population", 1).meaning, /ойролцоо/);
  assert.equal(factBadge("density", null).label, "Мэдээлэл алга");
  assert.match(factBadge("density", null).meaning, /0 гэсэн үг биш/);
});

// ── Тооцоолуурын оролт ───────────────────────────────────────────────
test("money input accepts spaces and thousands commas", () => {
  assert.deepEqual(parseInput("12 000", "money"), { value: 12000, error: null });
  assert.deepEqual(parseInput("1,000,000", "money"), { value: 1_000_000, error: null });
  assert.deepEqual(parseInput("12000₮", "money"), { value: 12000, error: null });
});

test("percent input treats a single comma as a decimal point (3,5 → 3.5, not 35)", () => {
  assert.deepEqual(parseInput("3,5", "percent"), { value: 3.5, error: null });
  assert.deepEqual(parseInput("0.5", "percent"), { value: 0.5, error: null });
  assert.deepEqual(parseInput("3%", "percent"), { value: 3, error: null });
});

test("bad input gets a plain explanation instead of silence", () => {
  assert.match(parseInput("abc", "money").error ?? "", /тоо/);
  assert.match(parseInput("-5000", "money").error ?? "", /0-ээс их/);
  assert.match(parseInput("150", "percent").error ?? "", /100/);
  assert.deepEqual(parseInput("", "money"), { value: null, error: null }); // хоосон бол алдаа биш
  assert.deepEqual(parseInput("1 200", "count"), { value: 1200, error: null });
  assert.match(parseInput("12,5", "count").error ?? "", /бүхэл/);
  assert.match(parseInput("12.5", "count").error ?? "", /бүхэл/);
});

// ── «Яагаад?» өгүүлбэр ───────────────────────────────────────────────
const facts: KhorooFacts = {
  id: "BGD-33", name: "Баянгол, 33-р хороо", district: "Баянгол", zone: "city_center",
  households: 1918, anchor: { lat: 47.917, lng: 106.889, how: "worldpop" }, people_1km: 43900, area_km2: 0.154,
  same_category: 14, other_commerce: 300, bus_stops: 29,
  model: { p: 0.78, lo: 0.64, hi: 0.9 },
  ger_share: null,
  pct: { density: 96, activity: 85, similar: 98, low_competition: 40, bus_access: 78, spending: null, value_market: null },
};

test("why-lines avoid statistics jargon", () => {
  for (const k of ["similar", "activity", "density", "low_competition", "bus_access"] as const) {
    const s = whyLine(k, facts.pct[k]!, facts, "Кофе шоп");
    assert.doesNotMatch(s, /интервал|нягтаараа|магадлал|logistic|percentile/i, `${k}: ${s}`);
  }
});
