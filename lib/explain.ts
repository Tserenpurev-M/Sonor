// ХЭРЭГЛЭГЧИД ХАРАГДАХ ТАЙЛБАР — нэг газар. Тоо, техник нэр томьёог энгийн хэл рүү хөрвүүлнэ.
// Дүрэм: "percentile", "индекс", "жин", "POI", "нягтрал" гэх мэт үг UI-д гарахгүй.

import type { MetricKey, MetricResult, ScoredKhoroo } from "./scoring.ts";
import { SEGMENTS, type SegmentId } from "./businessTypes.ts";
import type { Khoroo } from "./types.ts";

/** Хүчин зүйл бүрийг хэрэглэгчийн асуулт хэлбэрээр. */
export function metricQuestion(key: MetricKey, segment: SegmentId): string {
  const seg = SEGMENTS.find((s) => s.id === segment)!;
  return {
    foot_traffic: "Хүн их холхидог уу?",
    target_segment: seg.question,
    rent: "Түрээс хямд уу?",
    competitors: "Өрсөлдөгч цөөн үү?",
    anchors: "Үйлчлүүлэгч татах газар ойр уу?",
    population_density: "Ойролцоо олон хүн амьдардаг уу?",
  }[key];
}

/** "хотын хороодын N хувиас илүү ___" — ___ хэсэг. */
function more(key: MetricKey, segment: SegmentId): string {
  return {
    foot_traffic: "хөл хөдөлгөөнтэй",
    target_segment: SEGMENTS.find((s) => s.id === segment)!.more,
    rent: "хямд түрээстэй",
    competitors: "цөөн өрсөлдөгчтэй",
    anchors: "үйлчлүүлэгч татах газар олонтой",
    population_density: "олон хүн амьдардаг",
  }[key];
}

/** Жагсаалтад харагдах товч давуу тал. */
export function strengthShort(key: MetricKey, segment: SegmentId): string {
  return {
    foot_traffic: "Хүн их холхидог",
    target_segment: SEGMENTS.find((s) => s.id === segment)!.short,
    rent: "Түрээс хямд",
    competitors: "Өрсөлдөгч цөөн",
    anchors: "Татах газар олон",
    population_density: "Хүн ам шигүү",
  }[key];
}

export interface Rating { word: string; color: string; bg: string }

/** 0–100 (хотын бусад хороотой харьцуулсан байр) → 5 шатлалт үнэлгээ. */
export function rating(n: number | null): Rating {
  if (n == null) return { word: "Мэдээлэл алга", color: "#64748b", bg: "#f1f5f9" };
  if (n >= 80) return { word: "Маш сайн", color: "#15803d", bg: "#dcfce7" };
  if (n >= 60) return { word: "Сайн", color: "#16a34a", bg: "#ecfdf5" };
  if (n >= 40) return { word: "Дунд", color: "#a16207", bg: "#fef9c3" };
  if (n >= 20) return { word: "Сул", color: "#c2410c", bg: "#ffedd5" };
  return { word: "Маш сул", color: "#b91c1c", bg: "#fee2e2" };
}

/** Хүчин зүйлийн оноог энгийн өгүүлбэрээр: "Хотын хороодын 72 хувиас илүү хөл хөдөлгөөнтэй." */
export function metricSentence(m: Pick<MetricResult, "key" | "normalized"> & { raw?: number | null }, segment: SegmentId): string {
  const n = m.normalized;
  if (n == null) return "Энэ хүчин зүйлийн мэдээлэл одоогоор алга тул оноонд оруулаагүй.";
  // Тэнцүү утгууд дундаж байр авдаг тул "0 өрсөлдөгч" → ~65 гарна; шууд хэлэх нь ойлгомжтой
  if (m.key === "competitors" && m.raw === 0) return "Энэ хороонд бүртгэлтэй өрсөлдөгч алга.";
  if (n >= 95) return "Энэ талаараа хотын шилдэг хороодын нэг.";
  if (n >= 60) return `Хотын хороодын ${n} хувиас илүү ${more(m.key, segment)}.`;
  if (n >= 40) return "Энэ талаараа хотын дундаж түвшинд.";
  if (n >= 5) return `Хотын хороодын ${100 - n} хувь нь үүнээс илүү ${more(m.key, segment)}.`;
  return "Энэ талаараа хотын хамгийн сул хороодын нэг.";
}

