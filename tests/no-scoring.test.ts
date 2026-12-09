// AC-01..03 (2026-12-09-нд шинэчилсэн): ХУУЧИН proxy-оноо (хүний урсгалын таамаг, synthetic түрээс, нууц жин) эргэж
// ороогүй эсэх. Шинэ ил тод оноо (lib/fit.ts) клиент талд хэрэглэгчийн жингээр бодогдож, задаргаатай харагдана —
// /api/location хариунд оноо, эрэмбэ байхгүй хэвээр (tests/fit.test.ts шалгана).
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { CENTER_POINT, ctx } from "./helpers.ts";
import { analyzeLocation } from "../lib/analysis.ts";

const root = new URL("../", import.meta.url).pathname;
const walk = (d: string): string[] =>
  readdirSync(d).flatMap((n) => (statSync(`${d}/${n}`).isDirectory() ? walk(`${d}/${n}`) : [`${d}/${n}`]));
const sources = ["app", "components", "lib"].flatMap((d) => walk(`${root}${d}`)).filter((f) => /\.(ts|tsx)$/.test(f));

test("old proxy scoring modules stay removed", () => {
  for (const f of ["lib/scoring.ts", "lib/explain.ts", "components/RankedList.tsx", "components/CriteriaForm.tsx", "components/KhorooDetail.tsx", "components/CompareTable.tsx"]) {
    assert.equal(existsSync(`${root}${f}`), false, f);
  }
});

test("no source file references the old proxy score logic (footfall proxy, synthetic rent, hidden weights)", () => {
  const banned = /scoreAll|percentileRanks|DEFAULT_WEIGHTS|\btier\b|TIER_COLOR|VERDICT|\brank\b|top10|Шилдэг 10|хамгийн тохиромжтой 10|Тохиромж муу|"Тохиромжтой"|metricSentence|foot_traffic\.|\.rent\.|median_m2/;
  for (const f of sources) {
    const text = readFileSync(f, "utf8");
    // хамгаалалтын regex, prompt-ийн хоригийн текстийг алгасна (тэд «хориотой» гэж л дурддаг)
    if (f.endsWith("lib/report.ts")) continue;
    assert.doesNotMatch(text, banned, f);
  }
});

test("location API payload has no score/rank/tier fields", () => {
  const a = analyzeLocation(ctx, CENTER_POINT, 1000, "coffee");
  const keys = new Set<string>();
  const visit = (o: unknown) => {
    if (Array.isArray(o)) o.forEach(visit);
    else if (o && typeof o === "object") for (const [k, v] of Object.entries(o)) { keys.add(k); visit(v); }
  };
  visit(a);
  for (const k of ["score", "rank", "tier", "weight", "verdict", "suitability", "foot_traffic", "rent"]) assert.ok(!keys.has(k), k);
  assert.ok(keys.has("rental") && a.rental.status === "not_available");
});

test("tile URL follows the OSM tile policy host and attribution is present", () => {
  const map = readFileSync(`${root}components/KhorooMap.tsx`, "utf8");
  assert.match(map, /https:\/\/tile\.openstreetmap\.org\/\{z\}\/\{x\}\/\{y\}\.png/);
  assert.doesNotMatch(map, /\{s\}\.tile\.openstreetmap/);
  assert.match(map, /openstreetmap\.org\/copyright/);
});
