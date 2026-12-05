// Хэрэглэгчид харагдах текстэд техник үг гарахгүй байх ёстой (UX шаардлага).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { scoreAll } from "../lib/scoring.ts";
import { BUSINESS_TYPES, SEGMENTS } from "../lib/businessTypes.ts";
import { metricQuestion, metricSentence } from "../lib/explain.ts";
import { mockReport } from "../lib/report.ts";
import type { KhorooData } from "../lib/types.ts";

const data: KhorooData = JSON.parse(readFileSync(new URL("../data/khoroo.json", import.meta.url), "utf8"));
const JARGON = /percentile|индекс|нягтрал|\bжин\b|POI|proxy|ANTHROPIC|өгөгдөл|\/ ?км²|undefined|NaN|null/i;

test("explanations and mock reports contain no jargon", () => {
  for (const bt of BUSINESS_TYPES) for (const seg of SEGMENTS) {
    const c = { businessType: bt.id, budget: 4e6, areaM2: 60, segment: seg.id };
    const scored = scoreAll(data.khoroos, c);
    for (const s of [scored[0], scored[100], scored.at(-1)!]) {
      for (const m of s.metrics) {
        for (const t of [metricQuestion(m.key, seg.id), metricSentence(m, seg.id), m.rawLabel, m.label]) {
          assert.doesNotMatch(t, JARGON, `${bt.id}/${seg.id}/${m.key}: ${t}`);
        }
      }
      const r = mockReport(s, scored.length, c);
      const text = [...r.strengths, ...r.weaknesses, ...r.opportunities, ...r.threats, r.recommendation].join(" ");
      assert.doesNotMatch(text, JARGON, text);
    }
  }
});

test("percent sentences stay within 1..99", () => {
  for (let n = 0; n <= 100; n++) {
    const t = metricSentence({ key: "foot_traffic", normalized: n }, "office");
    const m = t.match(/(\d+) хув/);
    if (m) assert.ok(+m[1] >= 1 && +m[1] <= 99, t);
  }
});
