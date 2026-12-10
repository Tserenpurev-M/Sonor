// Багийн «Байршил өгөгдлийн судалгаа» хүснэгтээс авсан 3 дүрэм:
//  1. Тоо бүр өгөгдлийн төлөвтэй (Эхийн баримт / Загварчилсан / Газар дээр хэмжсэн / Таамаг / Дутуу).
//  2. Шаардлагатай урсгалын тооцоолуур (дундаж худалдан авалт → гүйлгээ → хүний урсгал).
//  3. Нотолгоо дутвал нийт оноо гаргахгүй.
import { test } from "node:test";
import assert from "node:assert/strict";
import { START_WEIGHTS, computeFit } from "../lib/fit.ts";
import { STATUS_LABEL, factStatus } from "../lib/dataStatus.ts";
import { breakEven } from "../lib/breakeven.ts";

// ── 3. Нотолгооны босго ──────────────────────────────────────────────
test("score is withheld when more than half of the chosen weight has no data", () => {
  // similar 3 + activity 3 = 6 жин өгөгдөлгүй, density 2 л байна → 2/8 нотолгоотой
  const f = computeFit({ similar: null, activity: null, density: 80 }, START_WEIGHTS);
  assert.equal(f.total, null);
  assert.equal(f.insufficient, true);
});

test("score is still given when at least half of the chosen weight has data", () => {
  const f = computeFit({ similar: 60, activity: null, density: 80 }, START_WEIGHTS); // 5/8 нотолгоотой
  assert.equal(f.insufficient, false);
  assert.equal(f.total, Math.round((3 * 60 + 2 * 80) / 5));
});

test("a user who chose only one criterion still gets a score (few criteria is not missing evidence)", () => {
  const w = { similar: 0, activity: 0, density: 3, bus_access: 0, low_competition: 0, budget: 0 } as const;
  const f = computeFit({ similar: 50, activity: 50, density: 70, bus_access: 50 }, w);
  assert.equal(f.total, 70);
  assert.equal(f.insufficient, false);
});

// ── 1. Өгөгдлийн төлөв ───────────────────────────────────────────────
test("every fact carries a status; null value is always 'missing', never 0", () => {
  assert.equal(factStatus("households", null).status, "missing");
  assert.equal(factStatus("density", null).status, "missing");
  assert.equal(STATUS_LABEL.missing, "Дутуу");
});

test("NSO counts are source facts with year and link; density and the model are modeled", () => {
  const h = factStatus("households", 1564);
  assert.equal(h.status, "source");
  assert.match(h.source, /ҮСХ/);
  assert.match(h.as_of, /2025/);
  assert.match(h.url ?? "", /^https:\/\//);
  assert.equal(factStatus("density", 5000).status, "modeled"); // ҮСХ өрх ÷ албан бус хилийн талбай
  assert.equal(factStatus("similar", 40).status, "modeled");   // logistic regression
});

test("OpenStreetMap counts are source facts but marked incomplete", () => {
  const s = factStatus("bus_access", 55);
  assert.equal(s.status, "source");
  assert.match(s.source, /OpenStreetMap/);
  assert.match(s.note ?? "", /бүрэн биш/);
});

test("nothing is labelled as measured on the ground until the team counts it", () => {
  for (const k of ["households", "population", "density", "activity", "similar", "low_competition", "bus_access", "budget"] as const) {
    assert.notEqual(factStatus(k, 1).status, "measured", k);
  }
});

// ── 2. Шаардлагатай урсгалын тооцоолуур ──────────────────────────────
test("break-even: exact multiple needs exactly that many sales (fixes the sheet's INT()+1 off-by-one)", () => {
  const r = breakEven({ ticket: 10_000, targetDaily: 10_000_000, conversionPct: 5 })!;
  assert.equal(r.transactions, 1000);
  assert.equal(r.footTraffic, 20_000);
});

test("break-even rounds sales and foot traffic up, and reports the resulting day and 30-day sales", () => {
  const r = breakEven({ ticket: 12_000, targetDaily: 1_000_000, conversionPct: 3 })!;
  assert.equal(r.transactions, 84);            // 83.3 → 84
  assert.equal(r.footTraffic, 2800);           // 84 / 0.03 = 2800
  assert.equal(r.daily, 84 * 12_000);
  assert.equal(r.monthly, 30 * 84 * 12_000);
});

test("break-even returns null for empty or impossible inputs instead of a misleading number", () => {
  assert.equal(breakEven({ ticket: 0, targetDaily: 1_000_000, conversionPct: 3 }), null);
  assert.equal(breakEven({ ticket: 10_000, targetDaily: 0, conversionPct: 3 }), null);
  assert.equal(breakEven({ ticket: 10_000, targetDaily: 1_000_000, conversionPct: 0 }), null);
  assert.equal(breakEven({ ticket: 10_000, targetDaily: 1_000_000, conversionPct: 120 }), null);
  assert.equal(breakEven({ ticket: NaN, targetDaily: 1_000_000, conversionPct: 3 }), null);
});
