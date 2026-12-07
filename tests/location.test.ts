// B. Зай, радиус  ·  C. Хил, хоёрдмол оноолт  ·  D. Харьцуулалт
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { AMBIGUOUS_POINT, CENTER_POINT, ctx } from "./helpers.ts";
import { haversineMeters } from "../lib/geo.ts";
import { analyzeLocation, assignPoint, nearbyPois } from "../lib/analysis.ts";
import { compareLocations, NO_DATA, CAUTION } from "../lib/compare.ts";
import { BOUNDARY_SOURCE } from "../lib/sources.ts";

// ── Зай ──────────────────────────────────────────────────────────────────────

test("haversine: known distances within tolerance", () => {
  // 1° өргөрөг ≈ 111.195 км (дундаж радиус)
  assert.ok(Math.abs(haversineMeters(47, 107, 48, 107) - 111_195) < 50);
  // Экваторын дагуу 1° уртраг ≈ 111.195 км; 48° өргөрөгт cos(48°) дахин богино
  assert.ok(Math.abs(haversineMeters(48, 106, 48, 107) - 111_195 * Math.cos((48 * Math.PI) / 180)) < 300);
  assert.equal(haversineMeters(47.9, 106.9, 47.9, 106.9), 0);
});

test("radius filter equals brute force, sorted by distance, all within radius", () => {
  for (const r of [500, 1000, 2000]) {
    const near = nearbyPois(ctx.pois, CENTER_POINT.lat, CENTER_POINT.lng, r);
    const brute = ctx.pois.filter((p) => haversineMeters(CENTER_POINT.lat, CENTER_POINT.lng, p.lat, p.lng) <= r);
    assert.equal(near.length, brute.length, `radius ${r}`);
    assert.ok(near.every((p) => p.distance_m <= r));
    for (let i = 1; i < near.length; i++) assert.ok(near[i - 1].distance_m <= near[i].distance_m);
  }
  const a = nearbyPois(ctx.pois, CENTER_POINT.lat, CENTER_POINT.lng, 500).length;
  const b = nearbyPois(ctx.pois, CENTER_POINT.lat, CENTER_POINT.lng, 2000).length;
  assert.ok(a > 0 && b > a, "bigger radius returns more records");
});

test("analysis: verified population for a resolved khoroo; unnamed POIs kept in list", () => {
  const a = analyzeLocation(ctx, CENTER_POINT, 1000, "coffee", 10_000);
  assert.equal(a.khoroo_resolution.status, "provisional_unique");
  assert.equal(a.population.status, "verified");
  const k = ctx.khorooById.get(a.khoroo!.id)!;
  assert.equal(a.population.population, k.population);
  assert.equal(a.population.households, k.households);
  assert.ok(a.poi.unnamed > 0);
  assert.equal(a.poi.records.filter((p) => p.name === null).length, a.poi.unnamed);
  assert.deepEqual(a.poi.same_category?.kinds, ["cafe"]);
  assert.equal(a.poi.same_category?.count, a.poi.by_category.cafe);
  assert.equal(a.rental.status, "not_available");
  assert.equal(a.footfall.status, "not_available");
});

// ── Хил ──────────────────────────────────────────────────────────────────────

test("boundary: overlapping polygons give an ambiguous result with no silent assignment", () => {
  const as = assignPoint(ctx.boundaryIndex, AMBIGUOUS_POINT.lat, AMBIGUOUS_POINT.lng);
  assert.equal(as.status, "ambiguous_boundary");
  assert.ok(as.candidate_khoroo_ids.length >= 2);
  assert.equal(as.analysis_khoroo_id, null);

  const a = analyzeLocation(ctx, AMBIGUOUS_POINT, 1000, null);
  assert.equal(a.khoroo, null);
  assert.equal(a.population.status, "not_available");
  assert.equal(a.population.population, null, "no guessed value");
  assert.equal(a.population.households, null);
  assert.ok(a.population.reason);
});

