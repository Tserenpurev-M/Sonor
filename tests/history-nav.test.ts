// «AI тайлбар» дээр дарахад эхний нүүр рүү үсэрдэг алдаа (12-16): #ai-report холбоос state=null түүх үүсгэж,
// popstate-ийн уншигч түүнийг «0-р түвшин = эхлэл» гэж ойлгодог байв.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sonorLevel } from "../lib/historyNav.ts";

test("апп-ын бус түүхийн мөр (hash холбоос, state=null) түвшин биш — эхлэл рүү буцаахгүй", () => {
  assert.equal(sonorLevel(null), null);
  assert.equal(sonorLevel({}), null);
  assert.equal(sonorLevel({ __NA: true }), null);
  assert.equal(sonorLevel({ sonor: "2" }), null);
});

test("апп-ын түүхийн мөр түвшнээ буцаана", () => {
  assert.equal(sonorLevel({ sonor: 0 }), 0);
  assert.equal(sonorLevel({ sonor: 2, __NA: true }), 2);
});

test("газрын дэлгэрэнгүйд hash холбоос (<a href=\"#...\">) байхгүй — түүх эвдэхгүй", () => {
  for (const f of ["components/PlaceDetail.tsx", "components/Explorer.tsx", "components/ReportPanel.tsx"]) {
    const src = readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
    assert.ok(!/href="#/.test(src), f);
  }
});
