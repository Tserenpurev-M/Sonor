// ТАНЫ ШАЛГУУРТ НИЙЦЭХ ОНОО — ил тод, задаргаатай.
//
// Зарчим (12-06-ны «баримтгүй оноо» эрсдэлийг давтахгүйн тулд):
//  * Зөвхөн байгаа өгөгдлөөс: ҮСХ-ны өрх (баталгаатай), OSM цэг (нөхцөлтэй), хорооны талбай, зарын үнэ.
//    Хүний урсгал, орлого, борлуулалт таамаглахгүй.
//  * Үзүүлэлт бүрийг 204 хороотой харьцуулсан хувь (0–100) болгоно — «хороодын хэдэн хувиас илүү вэ».
//  * Жинг хэрэглэгч өөрөө сонгоно (Хамаагүй/Бага/Дунд/Их). Нийт оноо = жигнэсэн дундаж.
//  * Задаргааны хэсгүүдийн нийлбэр = нийт оноо. Өгөгдөлгүй үзүүлэлтийг 0 гэж тооцохгүй, хасаж тэмдэглэнэ.

export type FitKey = "households" | "low_competition" | "bus_access" | "budget";
export const FIT_KEYS: FitKey[] = ["households", "low_competition", "bus_access", "budget"];

export const FIT_LABEL: Record<FitKey, string> = {
  households: "Өрх олон",
  low_competition: "Ижил төрлийн газар цөөн",
  bus_access: "Автобусны буудал нягт",
  budget: "Төсөвт багтах",
};

export const FIT_HELP: Record<FitKey, string> = {
  households: "Хорооны өрхийн тоо (ҮСХ, 2025). Бусад хороодоос хэдэн хувиас их вэ.",
  low_competition: "1 000 өрхөд ногдох ижил ангиллын бүртгэл (OpenStreetMap). Цөөн байх тусам оноо өндөр. Өрсөлдөгч гэж батлагдаагүй.",
  bus_access: "Хорооны 1 км² талбайд ногдох автобусны буудал (OpenStreetMap, албан бус хил).",
  budget: "Зарын сарын түрээс таны тавьсан дээд хязгаарт багтах эсэх. 50%-иас их давбал 0.",
};

export type Weight = 0 | 1 | 2 | 3;
export const WEIGHT_LABEL: Record<Weight, string> = { 0: "Хамаагүй", 1: "Бага", 2: "Дунд", 3: "Их" };
export const START_WEIGHTS: Record<FitKey, Weight> = { households: 3, low_competition: 2, bus_access: 2, budget: 2 };

/** Хорооны баримт ба 204 хороотой харьцуулсан хувь. Сервер (lib/khorooFacts.ts) бэлтгэнэ. */
export interface KhorooFacts {
  id: string;
  name: string;
  district: string;
  households: number | null;
  /** Бизнесийн ангилалтай ижил OSM бүртгэл хороонд (давхцалгүй оноогдсон). Ангилалд тохирох OSM алга бол null. */
  same_category: number | null;
  same_per_1000hh: number | null;
  bus_stops: number;
  bus_per_km2: number | null;
  /** 0–100. null = өгөгдөлгүй эсвэл тухайн ангилалд хамаарахгүй. */
  pct: { households: number | null; low_competition: number | null; bus_access: number | null };
}

/** v нь values-ийн хэдэн хувиас их вэ (тэнцүүг хагас тооцно). 0–100. */
export function percentileOf(values: number[], v: number): number {
  if (!values.length) return 0;
  let below = 0, equal = 0;
  for (const x of values) { if (x < v) below++; else if (x === v) equal++; }
  return Math.round(((below + equal / 2) / values.length) * 100);
}

/** Сарын түрээс дээд хязгаарт багтвал 100; 50% хүртэл давбал шугаман буурна; түүнээс их бол 0. */
export function budgetValue(price: number | null, maxPrice: number | null): number | null {
  if (maxPrice == null || price == null) return null;
  if (price <= maxPrice) return 100;
  return Math.max(0, Math.round(100 - ((price - maxPrice) / maxPrice) * 200));
}

export interface FitPart {
  key: FitKey;
  label: string;
  value: number | null;   // 0–100, null = өгөгдөлгүй
  weight: Weight;
  points: number;         // нийт онооны хэдэн оноо энэ үзүүлэлтээс ирсэн
}

export interface Fit {
  total: number | null;   // null = тооцох үзүүлэлт алга
  parts: FitPart[];       // жин > 0 үзүүлэлтүүд (өгөгдөлгүй нь points=0, value=null)
  missing: FitKey[];      // жинтэй боловч өгөгдөлгүй
}

/**
 * values: үзүүлэлт → 0–100 эсвэл null (өгөгдөлгүй). Түлхүүр огт байхгүй бол тухайн нөхцөлд хамаарахгүй
 * (жишээ нь төсөв тавиагүй бол budget) — задаргаанд гарахгүй.
 */
export function computeFit(values: Partial<Record<FitKey, number | null>>, weights: Record<FitKey, Weight>): Fit {
  const keys = FIT_KEYS.filter((k) => k in values && weights[k] > 0);
  const usable = keys.filter((k) => values[k] != null);
  const W = usable.reduce((s, k) => s + weights[k], 0);
  const parts: FitPart[] = keys.map((k) => {
    const v = values[k] ?? null;
    return { key: k, label: FIT_LABEL[k], value: v, weight: weights[k], points: v != null && W ? (weights[k] * v) / W : 0 };
  });
  const total = W ? Math.round(parts.reduce((s, p) => s + p.points, 0)) : null;
  return { total, parts, missing: keys.filter((k) => values[k] == null) };
}

export function khorooFitValues(f: KhorooFacts): Partial<Record<FitKey, number | null>> {
  const v: Partial<Record<FitKey, number | null>> = { households: f.pct.households, bus_access: f.pct.bus_access };
  // Ангилалд тохирох OSM байхгүй бол «ижил төрөл» үзүүлэлт хамаарахгүй (0 гэж тооцохгүй)
  if (f.same_category != null) v.low_competition = f.pct.low_competition;
  return v;
}

/** Онооны өнгө — гэрлэн дохио (улаан → шар → ногоон). Өнгө бүрийн тод/бараан нь өөр тул
 *  улаан-ногоон ялгадаггүй хүн ч ялгана; UI үргэлж тоо ба үгтэй хамт харуулна. */
export const FIT_SCALE = ["#dc2626", "#f97316", "#facc15", "#84cc16", "#15803d"] as const;
export function fitColor(total: number | null): string {
  if (total == null) return "#cbd5e1";
  return FIT_SCALE[Math.min(4, Math.floor(total / 20))];
}

export type FitBand = "high" | "mid" | "low";
export function fitBand(total: number): FitBand {
  return total >= 70 ? "high" : total >= 40 ? "mid" : "low";
}
export const FIT_BAND_LABEL: Record<FitBand, string> = {
  high: "Сайн нийцсэн",
  mid: "Дунд зэрэг",
  low: "Бага нийцсэн",
};
/** Тэмдэг дээрх бичгийн өнгө (шар дээр хар, бусад дээр цагаан). */
export const fitTextColor = (total: number | null) => (total != null && total >= 40 && total < 80 ? "#0f172a" : "#ffffff");
