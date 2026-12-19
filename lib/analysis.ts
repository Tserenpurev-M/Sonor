// БАЙРШЛЫН ШИНЖИЛГЭЭ — оноо, эрэмбэ, «тохиромжтой» дүгнэлт БАЙХГҮЙ.
// Зөвхөн баримт (хүн ам, өрх), нөхцөлтэй мэдээлэл (OSM цэг, албан бус хил) ба
// байхгүй үзүүлэлтийг (түрээс, хүний урсгал) тусад нь буцаана.
//
// Цэвэр функцууд: өгөгдлийг параметрээр авна (tests ба сервер хоёулаа ашиглана).

import { bboxOf, haversineMeters, inBBox, pointInGeometry, type BBox } from "./geo.ts";
import { POI_GROUP, getBusinessType, type PoiGroup } from "./businessTypes.ts";
import { radiusPopulation, type WorldPopGrid } from "./worldpop.ts";
import { ageSummary, type AgeRaw, type AgeSummary } from "./age.ts";
import { POI_KINDS, type BoundaryCollection, type Khoroo, type PoiKind, type RawKhorooData, type RawPoi } from "./types.ts";

// ── Хорооны хил ба цэгийн оноолт ─────────────────────────────────────────────

export type AssignmentStatus = "provisional_unique" | "ambiguous_boundary" | "unassigned";

export interface Assignment {
  status: AssignmentStatus;
  candidate_khoroo_ids: string[];
  /** Зөвхөн ганц полигонд орсон үед л утгатай. Давхцалтай бол null (contract §4). */
  analysis_khoroo_id: string | null;
}

export interface BoundaryIndex {
  items: { id: string; bbox: BBox; geometry: BoundaryCollection["features"][number]["geometry"] }[];
}

export function buildBoundaryIndex(fc: BoundaryCollection): BoundaryIndex {
  return { items: fc.features.map((f) => ({ id: f.properties.id, bbox: bboxOf(f.geometry), geometry: f.geometry })) };
}

/** Цэг аль хорооны полигонд орохыг тодорхойлно. Олон полигонд орвол аль нэгийг СОНГОХГҮЙ. */
export function assignPoint(idx: BoundaryIndex, lat: number, lng: number): Assignment {
  const ids = idx.items
    .filter((it) => inBBox(lng, lat, it.bbox) && pointInGeometry(lng, lat, it.geometry))
    .map((it) => it.id)
    .sort();
  if (ids.length === 1) return { status: "provisional_unique", candidate_khoroo_ids: ids, analysis_khoroo_id: ids[0] };
  if (ids.length > 1) return { status: "ambiguous_boundary", candidate_khoroo_ids: ids, analysis_khoroo_id: null };
  return { status: "unassigned", candidate_khoroo_ids: [], analysis_khoroo_id: null };
}

// ── Хорооны өгөгдөл ──────────────────────────────────────────────────────────

/** khoroo.json-оос зөвхөн MVP-д зөвшөөрөгдсөн талбаруудыг авна (хуучин оноо/proxy-г салгана). */
export function loadKhoroos(raw: RawKhorooData): Khoroo[] {
  return raw.khoroos.map((k) => ({
    id: k.id, district: k.district, khoroo: k.khoroo, name: k.name, lat: k.lat, lng: k.lng,
    population: toCount(k.population), households: toCount(k.households),
    area_km2: typeof k.area_km2 === "number" && k.area_km2 > 0 ? k.area_km2 : null, geometry: k.geometry,
  }));
}

/** Сөрөг бус бүхэл тоо эсвэл null. Хоосныг 0 болгохгүй. */
function toCount(v: unknown): number | null {
  if (typeof v !== "number" || !Number.isFinite(v) || v < 0) return null;
  return Math.round(v);
}

// ── POI бичлэг ───────────────────────────────────────────────────────────────

const OSM_TYPE: Record<string, "node" | "way" | "relation"> = { n: "node", w: "way", r: "relation" };

export interface PoiRecord {
  record_id: string;                 // osm:node:123
  source_element_type: "node" | "way" | "relation" | null;
  source_element_id: string | null;
  name: string | null;               // нэргүй бол null — нэр зохиохгүй
  name_quality: "present" | "missing";
  category: PoiKind;
  lat: number;
  lng: number;
  location_assignment: Assignment;
  legacy_khoroo_id: string | null;   // хуучин pipeline-ийн ганц оноолт (зөвхөн лавлах)
}