export const VERDICT = {
  high: { word: "Тохиромжтой", hint: "хотын шилдэг гуравны нэгт орно" },
  mid: { word: "Дунд зэрэг", hint: "хотын дунд түвшинд" },
  low: { word: "Тохиромж муу", hint: "хотын сул гуравны нэгт орно" },
} as const;

/** Дүн хэр найдвартай вэ — мэдээллийн бүрэн байдлаас. */
export function reliability(q: Khoroo["data_quality"]) {
  const r = q.score / q.of;
  if (r >= 0.85) return { word: "Найдвартай", tone: "emerald" as const, text: "Бүх төрлийн мэдээлэл бүрэн байна." };
  if (r >= 0.6) return { word: "Дунд зэрэг", tone: "amber" as const, text: "Зарим мэдээлэл ойролцоо эсвэл дутуу." };
  return { word: "Урьдчилсан дүн", tone: "amber" as const, text: "Чухал мэдээлэл дутуу тул газар дээр нь заавал шалгаарай." };
}

/** Мэдээллийн төрөл бүрийн нэр ба төлөв (data_quality.fields: 1 / 0.5 / 0). */
export const SOURCE_INFO: Record<string, { label: string; full: string; half: string; none: string }> = {
  poi: {
    label: "Ойр орчмын газрууд",
    full: "Кафе, дэлгүүр, сургууль, оффис, буудлын тоо (OpenStreetMap)",
    half: "Хэсэгчлэн бүртгэгдсэн",
    none: "Мэдээлэл алга",
  },
  foot_traffic: {
    label: "Хүний урсгал",
    full: "Газар дээр нь тоолсон",
    half: "Ойролцоо тооцоо: буудал, оффис, дэлгүүрийн тооноос таамагласан",
    none: "Мэдээлэл алга",
  },
  population: {
    label: "Хүн амын тоо",
    full: "Үндэсний статистикийн хороо (1212.mn)",
    half: "Дүүргийн хэмжээнд",
    none: "Одоогоор ороогүй",
  },
  rent: {
    label: "Түрээсийн үнэ",
    full: "Энэ хорооны зарын дунджаар",
    half: "Дүүргийн зарын дунджаар",
    none: "Одоогоор ороогүй",
  },
};

/** Оноог хэрхэн тооцсоныг энгийнээр. */
export const HOW_IT_WORKS = [
  "Хороо бүрийг хотын бусад хороотой 6 хүчин зүйлээр харьцуулна.",
  "Хүчин зүйл бүр 0–100 оноо авна: 100 бол хотын хамгийн сайн, 50 бол дундаж.",
  "Хүчин зүйлсийг ач холбогдлоор нь нийлүүлж нийт оноо гаргана. Хүний урсгал хамгийн их нөлөөтэй.",
  "Тоонуудыг хорооны хэмжээтэй харьцуулдаг тул том, жижиг хороо шударга өрсөлдөнө.",
  "Мэдээлэл нь алга хүчин зүйлийг тооцоонд оруулахгүй, үлдсэнээр нь дүгнэнэ.",
  "Оноог тогтсон томьёогоор тооцдог. AI зөвхөн тайлбар бичдэг.",
];

/** Жагсаалтад: хамгийн сайн 2 хүчин зүйл (≥60). */
export function topStrengths(s: ScoredKhoroo, segment: SegmentId, n = 2): string[] {
  return s.metrics
    .filter((m) => m.normalized != null && m.normalized >= 60)
    .sort((a, b) => b.normalized! - a.normalized!)
    .slice(0, n)
    .map((m) => strengthShort(m.key, segment));
}
