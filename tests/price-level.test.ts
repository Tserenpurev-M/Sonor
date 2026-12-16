// Үнийн түвшин + барилгын өгөгдлөөс худалдан авах чадвар (бизнес эрхлэгчийн санал 12-16: Go to market vs Зайсан).
import { test } from "node:test";
import assert from "node:assert/strict";
import { ctx, readJson } from "./helpers.ts";
import { buildKhorooFacts, type KhorooModel, type LivingData } from "../lib/khorooFacts.ts";
import { computeFit, khorooFitValues, startWeights, type KhorooFacts } from "../lib/fit.ts";
import { GER_WARN_SHARE, gerWarning, priceWeights, withPriceLevel, type PriceLevel } from "../lib/priceLevel.ts";
import { GAP_WEIGHTS } from "../lib/modes.ts";

const model = readJson<KhorooModel>("data/khoroo_model.json");
const living = readJson<LivingData>("data/khoroo_living.json");
const GO_TO_MARKET = "SBD-11", ZAISAN = "KHUD-11";

const rankOf = (rows: KhorooFacts[], biz: string, level: PriceLevel | null, id: string) => {
  const w = level ? withPriceLevel(startWeights(biz), level) : startWeights(biz);
  const sorted = rows.map((f) => ({ id: f.id, t: computeFit(khorooFitValues(f), w).total ?? -1 })).sort((a, b) => b.t - a.t);
  return sorted.findIndex((x) => x.id === id) + 1;
};

test("үнийн түвшин бүрийн жин: хямд → хямд үнэд тохирох хороолол, дунд/өндөр → худалдан авах чадвар", () => {
  assert.deepEqual(priceWeights("low"), { spending: 0, value_market: 2 });
  assert.deepEqual(priceWeights("mid"), { spending: 1, value_market: 0 });
  assert.deepEqual(priceWeights("high"), { spending: 3, value_market: 0 });
  // Хэрэглэгчийн бусад жинг өөрчлөхгүй, горимын жинд ч үйлчилнэ
  const w = withPriceLevel({ ...GAP_WEIGHTS }, "high");
  assert.equal(w.density, GAP_WEIGHTS.density);
  assert.equal(w.spending, 3);
});

test("барилгын өгөгдөл: Go to market-д гэр хорооллын байшин Зайсангаас олон, хувь нь хоорондоо урвуу", () => {
  const rows = buildKhorooFacts(ctx, model, "restaurant", living);
  const g = rows.find((f) => f.id === GO_TO_MARKET)!, z = rows.find((f) => f.id === ZAISAN)!;
  assert.ok(g.ger_share! > 0.15 && z.ger_share! < 0.05, `${g.ger_share} / ${z.ger_share}`);
  assert.ok(z.pct.spending! > g.pct.spending!);
  for (const f of rows) if (f.pct.spending != null) assert.equal(f.pct.value_market, 100 - f.pct.spending);
});

test("ресторан: өндөр үнэ Зайсанг дээшлүүлж Go to market-ийг доошлуулна, хямд эсрэгээр", () => {
  const rows = buildKhorooFacts(ctx, model, "restaurant", living);
  const base = { g: rankOf(rows, "restaurant", null, GO_TO_MARKET), z: rankOf(rows, "restaurant", null, ZAISAN) };
  const high = { g: rankOf(rows, "restaurant", "high", GO_TO_MARKET), z: rankOf(rows, "restaurant", "high", ZAISAN) };
  const low = { g: rankOf(rows, "restaurant", "low", GO_TO_MARKET), z: rankOf(rows, "restaurant", "low", ZAISAN) };
  assert.ok(high.z < base.z && high.g > base.g, JSON.stringify({ base, high }));
  assert.ok(low.z > base.z && low.g < base.g, JSON.stringify({ base, low }));
});

test("барилгын мэдээлэлгүй хороо: үзүүлэлт «мэдээлэл алга» (null), нийт оноо бусдаараа гарна", () => {
  const rows = buildKhorooFacts(ctx, model, "coffee", living);
  const none = rows.filter((f) => f.ger_share == null);
  assert.ok(none.length > 0 && none.length <= 12);
  const f = none.find((x) => x.pct.density != null)!;
  const fit = computeFit(khorooFitValues(f), withPriceLevel(startWeights("coffee"), "high"));
  assert.ok(fit.missing.includes("spending"));
  assert.notEqual(fit.total, null);
});

test("барилгын өгөгдөл өгөөгүй бол (хуучин дуудлага) шинэ үзүүлэлт null", () => {
  const f = buildKhorooFacts(ctx, model, "coffee").find((x) => x.id === ZAISAN)!;
  assert.equal(f.ger_share, null);
  assert.equal(f.pct.spending, null);
});

test("анхааруулга: Go to market-д дунд/өндөр үнэд гарна, хямдад гарахгүй; Зайсанд гарахгүй", () => {
  const rows = buildKhorooFacts(ctx, model, "restaurant", living);
  const g = rows.find((f) => f.id === GO_TO_MARKET)!, z = rows.find((f) => f.id === ZAISAN)!;
  assert.equal(GER_WARN_SHARE, 0.15);
  assert.match(gerWarning(g, "mid")!, /18% нь гэр хорооллын байшин/);
  assert.ok(gerWarning(g, "high"));
  assert.equal(gerWarning(g, "low"), null);
  assert.equal(gerWarning(z, "high"), null);
});
