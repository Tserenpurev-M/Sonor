// A. Хүн ам, өрх  +  B. POI өгөгдөл  (npm test)
import { test } from "node:test";
import assert from "node:assert/strict";
import { ctx, rawKhoroo, rawPois, sha256 } from "./helpers.ts";
import { POPULATION_SOURCE, POI_SOURCE, RENTAL_SOURCE } from "../lib/sources.ts";
import { haversineMeters } from "../lib/geo.ts";
import { khorooPoiCount, loadKhoroos } from "../lib/analysis.ts";
import { POI_KINDS } from "../lib/types.ts";

// Audit-ын SHA-256 (shared-evaluation/{boundary,poi}-verification/metadata/source_manifest.json)
test("data files are byte-identical to the audited exports", () => {
  assert.equal(sha256("data/khoroo.json"), "dd1c4384c1fa0f2ae875bb5afc98250047e1ddd66638417e5de8cd4c4443cfd6");
  assert.equal(sha256("data/poi_points.json"), "addd11ebc6fc609aa363c95f06c356e9c7f4ea582eb3a3230eec8ad890b3a67c");
  assert.equal(sha256("data/khoroo_boundaries.json"), "bb2bc6608e5ff562e2eb97d0a37703bf995edcfd9e20f9058733c5b16f32f4d9");
});

test("population: exactly 204 khoroo records, all with population and households", () => {
  assert.equal(ctx.khoroos.length, 204);
  assert.equal(new Set(ctx.khoroos.map((k) => k.id)).size, 204);
  for (const k of ctx.khoroos) {
    assert.ok(Number.isInteger(k.population) && k.population! > 0, `${k.id} population ${k.population}`);
    assert.ok(Number.isInteger(k.households) && k.households! > 0, `${k.id} households ${k.households}`);
  }
});

test("population: citywide totals 1,673,279 people and 490,501 households", () => {
  assert.equal(ctx.khoroos.reduce((s, k) => s + k.population!, 0), 1_673_279);
  assert.equal(ctx.khoroos.reduce((s, k) => s + k.households!, 0), 490_501);
});

test("population: missing values stay null, never zero-filled", () => {
  const raw = structuredClone(rawKhoroo);
  raw.khoroos[0].population = null;
  raw.khoroos[1].households = null;
  delete (raw.khoroos[2] as Record<string, unknown>).population;
  const ks = loadKhoroos(raw);
  assert.equal(ks[0].population, null);
  assert.equal(ks[1].households, null);
  assert.equal(ks[2].population, null);
});

test("population: source metadata = NSO 2025 tables, verified, original retrieval unknown", () => {
  assert.equal(POPULATION_SOURCE.verification_status, "verified");
  assert.match(POPULATION_SOURCE.source_version!, /DT_NSO_0300_004V5/);
  assert.match(POPULATION_SOURCE.source_version!, /DT_NSO_0300_006V5/);
  assert.equal(POPULATION_SOURCE.data_period?.label, "2025 он (жилийн)");
  assert.equal(POPULATION_SOURCE.retrieved_at, null, "original CSV retrieval event is not verified — must not be invented");
  assert.ok(POPULATION_SOURCE.limitations.some((l) => /2020–2024/.test(l)), "revised 2020–2024 series disclosed");
  assert.ok(POPULATION_SOURCE.limitations.some((l) => /дэмжээгүй/.test(l)), "no NSO endorsement disclosed");
});

test("POI: all 7,407 actual records loaded with OSM ids; none dropped or merged", () => {
  assert.equal(ctx.pois.length, 7407);
  assert.equal(ctx.pois.length, rawPois.length);
  assert.equal(new Set(ctx.pois.map((p) => p.record_id)).size, 7407);
  assert.ok(ctx.pois.every((p) => /^osm:(node|way|relation):\d+$/.test(p.record_id)));
  assert.ok(ctx.pois.every((p) => POI_KINDS.includes(p.category)), "only the 11 existing categories");
  const counts = Object.fromEntries(POI_KINDS.map((k) => [k, ctx.pois.filter((p) => p.category === k).length]));
  assert.deepEqual(counts, {
    bus_stop: 719, cafe: 221, grocery: 3705, hospital: 292, mall: 100, office: 576,
    restaurant: 792, salon: 172, school: 388, tourism: 362, university: 80,
  });
});

test("POI: 617 unnamed records preserved with name=null (no invented names)", () => {
  const unnamed = ctx.pois.filter((p) => p.name_quality === "missing");
  assert.equal(unnamed.length, 617);
  assert.ok(unnamed.every((p) => p.name === null));
});

test("POI: two multi-polygon records are ambiguous, not assigned to one khoroo", () => {
  const amb = ctx.pois.filter((p) => p.location_assignment.status === "ambiguous_boundary");
  assert.deepEqual(amb.map((p) => p.record_id).sort(), ["osm:node:2738984898", "osm:node:4907716650"]);
  for (const p of amb) {
    assert.deepEqual(p.location_assignment.candidate_khoroo_ids, ["BZD-20", "BZD-33"]);
    assert.equal(p.location_assignment.analysis_khoroo_id, null);
    assert.equal(p.legacy_khoroo_id, "BZD-20", "legacy value kept for reference only");
  }
  assert.equal(ctx.pois.filter((p) => p.location_assignment.status === "provisional_unique").length, 7405);
  // Хорооны тоололд аль ч хороонд нэмэгдэхгүй (хуучин pipeline BZD-20-д оноосон байсан)
  const legacy20 = rawPois.filter((p) => p.khoroo_id === "BZD-20").length;
  assert.equal(khorooPoiCount(ctx.pois, "BZD-20"), legacy20 - 2);
  const legacy33 = rawPois.filter((p) => p.khoroo_id === "BZD-33").length;
  assert.equal(khorooPoiCount(ctx.pois, "BZD-33"), legacy33);
});

// Audit (poi-verification) 483 хос гэж тайлагнасан; түүний grid хайлт уртрагийн нүдийг цэг бүрийн өргөргөөр
// өөрөөр тооцдог тул зарим хосыг алгасдаг. Бүрэн (brute-force haversine) тооллогоор 921 хос — Python-оор ч давтан шалгасан.
test("POI: close-distance candidate pairs are kept, not deduplicated (6 exact pairs, 921 nonzero pairs within 10 m)", () => {
  const byCoord = new Map<string, number>();
  for (const p of ctx.pois) byCoord.set(`${p.lat},${p.lng}`, (byCoord.get(`${p.lat},${p.lng}`) ?? 0) + 1);
  assert.equal([...byCoord.values()].filter((n) => n === 2).length, 6);
  const sorted = [...ctx.pois].sort((a, b) => a.lat - b.lat);
  let near = 0;
  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length && sorted[j].lat - sorted[i].lat < 0.0001; j++) {
      const d = haversineMeters(sorted[i].lat, sorted[i].lng, sorted[j].lat, sorted[j].lng);
      if (d > 0 && d <= 10) near++;
    }
  }
  assert.equal(near, 921);
  assert.ok(near >= 483, "at least the audit-reported 483 pairs remain");
});

test("rental and footfall are not_available; POI is conditional and not footfall", () => {
  assert.equal(RENTAL_SOURCE.verification_status, "not_available");
  assert.equal(POI_SOURCE.verification_status, "conditional");
  assert.equal(POI_SOURCE.retrieved_at, null);
  assert.ok(POI_SOURCE.limitations.some((l) => /бүрэн жагсаалт биш/.test(l)));
  assert.ok(POI_SOURCE.limitations.some((l) => /хүний урсгал/.test(l)), "POI count is not footfall");
});
