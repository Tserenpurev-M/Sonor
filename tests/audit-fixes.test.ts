// dulguun.ai аудит (2026-12-14): энгийн үгээр эрэмбэ, жагсаалтын нэг мөр шалтгаан, өрсөлдөөний анхааруулга, AI metadata нуух.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { competitionAlert, standing, strongestReason, whyLine } from "../lib/why.ts";
import { computeFit, khorooFitValues, startWeights, type KhorooFacts } from "../lib/fit.ts";

const base: KhorooFacts = {
  id: "BGD-33", name: "Баянгол, 33-р хороо", district: "Баянгол", zone: "city_center",
  households: 1918, anchor: { lat: 47.917, lng: 106.889, how: "worldpop" }, people_1km: 43900, area_km2: 0.154,
  same_category: 28, other_commerce: 339, bus_stops: 29,
  model: { p: 0.78, lo: 0.64, hi: 0.9 },
  pct: { density: 70, activity: 95, similar: 88, low_competition: 16, bus_access: 90 },
};

test("ranking reads as 'top X% of the city', never '94%-иас илүү'", () => {
  assert.equal(standing(94), "хотын шилдэг 6%-д орно");
  assert.equal(standing(100), "хотын шилдэг 1%-д орно");
  assert.equal(standing(30), "хотын дунджаас бага");
  for (const k of ["activity", "density", "bus_access", "similar"] as const) {
    assert.doesNotMatch(whyLine(k, 94, base, "Кофе шоп"), /%-иас илүү|204 хорооноос/, k);
  }
});

test("list row gives the strongest reason in words, top two by standing", () => {
  const fit = computeFit(khorooFitValues(base), startWeights("coffee"));
  assert.equal(strongestReason(fit), "Худалдаа идэвхтэй, автобусны буудал ойр");
  const weak = computeFit(khorooFitValues({ ...base, pct: { density: 20, activity: 30, similar: 40, low_competition: 50, bus_access: 10 } }), startWeights("coffee"));
  assert.equal(strongestReason(weak), null);
});

test("high competition is its own warning, shown whatever the weight", () => {
  assert.equal(competitionAlert(base, "Кофе шоп"), "1 км дотор кофе шоп 28");
  assert.equal(competitionAlert({ ...base, pct: { ...base.pct, low_competition: 70 } }, "Кофе шоп"), null);
  assert.equal(competitionAlert({ ...base, same_category: 3 }, "Кофе шоп"), null);
  assert.equal(competitionAlert({ ...base, same_category: null }, "Кофе шоп"), null);
});

test("AI report badge does not show model id or 'metadata'", () => {
  const src = readFileSync(new URL("../components/ReportPanel.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(src, /\{data\.model\}|metadata/);
});

test("list no longer uses the unexplained colour bar", () => {
  const src = readFileSync(new URL("../components/PlaceList.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(src, /FitBar/);
});
