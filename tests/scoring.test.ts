// Ажиллуулах: npm test   (node --test, TypeScript type stripping)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DEFAULT_WEIGHTS, percentileRanks, scoreAll } from "../lib/scoring.ts";
import { BUSINESS_TYPES } from "../lib/businessTypes.ts";
import type { KhorooData } from "../lib/types.ts";

const data: KhorooData = JSON.parse(readFileSync(new URL("../data/khoroo.json", import.meta.url), "utf8"));

test("weights sum to 1", () => {
  const s = Object.values(DEFAULT_WEIGHTS).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(s - 1) < 1e-9);
});

test("percentileRanks: nulls stay null, ties share rank", () => {
  assert.deepEqual(percentileRanks([5, null, 1, 5]), [75, null, 0, 75]);
});

test("every business type scores all khoroos in 0..100, deterministic", () => {
  for (const bt of BUSINESS_TYPES) {
    const c = { businessType: bt.id, budget: 4e6, areaM2: 60, segment: "office" as const };
    const a = scoreAll(data.khoroos, c);
    const b = scoreAll(data.khoroos, c);
    assert.equal(a.length, data.khoroos.length);
    assert.deepEqual(a.map((x) => x.khoroo.id), b.map((x) => x.khoroo.id));
    for (const s of a) {
      assert.ok(s.score >= 0 && s.score <= 100, `${s.khoroo.id} ${s.score}`);
      const effSum = s.metrics.reduce((t, m) => t + m.effectiveWeight, 0);
      assert.ok(Math.abs(effSum - 1) < 1e-9, "effective weights renormalize to 1");
    }
    assert.equal(a[0].rank, 1);
  }
});

test("missing rent is reported, not treated as cheap", () => {
  const k = structuredClone(data.khoroos.slice(0, 3));
  k[0].rent = { median_m2: 30000, count: 5, level: "khoroo" };
  k[1].rent = { median_m2: 60000, count: 5, level: "khoroo" };
  k[2].rent = { median_m2: null, count: 0, level: null };
  const r = scoreAll(k, { businessType: "coffee", budget: 2e6, areaM2: 50, segment: "student" });
  const by = Object.fromEntries(r.map((x) => [x.khoroo.id, x]));
  assert.equal(by[k[0].id].metrics.find((m) => m.key === "rent")!.normalized, 100);
  assert.equal(by[k[1].id].overBudget, true);   // 60000*50 = 3M > 2M
  assert.equal(by[k[0].id].overBudget, false);
  assert.equal(by[k[2].id].overBudget, null);
  assert.ok(by[k[2].id].missing.includes("rent"));
});
