// Claude + ChatGPT аудит (2026-12-14, 2-р ээлж).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ctx, readJson } from "./helpers.ts";
import { buildKhorooFacts, type KhorooModel } from "../lib/khorooFacts.ts";
import { computeFit, khorooFitValues, startWeights, type FitKey, type KhorooFacts, type Weight } from "../lib/fit.ts";
import { competitionThresholds, isCrowded } from "../lib/why.ts";
import { GAP_WEIGHTS, gapEligible, modeAvailable } from "../lib/modes.ts";
import { ALL_SOURCES, UNAVAILABLE_INDICATORS } from "../lib/sources.ts";
import { getBusinessType } from "../lib/businessTypes.ts";

const model = readJson<KhorooModel>("data/khoroo_model.json");
const top10 = (rows: KhorooFacts[], w: Record<FitKey, Weight>, keep: (f: KhorooFacts) => boolean = () => true) =>
  rows.map((f) => ({ f, fit: computeFit(khorooFitValues(f), w) }))
    .filter((x) => x.fit.total != null && keep(x.f))
    .sort((a, b) => b.fit.total! - a.fit.total! || a.f.id.localeCompare(b.f.id)).slice(0, 10).map((x) => x.f);

test("'low competition' mode gives a genuinely different list with no crowded places", () => {
  for (const biz of ["coffee", "restaurant", "office_service"]) {
    const rows = buildKhorooFacts(ctx, model, biz);
    const t = competitionThresholds(rows);
    const cluster = new Set(top10(rows, startWeights(biz)).map((f) => f.id));
    const gap = top10(rows, GAP_WEIGHTS, (f) => gapEligible(f, t));
    assert.equal(gap.length, 10, biz);
    assert.ok(gap.every((f) => isCrowded(f, t) !== true), `${biz}: crowded place in gap list`);
    assert.ok(gap.filter((f) => !cluster.has(f.id)).length >= 4, `${biz}: gap list barely differs`);
  }
  const coffee = buildKhorooFacts(ctx, model, "coffee");
  const gapIds = top10(coffee, GAP_WEIGHTS, (f) => gapEligible(f, competitionThresholds(coffee))).map((f) => f.id);
  assert.ok(gapIds.some((id) => id.startsWith("SKHD")), "coffee gap list should surface Songinokhairkhan");
});

test("'Other' has no competition data → no mode switch, and no 'similar businesses' reason", () => {
  assert.equal(modeAvailable(getBusinessType("other")?.sameCategoryKinds), false);
  assert.equal(modeAvailable(getBusinessType("coffee")?.sameCategoryKinds), true);
  assert.equal(startWeights("other").similar, 0);
  const f = buildKhorooFacts(ctx, model, "other")[0];
  assert.ok(!computeFit(khorooFitValues(f), startWeights("other")).parts.some((p) => p.key === "similar"));
});

test("sources list WorldPop (CC BY 4.0) and every source has a one-line plain summary", () => {
  const wp = ALL_SOURCES.find((s) => s.layer === "worldpop");
  assert.ok(wp && wp.license === "CC BY 4.0" && /WorldPop/.test(wp.source_name ?? ""));
  for (const s of ALL_SOURCES) assert.ok(s.summary.length > 5 && !/verification query|audit:|Cloudflare/.test(s.summary), s.layer);
  assert.ok(!UNAVAILABLE_INDICATORS.some((x) => /Радиус/.test(x)), "radius population exists now (WorldPop)");
});

test("copy no longer over-promises or contradicts", () => {
  const landing = readFileSync(new URL("../components/Landing.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(landing, /идэвхтэй зарыг шууд үзнэ/);
  const method = readFileSync(new URL("../components/MethodDialog.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(method, /дэлгэрэнгүй дээр харагдана/);
  const header = readFileSync(new URL("../components/Header.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(header, /Эх сурвалж</);
});

test("zone tags describe the cluster, not a place: Songinokhairkhan is never called 'city centre'", async () => {
  const { ZONE_LABEL, ZONE_HELP } = await import("../lib/fit.ts");
  const names = Object.values(ZONE_LABEL).join(" ");
  assert.doesNotMatch(names, /Хотын төв|Гэр хороолол|орон сууц/i);
  const zones = (model as unknown as { zones: Record<string, { n: number }> }).zones;
  for (const [z, info] of Object.entries(zones)) assert.match(ZONE_HELP[z as keyof typeof ZONE_HELP], new RegExp(`\\(${info.n} хороо\\)`), z);
});
