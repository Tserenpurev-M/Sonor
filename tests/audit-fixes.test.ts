// dulguun.ai аудит (2026-12-14): энгийн үгээр эрэмбэ, жагсаалтын нэг мөр шалтгаан, өрсөлдөөний анхааруулга, AI metadata нуух.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { competitionAlert, competitionThresholds, isCrowded, standing, strongestReason, whyLine } from "../lib/why.ts";
import { ctx, readJson } from "./helpers.ts";
import { buildKhorooFacts, type KhorooModel } from "../lib/khorooFacts.ts";
import { computeFit, khorooFitValues, startWeights, type KhorooFacts } from "../lib/fit.ts";

const base: KhorooFacts = {
  id: "BGD-33", name: "Баянгол, 33-р хороо", district: "Баянгол", zone: "city_center",
  households: 1918, anchor: { lat: 47.917, lng: 106.889, how: "worldpop" }, people_1km: 43900, area_km2: 0.154,
  same_category: 28, other_commerce: 339, bus_stops: 29,
  model: { p: 0.78, lo: 0.64, hi: 0.9 },
  ger_share: null,
  pct: { density: 70, activity: 95, similar: 88, low_competition: 16, bus_access: 90, spending: null, value_market: null },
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
  const weak = computeFit(khorooFitValues({ ...base, pct: { density: 20, activity: 30, similar: 40, low_competition: 50, bus_access: 10, spending: null, value_market: null } }), startWeights("coffee"));
  assert.equal(strongestReason(weak), null);
});

test("high competition is judged against khoroos of the same zone (top 20%), whatever the weight", () => {
  const t = { city_center: 28 };
  assert.equal(competitionAlert(base, "Кофе шоп", t), "1 км дотор кофе шоп 28");
  assert.equal(competitionAlert({ ...base, same_category: 27 }, "Кофе шоп", t), null);
  assert.equal(competitionAlert({ ...base, same_category: 4 }, "Кофе шоп", { city_center: 3 }), null); // < 5: too few to call it crowded
  assert.equal(competitionAlert({ ...base, same_category: null }, "Кофе шоп", t), null);
  assert.equal(competitionAlert({ ...base, zone: null }, "Кофе шоп", t), null);
  assert.equal(competitionAlert(base, "Кофе шоп", {}), null); // zone has no threshold
});

test("why-line competition verdict matches the warning (no 'high' without the alert)", () => {
  assert.match(whyLine("low_competition", 16, base, "Кофе шоп", true), /өрсөлдөөн өндөр — «Нягт» бүлгийн хороодын ихэнхээс олон/);
  const calm = whyLine("low_competition", 16, { ...base, same_category: 9 }, "Кофе шоп", false);
  assert.doesNotMatch(calm, /өрсөлдөөн өндөр|харьцангуй их/);
});

test("real data: top-10 warnings per business match the agreed table (B: 5 / 4 / 4 / 7)", () => {
  const model = readJson<KhorooModel>("data/khoroo_model.json");
  const expected: Record<string, number> = { coffee: 5, restaurant: 4, retail: 4, office_service: 7 };
  for (const [biz, n] of Object.entries(expected)) {
    const rows = buildKhorooFacts(ctx, model, biz);
    const t = competitionThresholds(rows);
    const top = rows.map((f) => ({ f, fit: computeFit(khorooFitValues(f), startWeights(biz)) }))
      .filter((x) => x.fit.total != null).sort((a, b) => b.fit.total! - a.fit.total! || a.f.id.localeCompare(b.f.id)).slice(0, 10);
    assert.equal(top.filter((x) => isCrowded(x.f, t)).length, n, biz);
  }
  // the old rule's false alarm: 9 cafés in a city-centre khoroo is not "high"
  const coffee = buildKhorooFacts(ctx, model, "coffee");
  assert.equal(isCrowded(coffee.find((f) => f.id === "BGD-17")!, competitionThresholds(coffee)), false);
});

test("AI report badge does not show model id or 'metadata'", () => {
  const src = readFileSync(new URL("../components/ReportPanel.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(src, /\{data\.model\}|metadata/);
});

test("list no longer uses the unexplained colour bar", () => {
  const src = readFileSync(new URL("../components/PlaceList.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(src, /FitBar/);
});