export function buildPoiRecords(raw: RawPoi[], idx: BoundaryIndex): PoiRecord[] {
  return raw.map((p) => {
    const m = /^([nwr])(\d+)$/.exec(p.osm ?? "");
    const type = m ? OSM_TYPE[m[1]] : null;
    const name = typeof p.name === "string" && p.name.trim() ? p.name : null;
    return {
      record_id: m ? `osm:${type}:${m[2]}` : `row:${p.osm}`,
      source_element_type: type,
      source_element_id: m ? m[2] : null,
      name,
      name_quality: name ? "present" : "missing",
      category: p.kind,
      lat: p.lat,
      lng: p.lng,
      location_assignment: assignPoint(idx, p.lat, p.lng),
      legacy_khoroo_id: p.khoroo_id ?? null,
    };
  });
}

/** Хорооны POI тоо — зөвхөн тухайн хороонд ГАНЦААРАА орсон цэгүүд. Давхцалтай цэгийг аль ч хороонд нэмэхгүй. */
export function khorooPoiCount(records: PoiRecord[], khorooId: string): number {
  return records.filter((r) => r.location_assignment.analysis_khoroo_id === khorooId).length;
}

// ── Радиус хайлт ─────────────────────────────────────────────────────────────

export const RADII = [500, 1000, 2000] as const;
export type Radius = (typeof RADII)[number];
export const isRadius = (n: unknown): n is Radius => RADII.includes(n as Radius);

export interface NearbyPoi extends PoiRecord { distance_m: number }

/** Шулуун зайгаар радиус дотор байгаа бүх цэг, ойроос нь эрэмбэлсэн (зайгаар эрэмбэлэх нь чанарын эрэмбэ биш). */
export function nearbyPois(records: PoiRecord[], lat: number, lng: number, radius: number): NearbyPoi[] {
  // Хурдан шүүлтүүр: өргөргийн 1° ≈ 111.2 км
  const dLat = radius / 111_195 + 1e-6;
  const dLng = radius / (111_195 * Math.cos((lat * Math.PI) / 180)) + 1e-6;
  const out: NearbyPoi[] = [];
  for (const r of records) {
    if (Math.abs(r.lat - lat) > dLat || Math.abs(r.lng - lng) > dLng) continue;
    const d = haversineMeters(lat, lng, r.lat, r.lng);
    if (d <= radius) out.push({ ...r, distance_m: Math.round(d) });
  }
  return out.sort((a, b) => a.distance_m - b.distance_m || a.record_id.localeCompare(b.record_id));
}

// ── Байршлын шинжилгээ ───────────────────────────────────────────────────────

export interface LocationQuery {
  lat: number;
  lng: number;
  /** Хэрэглэгч хороог ӨӨРӨӨ сонгосон бол (жагсаалтаас эсвэл давхцалын нэр дэвшигчээс). */
  khorooId?: string | null;
}

export type KhorooResolution =
  | AssignmentStatus
  | "user_selected"                 // жагсаалтаас сонгосон
  | "user_selected_from_candidates"; // давхцалтай цэгт нэр дэвшигчээс сонгосон

export interface LocationAnalysis {
  point: { lat: number; lng: number };
  khoroo_resolution: {
    status: KhorooResolution;
    point_assignment: Assignment;
    candidates: { id: string; name: string }[];
  };
  khoroo: { id: string; name: string; district: string } | null;
  population: {
    status: "verified" | "not_available";
    population: number | null;
    households: number | null;
    reason: string | null;
    /** ҮСХ 2025 насны бүлэг (хорооны нийт). Өгөгдөлгүй бол null. */
    age: AgeSummary | null;
  };
  /** WorldPop 2025 — цэгээс радиус доторх хүн амын ТООЦОО (Загварчилсан, хорооны хилээс хамааралгүй). */
  radius_population: { status: "modeled" | "not_available"; value: number | null; radius_m: number };
  poi: {
    radius_m: number;
    total: number;
    by_category: Record<PoiKind, number>;
    by_group: Record<PoiGroup, number>;
    unnamed: number;
    ambiguous_assignment: number;    // радиус дотор, хорооны хувьд давхцалтай цэг
    same_category: { kinds: PoiKind[]; count: number } | null;
    records: NearbyPoi[];
    records_truncated: boolean;
  };
  rental: { status: "not_available"; records: []; excluded_from_scoring: true };
  footfall: { status: "not_available" };
}

export interface AnalysisContext {
  khoroos: Khoroo[];
  khorooById: Map<string, Khoroo>;
  boundaryIndex: BoundaryIndex;
  pois: PoiRecord[];
  worldpop: WorldPopGrid | null;
  age: AgeRaw | null;
}

