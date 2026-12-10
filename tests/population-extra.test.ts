// WorldPop 2025 радиусын хүн ам (Загварчилсан) + ҮСХ насны бүлэг (DT_NSO_0300_067V2, Эхийн баримт)
import { test } from "node:test";
import assert from "node:assert/strict";
import { CENTER_POINT, ctx, readJson } from "./helpers.ts";
import { decodeWorldPop, radiusPopulation, type WorldPopRaw } from "../lib/worldpop.ts";
import { AGE_GROUPS, ageSummary, type AgeRaw } from "../lib/age.ts";
import { analyzeLocation } from "../lib/analysis.ts";
import { buildReportInput, buildSourcesSection } from "../lib/report.ts";
import { factStatus } from "../lib/dataStatus.ts";

const wpRaw = readJson<WorldPopRaw>("data/worldpop_ub.json");
const ageRaw = readJson<AgeRaw>("data/khoroo_age.json");
const grid = decodeWorldPop(wpRaw);

// ── WorldPop ─────────────────────────────────────────────────────────
test("radius population sums only the 100 m cells whose centre is inside the circle", () => {
  // 3×3 нүд, төв нь (47.5, 107.0). Нүдний хэмжээ 0.001°: өргөргөөр ~111 м, уртрагаар ~75 м.
  const px = 0.001;
  const tiny = decodeWorldPop({
    x0: 107.0 - 1.5 * px, y0: 47.5 + 1.5 * px, px, width: 3, height: 3,
    row_ptr: [0, 3, 6, 9],
    cols_b64: Buffer.from(new Uint16Array([0, 1, 2, 0, 1, 2, 0, 1, 2]).buffer).toString("base64"),
    pop10_b64: Buffer.from(new Uint16Array([10, 10, 10, 10, 1000, 10, 10, 10, 10]).buffer).toString("base64"),
    meta: {} as WorldPopRaw["meta"],
  });
  assert.equal(radiusPopulation(tiny, 47.5, 107.0, 50), 100);   // зөвхөн төв нүд (100 хүн)
  assert.equal(radiusPopulation(tiny, 47.5, 107.0, 500), 108);  // бүх 9 нүд: 100 + 8 × 1
});

test("radius population is null outside the Ulaanbaatar grid, never 0", () => {
  assert.equal(radiusPopulation(grid, 49.5, 105.0, 1000), null);
});

test("grid total matches the Ulaanbaatar WorldPop total recorded by the pipeline", () => {
  const total = grid.pop10.reduce((s, v) => s + v, 0) / 10;
  const v = wpRaw.meta.validation;
  assert.ok(Math.abs(total - v.ub_total_worldpop) / v.ub_total_worldpop < 0.03, `${total} vs ${v.ub_total_worldpop}`);
  for (const d of v.districts) assert.ok(d.ratio > 0.8 && d.ratio < 1.25, `${d.district} ${d.ratio}`);
});

test("around Sukhbaatar square: grows with radius and is in a plausible range", () => {
  const p = (r: number) => radiusPopulation(grid, CENTER_POINT.lat, CENTER_POINT.lng, r)!;
  assert.ok(p(500) < p(1000) && p(1000) < p(2000));
  assert.ok(p(1000) > 5_000 && p(1000) < 150_000, String(p(1000)));
});

// ── Насны бүлэг ──────────────────────────────────────────────────────
test("age data: all 204 khoroos, 15 bands, bands add up to the khoroo population used elsewhere", () => {
  assert.equal(Object.keys(ageRaw.khoroos).length, 204);
  assert.equal(ageRaw.meta.bands.length, 15);
  for (const [id, a] of Object.entries(ageRaw.khoroos)) {
    assert.equal(a.groups.reduce<number>((s, x) => s + (x ?? 0), 0), a.total, id);
    assert.equal(a.total, ctx.khorooById.get(id)!.population, id);
  }
});

test("ageSummary folds 15 bands into 4 plain groups that add up to the total", () => {
  const s = ageSummary(ageRaw.khoroos["BN-01"], ageRaw.meta.bands)!;
  assert.deepEqual(s.groups.map((g) => g.label), AGE_GROUPS.map((g) => g.label));
  assert.equal(s.groups.reduce((x, g) => x + g.count, 0), s.total);
  assert.ok(Math.abs(s.groups.reduce((x, g) => x + g.share, 0) - 100) <= 2);
  assert.equal(ageSummary(undefined, ageRaw.meta.bands), null);
});

// ── Шинжилгээ ба тайлан ──────────────────────────────────────────────
test("location analysis carries radius population (modeled) and khoroo age groups (source)", () => {
  const a = analyzeLocation(ctx, CENTER_POINT, 1000, "coffee", 5);
  assert.equal(a.radius_population.status, "modeled");
  assert.equal(a.radius_population.radius_m, 1000);
  assert.equal(a.radius_population.value, radiusPopulation(grid, CENTER_POINT.lat, CENTER_POINT.lng, 1000));
  assert.ok(a.population.age && a.population.age.total === a.population.population);
});

test("AI report input labels WorldPop as an estimate and age as NSO 2025; sources list both", () => {
  const input = buildReportInput([analyzeLocation(ctx, CENTER_POINT, 1000, "coffee", 5)], "coffee");
  const l = input.locations[0];
  assert.match(l.conditional.radius_population_estimate.source, /WorldPop/);
  assert.match(l.conditional.radius_population_estimate.scope, /тооцоо/);
  assert.match(l.verified.age_groups_2025!.source, /067V2/);
  const src = buildSourcesSection().join("\n");
  assert.match(src, /WorldPop/);
  assert.match(src, /067V2/);
});

test("status tags: radius population is modeled, age groups are a source fact", () => {
  assert.equal(factStatus("radius_population", 1).status, "modeled");
  assert.match(factStatus("radius_population", 1).source, /WorldPop/);
  assert.equal(factStatus("age", 1).status, "source");
  assert.match(factStatus("age", 1).source, /ҮСХ/);
});
