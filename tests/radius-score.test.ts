// 2026-12-10: оноо хорооны ХИЛ биш, хорооны гол цэгээс 1 КМ ТОЙРГООР (pipeline/model.py).
// PO туршилт: хотын төвийн жижиг хороонд хил дотор кофе шоп 0 → «өрсөлдөөн бага» → жагсаалтын эхэнд гардаг байв,
// харин «Ойр орчим» 1 км дотор 14 гэж харуулдаг байв.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ctx, readJson } from "./helpers.ts";
import { buildKhorooFacts, modelSummary, type KhorooModel } from "../lib/khorooFacts.ts";
import { computeFit, khorooFitValues, startWeights } from "../lib/fit.ts";
import { analyzeLocation } from "../lib/analysis.ts";
import { pointInGeometry } from "../lib/geo.ts";
import { whyLine } from "../lib/why.ts";

const model = readJson<KhorooModel>("data/khoroo_model.json");
const facts = buildKhorooFacts(ctx, model, "coffee");

test("every khoroo has an anchor point inside its own boundary (where most people live)", () => {
  for (const f of facts) {
    const k = ctx.khorooById.get(f.id)!;
    assert.ok(f.anchor, f.id);
    if (f.anchor.how === "worldpop") assert.ok(pointInGeometry(f.anchor.lng, f.anchor.lat, k.geometry), f.id);
  }
});

test("score inputs equal what the detail view shows at the anchor with 1 km — no contradiction", () => {
  for (const f of facts.filter((_, i) => i % 17 === 0)) {
    const a = analyzeLocation(ctx, { lat: f.anchor.lat, lng: f.anchor.lng, khorooId: f.id }, 1000, "coffee", 5);
    assert.equal(a.poi.same_category!.count, f.same_category, `${f.id} same`);
    assert.equal(a.poi.by_category.bus_stop, f.bus_stops, `${f.id} bus`);
    assert.ok(Math.abs((a.radius_population.value ?? 0) - (f.people_1km ?? 0)) <= 2, `${f.id} people`);
  }
});

test("top-10 coffee places all have coffee shops within 1 km (no 'empty because the boundary is tiny')", () => {
  const top = facts.map((f) => ({ f, t: computeFit(khorooFitValues(f), startWeights("coffee")).total }))
    .filter((x) => x.t != null).sort((a, b) => b.t! - a.t!).slice(0, 10);
  for (const { f } of top) assert.ok((f.same_category ?? 0) > 0, `${f.id}: ${f.same_category}`);
});

test("people within 1 km drives the density indicator (not households ÷ unofficial area)", () => {
  for (const f of facts) {
    assert.equal(typeof f.people_1km, "number", f.id);
    assert.ok(f.pct.density != null && f.pct.density >= 0 && f.pct.density <= 100, f.id);
  }
  const sk = facts.find((x) => x.id === "SKHD-21")!; // 820 км² сийрэг хороо
  assert.ok(sk.pct.density! <= 10, `SKHD-21 density pct ${sk.pct.density}`);
  const office = buildKhorooFacts(ctx, model, "office_service").find((x) => x.id === "SKHD-21")!;
  assert.ok(computeFit(khorooFitValues(office), startWeights("office_service")).total! < 40);
});

test("model is validated with district-held-out CV and also reports the random-split AUC", () => {
  for (const b of ["coffee", "restaurant", "retail", "office_service", "other"]) {
    const cv = model.models[b].cv;
    assert.equal(cv.split, "district", b);
    assert.equal(typeof cv.auc_random_5fold, "number", b);
    assert.equal(modelSummary(model, b).usable, cv.auc >= 0.7, b);
  }
});

test("why-lines name the 1 km scope around the khoroo's main spot", () => {
  const f = facts.find((x) => x.id === "BGD-33")!;
  for (const k of ["activity", "low_competition", "bus_access", "density"] as const) {
    assert.match(whyLine(k, f.pct[k] ?? 50, f, "Кофе шоп"), /1 км/, k);
  }
  assert.match(whyLine("low_competition", 50, f, "Кофе шоп"), new RegExp(`кофе шоп ${f.same_category}`));
});

test("competition line says plainly whether competition is high or low, with the share of shops", () => {
  const f = { ...facts.find((x) => x.id === "BGD-16")!, same_category: 28, other_commerce: 339 };
  const high = whyLine("low_competition", 16, f, "Кофе шоп");
  assert.match(high, /өрсөлдөөн харьцангуй их/);
  assert.match(high, /8%/); // 28 / (28 + 339) ≈ 7.6%
  assert.match(whyLine("low_competition", 80, f, "Кофе шоп"), /өрсөлдөөн харьцангуй бага/);
  assert.doesNotMatch(high, /эзлэх хувиар 204 хорооноос/);
});