test("boundary: user explicitly picks one candidate → value shown and the choice is labelled", () => {
  const cand = assignPoint(ctx.boundaryIndex, AMBIGUOUS_POINT.lat, AMBIGUOUS_POINT.lng).candidate_khoroo_ids[1];
  const a = analyzeLocation(ctx, { ...AMBIGUOUS_POINT, khorooId: cand }, 1000, null);
  assert.equal(a.khoroo_resolution.status, "user_selected_from_candidates");
  assert.equal(a.khoroo?.id, cand);
  assert.equal(a.population.population, ctx.khorooById.get(cand)!.population);
});

test("boundary: point outside every polygon is unassigned", () => {
  const a = analyzeLocation(ctx, { lat: 47.05, lng: 106.05 }, 500, null);
  assert.equal(a.khoroo_resolution.status, "unassigned");
  assert.equal(a.population.status, "not_available");
});

test("boundary: community-derived status is declared and never claimed official", () => {
  assert.equal(BOUNDARY_SOURCE.verification_status, "conditional");
  assert.match(BOUNDARY_SOURCE.source_name!, /албан бус/);
  // Эх кодын бүх текстэд «албан ёсны ... хил» гэвэл тэр өгүүлбэрт «биш» байх ёстой
  const files = walk(new URL("../components/", import.meta.url).pathname)
    .concat(walk(new URL("../lib/", import.meta.url).pathname), walk(new URL("../app/", import.meta.url).pathname))
    .filter((f) => /\.(ts|tsx)$/.test(f));
  for (const f of files) {
    const text = readFileSync(f, "utf8");
    for (const m of text.matchAll(/[^.«"\n]*албан ёсны[^.»"\n]*хил[^.»"\n]*/gi)) {
      assert.match(m[0], /биш|БИШ/, `${f}: "${m[0].trim()}"`);
    }
    assert.doesNotMatch(text, /official administrative boundar/i, f);
  }
  // UI-ийн газрын зургийн тайлбар «албан бус» гэж бичнэ
  assert.match(readFileSync(new URL("../components/KhorooMap.tsx", import.meta.url), "utf8"), /албан бус/);
});

// ── Харьцуулалт ──────────────────────────────────────────────────────────────

test("comparison: two locations shown side by side, indicators separate, no score or winner", () => {
  const a = analyzeLocation(ctx, CENTER_POINT, 1000, "coffee");
  const b = analyzeLocation(ctx, { lat: 47.92, lng: 106.86 }, 1000, "coffee");
  assert.notEqual(a.khoroo?.id, b.khoroo?.id);
  const c = compareLocations(a, b);
  const keys = c.rows.map((r) => r.key);
  for (const k of ["population", "households", "poi_total", "radius", "period", "status"]) assert.ok(keys.includes(k as never), k);
  assert.equal(c.categories.length, 11);
  assert.ok(c.cautions.includes(CAUTION));
  const text = JSON.stringify(c);
  assert.doesNotMatch(text, /оноо|score|rank|эрэмб|ялагч|winner|шилдэг|тохиромжтой|best/i);
  const pop = c.rows.find((r) => r.key === "population")!;
  assert.match(pop.note!, /^[АБ]: Илүү өндөр хүн амтай$|^Ижил утгатай$/);
});

test("comparison: missing data is represented as 'Өгөгдөл хангалтгүй', not zero", () => {
  const a = analyzeLocation(ctx, CENTER_POINT, 1000, null);
  const b = analyzeLocation(ctx, AMBIGUOUS_POINT, 1000, null);
  const c = compareLocations(a, b);
  const pop = c.rows.find((r) => r.key === "population")!;
  assert.equal(pop.b, NO_DATA);
  assert.equal(pop.note, NO_DATA);
  assert.ok(c.cautions.some((x) => /хүн амын утга алга/.test(x)));
});

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = `${dir.replace(/\/$/, "")}/${n}`;
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}
