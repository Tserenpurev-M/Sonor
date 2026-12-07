// ХОЁР БАЙРШЛЫН ХАРЬЦУУЛАЛТ — оноо, эрэмбэ, «ялагч» БАЙХГҮЙ.
// Үзүүлэлт бүрийг тусад нь харуулж, зөвхөн төвийг сахисан тэмдэглэл нэмнэ.

import { POI_KINDS, type PoiKind } from "./types.ts";
import type { LocationAnalysis } from "./analysis.ts";

export type Side = "A" | "B";

export interface CompareRow {
  key: "population" | "households" | "poi_total" | "same_category" | "unnamed" | "radius" | "period" | "status";
  label: string;
  a: string;
  b: string;
  /** Төвийг сахисан тэмдэглэл (жишээ нь «А: Илүү өндөр хүн амтай»). Ялагч зарлахгүй. */
  note: string | null;
}

export interface Comparison {
  rows: CompareRow[];
  categories: { kind: PoiKind; a: number; b: number }[];
  cautions: string[];
}

export const NO_DATA = "Өгөгдөл хангалтгүй";
export const CAUTION = "Харьцуулалтыг болгоомжтой тайлбарлах шаардлагатай";

const fmt = (n: number | null) => (n == null ? NO_DATA : n.toLocaleString("en-US").replace(/,/g, " "));

function higher(a: number | null, b: number | null, phrase: string): string | null {
  if (a == null || b == null) return NO_DATA;
  if (a === b) return "Ижил утгатай";
  return `${a > b ? "А" : "Б"}: ${phrase}`;
}

export function compareLocations(a: LocationAnalysis, b: LocationAnalysis): Comparison {
  const sameKhoroo = a.khoroo && b.khoroo && a.khoroo.id === b.khoroo.id;
  const popNote = sameKhoroo
    ? "Хоёр байршил нэг хороонд байна — хорооны үзүүлэлт ижил"
    : higher(a.population.population, b.population.population, "Илүү өндөр хүн амтай");
  const hhNote = sameKhoroo
    ? null
    : higher(a.population.households, b.population.households, "Илүү олон өрхтэй");
  const radiusDiff = a.poi.radius_m !== b.poi.radius_m;
  const poiNote = radiusDiff
    ? "Радиус өөр тул шууд харьцуулахгүй"
    : a.poi.total === b.poi.total ? "Ижил тооны бүртгэл" : `${a.poi.total > b.poi.total ? "А" : "Б"}: Энэ радиуст илүү олон бүртгэлтэй POI байна`;

  const status = (x: LocationAnalysis) =>
    `Хүн ам: ${x.population.status === "verified" ? "баталгаатай (ҮСХ)" : "байхгүй"} · POI: нөхцөлтэй (OSM) · Хил: албан бус`;

  const rows: CompareRow[] = [
    { key: "population", label: "Хүн ам (хорооны нийт, 2025)", a: fmt(a.population.population), b: fmt(b.population.population), note: popNote },
    { key: "households", label: "Өрх (хорооны нийт, 2025)", a: fmt(a.population.households), b: fmt(b.population.households), note: hhNote },
    { key: "poi_total", label: "Радиус доторх бүртгэлтэй POI", a: fmt(a.poi.total), b: fmt(b.poi.total), note: poiNote },
    {
      key: "same_category", label: "Үүнээс ижил ангиллын бүртгэл",
      a: a.poi.same_category ? fmt(a.poi.same_category.count) : "—",
      b: b.poi.same_category ? fmt(b.poi.same_category.count) : "—",
      note: "Ижил ангилал ≠ өрсөлдөгч",
    },
    { key: "unnamed", label: "Үүнээс нэргүй бичлэг", a: fmt(a.poi.unnamed), b: fmt(b.poi.unnamed), note: null },
    { key: "radius", label: "Хайлтын радиус (шулуун зай)", a: `${a.poi.radius_m} м`, b: `${b.poi.radius_m} м`, note: null },
    { key: "period", label: "Өгөгдлийн хугацаа", a: "Хүн ам: 2025 · POI: огноо тодорхойгүй", b: "Хүн ам: 2025 · POI: огноо тодорхойгүй", note: null },
    { key: "status", label: "Эх сурвалж, баталгаажилт", a: status(a), b: status(b), note: null },
  ];

  const cautions = [CAUTION];
  if (sameKhoroo) cautions.push("Хоёр цэг нэг хороонд тул хүн ам, өрхийн үзүүлэлт ялгаагүй.");
  if (a.population.status !== "verified" || b.population.status !== "verified")
    cautions.push("Нэг байршлын хорооны хүн амын утга алга (хил давхцсан эсвэл хилийн гадна).");
  cautions.push("Хүн ам, өрх нь хорооны нийт дүн; POI нь сонгосон радиус доторх тоо. Хоёр өөр хамрах хүрээтэй.");
  cautions.push("POI-ийн тоо нь хүний урсгал, эрэлт, борлуулалтыг илэрхийлэхгүй.");

  return {
    rows,
    categories: POI_KINDS.map((kind) => ({ kind, a: a.poi.by_category[kind], b: b.poi.by_category[kind] })),
    cautions,
  };
}
