// Ил тод оноо: задаргааны нийлбэр = нийт, жин 0 → хасагдана, өгөгдөлгүйг 0 гэж тооцохгүй,
// зөвхөн баталгаатай/нөхцөлтэй баримтаас (хүний урсгал, түрээсийн таамаг ороогүй)
import { test } from "node:test";
import assert from "node:assert/strict";
import { ctx } from "./helpers.ts";
import { START_WEIGHTS, budgetValue, computeFit, khorooFitValues, percentileOf } from "../lib/fit.ts";
import { buildKhorooFacts } from "../lib/khorooFacts.ts";

test("percentileOf is 0–100, ties count half", () => {
  assert.equal(percentileOf([1, 2, 3, 4], 4), 88);
  assert.equal(percentileOf([1, 2, 3, 4], 1), 13);
  assert.equal(percentileOf([5, 5], 5), 50);
});

test("breakdown points add up to the total; weight 0 removes an indicator", () => {
  const f = computeFit({ households: 80, low_competition: 40, bus_access: 60 }, { ...START_WEIGHTS, bus_access: 0 });
  assert.deepEqual(f.parts.map((p) => p.key), ["households", "low_competition"]);
  assert.equal(f.total, Math.round((3 * 80 + 2 * 40) / 5));
  assert.ok(Math.abs(f.parts.reduce((s, p) => s + p.points, 0) - (3 * 80 + 2 * 40) / 5) < 1e-9);
});

test("missing data is excluded and reported, never counted as 0", () => {
  const f = computeFit({ households: 90, bus_access: null }, START_WEIGHTS);
  assert.equal(f.total, 90);
  assert.deepEqual(f.missing, ["bus_access"]);
  assert.equal(computeFit({ households: null }, START_WEIGHTS).total, null);
});

test("budget: within limit 100, 50% over → 0, no limit → not part of the score", () => {
  assert.equal(budgetValue(2_000_000, 3_000_000), 100);
  assert.equal(budgetValue(3_750_000, 3_000_000), 50);
  assert.equal(budgetValue(4_500_000, 3_000_000), 0);
  assert.equal(budgetValue(2_000_000, null), null);
  assert.equal(budgetValue(null, 3_000_000), null);
});

test("khoroo facts: 204 rows, households from NSO, fewer same-category per household → higher", () => {
  const facts = buildKhorooFacts(ctx, "coffee");
  assert.equal(facts.length, 204);
  for (const f of facts) {
    assert.equal(f.households, ctx.khorooById.get(f.id)!.households);
    for (const v of Object.values(f.pct)) assert.ok(v == null || (v >= 0 && v <= 100));
  }
  const withComp = facts.filter((f) => f.same_per_1000hh != null);
  const lo = withComp.reduce((a, b) => (a.same_per_1000hh! <= b.same_per_1000hh! ? a : b));
  const hi = withComp.reduce((a, b) => (a.same_per_1000hh! >= b.same_per_1000hh! ? a : b));
  assert.ok(lo.pct.low_competition! > hi.pct.low_competition!);
});

test("business type without an OSM match leaves out 'low competition' instead of scoring it 0", () => {
  const f = buildKhorooFacts(ctx, "other")[0];
  assert.equal(f.same_category, null);
  assert.ok(!("low_competition" in khorooFitValues(f)));
});

test("score inputs are only households, OSM counts, area and rent budget — no footfall/revenue", () => {
  const f = buildKhorooFacts(ctx, "coffee")[0];
  assert.deepEqual(Object.keys(f.pct).sort(), ["bus_access", "households", "low_competition"]);
  for (const k of ["foot_traffic", "footfall", "revenue", "rent"]) assert.ok(!(k in f), k);
});
