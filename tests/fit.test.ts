// Ил тод оноо: задаргааны нийлбэр = нийт, жин 0 → хасагдана, өгөгдөлгүйг 0 гэж тооцохгүй,
// зөвхөн баталгаатай/нөхцөлтэй баримтаас (хүний урсгал, түрээсийн таамаг ороогүй)
import { test } from "node:test";
import assert from "node:assert/strict";
import { ctx } from "./helpers.ts";
import { MIN_AUC, START_WEIGHTS, budgetValue, computeFit, khorooFitValues, percentileOf, startWeights } from "../lib/fit.ts";
import { buildKhorooFacts, modelSummary, type KhorooModel } from "../lib/khorooFacts.ts";
import { readJson } from "./helpers.ts";

const model = readJson<KhorooModel>("data/khoroo_model.json");

test("percentileOf is 0–100, ties count half", () => {
  assert.equal(percentileOf([1, 2, 3, 4], 4), 88);
  assert.equal(percentileOf([1, 2, 3, 4], 1), 13);
  assert.equal(percentileOf([5, 5], 5), 50);
});

test("breakdown points add up to the total; weight 0 removes an indicator", () => {
  const w = { ...START_WEIGHTS, similar: 3, density: 2, bus_access: 0 } as const;
  const f = computeFit({ similar: 80, density: 40, bus_access: 60 }, w);
  assert.deepEqual(f.parts.map((p) => p.key), ["similar", "density"]);
  assert.equal(f.total, Math.round((3 * 80 + 2 * 40) / 5));
  assert.ok(Math.abs(f.parts.reduce((s, p) => s + p.points, 0) - (3 * 80 + 2 * 40) / 5) < 1e-9);
});

test("missing data is excluded and reported, never counted as 0", () => {
  const f = computeFit({ density: 90, bus_access: null }, START_WEIGHTS);
  assert.equal(f.total, 90);
  assert.deepEqual(f.missing, ["bus_access"]);
  assert.equal(computeFit({ density: null }, START_WEIGHTS).total, null);
});

test("budget: within limit 100, 50% over → 0, no limit → not part of the score", () => {
  assert.equal(budgetValue(2_000_000, 3_000_000), 100);
  assert.equal(budgetValue(3_750_000, 3_000_000), 50);
  assert.equal(budgetValue(4_500_000, 3_000_000), 0);
  assert.equal(budgetValue(2_000_000, null), null);
  assert.equal(budgetValue(null, 3_000_000), null);
});

test("khoroo facts: 204 rows, NSO households, all percentiles 0–100, zone from K-means", () => {
  const facts = buildKhorooFacts(ctx, model, "coffee");
  assert.equal(facts.length, 204);
  for (const f of facts) {
    assert.equal(f.households, ctx.khorooById.get(f.id)!.households);
    assert.ok(["city_center", "apartment", "ger", "sparse"].includes(f.zone!), f.id);
    for (const v of Object.values(f.pct)) assert.ok(v == null || (v >= 0 && v <= 100));
  }
});

test("density, not raw household count: huge sparse khoroo SKHD-21 scores red for office/service", () => {
  // 3 100 өрх (хороодын 80%) боловч 820 км² — 1 км²-т ~4 өрх. Хуучин оноо үүнийг ногоон харуулж байсан.
  const facts = buildKhorooFacts(ctx, model, "office_service");
  const f = facts.find((x) => x.id === "SKHD-21")!;
  assert.equal(f.zone, "sparse");
  assert.ok(f.pct.density! <= 5);
  const fit = computeFit(khorooFitValues(f), startWeights("office_service"));
  assert.ok(fit.total! < 40, `SKHD-21 office total ${fit.total}`);
  const mean = (z: string) => {
    const t = facts.filter((x) => x.zone === z).map((x) => computeFit(khorooFitValues(x), startWeights("office_service")).total!);
    return t.reduce((s, v) => s + v, 0) / t.length;
  };
  assert.ok(mean("city_center") >= 70 && mean("sparse") < 40, `center ${mean("city_center")}, sparse ${mean("sparse")}`);
});

test("model indicator is used only when cross-validated AUC ≥ 0.7, never silently", () => {
  for (const b of ["coffee", "restaurant", "retail", "office_service", "other"]) {
    const s = modelSummary(model, b);
    assert.equal(s.usable, s.auc >= MIN_AUC, b);
    assert.ok(s.positives / s.n <= 0.6, `${b}: positive share ${s.positives}/${s.n} (accuracy trap)`);
    const f = buildKhorooFacts(ctx, model, b)[0];
    assert.equal(f.model != null, s.usable, b);
    assert.equal("similar" in khorooFitValues(f), s.usable, b);
  }
});

test("'few competitors' needs at least 5 shops in the khoroo — tiny samples are left out, not scored 100", () => {
  for (const f of buildKhorooFacts(ctx, model, "retail")) {
    if ((f.same_category ?? 0) + f.other_commerce < 5) assert.equal(f.pct.low_competition, null, f.id);
  }
});

test("business type without an OSM match leaves out 'low competition' instead of scoring it 0", () => {
  const f = buildKhorooFacts(ctx, model, "other")[0];
  assert.equal(f.same_category, null);
  assert.ok(!("low_competition" in khorooFitValues(f)));
});

test("score inputs are only NSO households, OSM counts/buildings, area and rent budget — no footfall/revenue/income", () => {
  const f = buildKhorooFacts(ctx, model, "coffee")[0];
  assert.deepEqual(Object.keys(f.pct).sort(), ["activity", "bus_access", "density", "low_competition", "similar", "spending", "value_market"]);
  for (const k of ["foot_traffic", "footfall", "revenue", "rent", "income"]) assert.ok(!(k in f), k);
});