export function createContext(
  raw: RawKhorooData, boundaries: BoundaryCollection, rawPois: RawPoi[],
  extra: { worldpop?: WorldPopGrid | null; age?: AgeRaw | null } = {},
): AnalysisContext {
  const khoroos = loadKhoroos(raw);
  const boundaryIndex = buildBoundaryIndex(boundaries);
  return {
    khoroos, khorooById: new Map(khoroos.map((k) => [k.id, k])), boundaryIndex, pois: buildPoiRecords(rawPois, boundaryIndex),
    worldpop: extra.worldpop ?? null, age: extra.age ?? null,
  };
}

export const MAX_RECORDS = 400;

/** Хамгийн ойрын maxRecords цэг + хязгаараас хэтэрсэн ч ижил төрлийн БҮХ цэг (газрын зураг дээр өрсөлдөгч бүгд харагдана). Зайн дараалал хадгалагдана. */
export function keepSame(near: NearbyPoi[], kinds: readonly string[], maxRecords: number): NearbyPoi[] {
  if (near.length <= maxRecords || !kinds.length) return near.slice(0, maxRecords);
  return near.filter((p, i) => i < maxRecords || kinds.includes(p.category));
}

export function analyzeLocation(
  ctx: AnalysisContext, q: LocationQuery, radius: number, businessType: string | null, maxRecords = MAX_RECORDS,
): LocationAnalysis {
  const assignment = assignPoint(ctx.boundaryIndex, q.lat, q.lng);
  const name = (id: string) => ctx.khorooById.get(id)?.name ?? id;

  let status: KhorooResolution = assignment.status;
  let khorooId: string | null = assignment.analysis_khoroo_id;
  const chosen = q.khorooId && ctx.khorooById.has(q.khorooId) ? q.khorooId : null;
  if (chosen) {
    status = assignment.candidate_khoroo_ids.includes(chosen)
      ? (assignment.status === "ambiguous_boundary" ? "user_selected_from_candidates" : "provisional_unique")
      : "user_selected";
    khorooId = chosen;
  }
  const k = khorooId ? ctx.khorooById.get(khorooId) ?? null : null;

  const age = k && ctx.age ? ageSummary(ctx.age.khoroos[k.id], ctx.age.meta.bands) : null;
  const population: LocationAnalysis["population"] = !k
    ? {
        status: "not_available", population: null, households: null, age: null,
        reason: assignment.status === "ambiguous_boundary"
          ? "Цэг хоёр ба түүнээс олон хорооны хилд давхар орж байна. Хороог сонгоно уу."
          : "Цэг аль ч хорооны хилд орохгүй байна.",
      }
    : k.population == null || k.households == null
      ? { status: "not_available", population: k.population, households: k.households, reason: "Энэ хорооны утга эх хүснэгтэд алга.", age }
      : { status: "verified", population: k.population, households: k.households, reason: null, age };
  const rp = ctx.worldpop ? radiusPopulation(ctx.worldpop, q.lat, q.lng, radius) : null;

  const near = nearbyPois(ctx.pois, q.lat, q.lng, radius);
  const by_category = Object.fromEntries(POI_KINDS.map((x) => [x, 0])) as Record<PoiKind, number>;
  const by_group: Record<PoiGroup, number> = { commerce: 0, institution: 0, mixed: 0 };
  let unnamed = 0, ambiguous = 0;
  for (const p of near) {
    by_category[p.category]++;
    by_group[POI_GROUP[p.category]]++;
    if (p.name_quality === "missing") unnamed++;
    if (p.location_assignment.status === "ambiguous_boundary") ambiguous++;
  }
  const bt = getBusinessType(businessType);
  const same = bt && bt.sameCategoryKinds.length
    ? { kinds: bt.sameCategoryKinds, count: bt.sameCategoryKinds.reduce((s, x) => s + by_category[x], 0) }
    : null;

  return {
    point: { lat: q.lat, lng: q.lng },
    khoroo_resolution: {
      status,
      point_assignment: assignment,
      candidates: assignment.candidate_khoroo_ids.map((id) => ({ id, name: name(id) })),
    },
    khoroo: k ? { id: k.id, name: k.name, district: k.district } : null,
    population,
    radius_population: { status: rp == null ? "not_available" : "modeled", value: rp, radius_m: radius },
    poi: {
      radius_m: radius, total: near.length, by_category, by_group, unnamed, ambiguous_assignment: ambiguous,
      same_category: same, records: keepSame(near, same?.kinds ?? [], maxRecords), records_truncated: near.length > maxRecords,
    },
    rental: { status: "not_available", records: [], excluded_from_scoring: true },
    footfall: { status: "not_available" },
  };
}

export const validCoord = (lat: number, lng: number) =>
  Number.isFinite(lat) && Number.isFinite(lng) && lat >= 47 && lat <= 48.6 && lng >= 106 && lng <= 109;
