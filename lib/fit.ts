// ТАНЫ ШАЛГУУРТ НИЙЦЭХ ОНОО — ил тод, задаргаатай, статистикаар шалгасан (pipeline/model.py).
//
// Зарчим:
//  * Зөвхөн байгаа өгөгдлөөс: ҮСХ-ны өрх, OSM цэг (нөхцөлтэй), хорооны талбай, зарын үнэ.
//    Хүний урсгал, орлого, борлуулалт таамаглахгүй.
//  * Тоо биш НЯГТ (км² тутамд): өрхийн ТОО ба одоо байгаа бизнесийн Spearman r ≈ 0.1 (бараг хамааралгүй) байсан —
//    820 км² сийрэг хороо «олон өрхтэй» мэт харагдаж байсан. Нягт r ≈ 0.46.
//  * «Ижил бизнес байдаг газартай төстэй» = logistic regression-ий магадлал (5-fold CV). CV AUC < 0.7 бол
//    загвар хангалтгүй гэж үзээд оноонд оруулахгүй (UI-д шалтгааныг хэлнэ).
//  * Үзүүлэлт бүрийг 204 хороотой харьцуулсан хувь (0–100). Жинг хэрэглэгч сонгоно. Нийт = жигнэсэн дундаж.
//  * Задаргааны нийлбэр = нийт оноо. Өгөгдөлгүй үзүүлэлтийг 0 гэж тооцохгүй, хасаж тэмдэглэнэ.
//  * Нотолгооны босго: сонгосон жингийн талаас илүү нь өгөгдөлгүй бол нийт оноо гаргахгүй (insufficient).

/** spending / value_market — «Үнийн түвшин» сонголтоор жин авна (lib/priceLevel.ts), «Юу чухал вэ?»-д гарахгүй. */
export type FitKey = "density" | "activity" | "similar" | "low_competition" | "bus_access" | "spending" | "value_market" | "budget";
export const FIT_KEYS: FitKey[] = ["similar", "activity", "density", "bus_access", "low_competition", "spending", "value_market", "budget"];
export type KhorooFitKey = Exclude<FitKey, "budget">;

export const FIT_LABEL: Record<FitKey, string> = {
  density: "Ойр орчимд хүн олон",
  activity: "Худалдаа, үйлчилгээ идэвхтэй",
  similar: "Ижил бизнес байдаг газартай төстэй",
  low_competition: "Ижил төрлийн газар цөөн",
  bus_access: "Автобусны буудал нягт",
  spending: "Худалдан авах чадвар (тооцоолсон)",
  value_market: "Хямд үнэд тохирох хороолол (тооцоолсон)",
  budget: "Төсөвт багтах",
};

export const FIT_HELP: Record<FitKey, string> = {
  density: "Хорооны гол цэгээс 1 км дотор амьдардаг хүн (WorldPop 2025 тооцоо).",
  activity: "Гол цэгээс 1 км доторх бусад худалдаа, үйлчилгээний газар (OpenStreetMap). Хүмүүс худалдан авалт хийдэг газар мөн эсэх.",
  similar: "Logistic regression: гол цэгийн 1 км орчим энэ төрлийн бизнес олонтой газруудтай хэр төстэй вэ. Дүүргээр хуваасан cross-validation-аар шалгасан.",
  low_competition: "1 км доторх худалдаа, үйлчилгээний газруудын дотор ижил төрлийн эзлэх хувь. Бага байх тусам оноо өндөр. Худалдааны газар 5-аас цөөн бол тооцохгүй (жижиг түүвэр).",
  bus_access: "Гол цэгээс 1 км доторх автобусны буудал (OpenStreetMap).",
  spending: "Гол цэгээс 1 км доторх барилгын шалны тооцоолсон талбайд гэр хорооллын тусдаа байшин бага байх тусам өндөр (OpenStreetMap барилга). Орлогын шууд хэмжүүр биш — орон сууцны үнийн нээлттэй өгөгдөл алга.",
  value_market: "Худалдан авах чадварын урвуу: гэр хорооллын байшин их байх тусам өндөр. Хямд бүтээгдэхүүн, боломж тааруу хэрэглэгчдэд зориулсан бизнест (OpenStreetMap барилга).",
  budget: "Зарын сарын түрээс таны тавьсан дээд хязгаарт багтах эсэх. 50%-иас их давбал 0.",
};

export type Weight = 0 | 1 | 2 | 3;
export const WEIGHT_LABEL: Record<Weight, string> = { 0: "Хамаагүй", 1: "Бага", 2: "Дунд", 3: "Их" };

/** Бизнес бүрийн эхлэх жин (хэрэглэгч өөрчилнө). Оффис: хүн амаас илүү худалдааны идэвх, буудал чухал. */
const START: Record<string, Record<FitKey, Weight>> = {
  coffee:         { similar: 3, activity: 3, density: 2, bus_access: 2, low_competition: 1, spending: 0, value_market: 0, budget: 2 },
  restaurant:     { similar: 3, activity: 3, density: 2, bus_access: 2, low_competition: 1, spending: 0, value_market: 0, budget: 2 },
  retail:         { similar: 2, activity: 2, density: 3, bus_access: 2, low_competition: 2, spending: 0, value_market: 0, budget: 2 },
  office_service: { similar: 3, activity: 3, density: 1, bus_access: 3, low_competition: 1, spending: 0, value_market: 0, budget: 2 },
  // «Бусад»: загвар нь «худалдаа олонтой газартай төстэй» = activity-ийн давхар → ашиглахгүй (аудит 12-14)
  other:          { similar: 0, activity: 3, density: 2, bus_access: 2, low_competition: 1, spending: 0, value_market: 0, budget: 2 },
};
export const START_WEIGHTS: Record<FitKey, Weight> = START.coffee;
export function startWeights(businessId: string | null | undefined): Record<FitKey, Weight> {
  return { ...(START[businessId ?? ""] ?? START_WEIGHTS) };
}

/** K-means (k=4) хорооны төрөл — pipeline/model.py. */
export type Zone = "city_center" | "apartment" | "ger" | "sparse";
export const ZONE_LABEL: Record<Zone, string> = {
  // K-means газарзүйгээр биш, нягт/худалдаа/буудлаар бүлэглэдэг → газрын нэр өгөхгүй (12-14: «Хотын төв» бүлэгт
  // Баянзүрхийн 20, Сонгинохайрхны 10 хороо орсон байв). Түлхүүр нь pipeline-ийнх хэвээр.
  // Зөвхөн нягтаар нэрлэнэ: бүлэг доторх хороо бүр худалдаагаар ялгаатай (СХД-13: «худалдаа идэвхтэй» гэтэл хотын 34%)
  city_center: "Нягт",
  apartment: "Дунд нягт",
  ger: "Сийрэгдүү",
  sparse: "Маш сийрэг",
};
/** data/khoroo_model.json zones-ийн медианаар (1 км дотор). */
export const ZONE_HELP: Record<Zone, string> = {
  city_center: "1 км дотор дунджаар ≈31 мянган хүн, 200 орчим худалдаа, үйлчилгээний газар (85 хороо)",
  apartment: "1 км дотор дунджаар ≈16 мянган хүн, 50 орчим худалдаа, үйлчилгээний газар (76 хороо)",
  ger: "1 км дотор дунджаар ≈6 мянган хүн, худалдааны газар цөөн, талбай том (26 хороо)",
  sparse: "1 км дотор 1 мянга орчим хүн, талбай маш том — ихэвчлэн хотын зах (17 хороо)",
};

/** Хорооны «гол цэг»: хил доторх оршин суугчдын жигнэсэн дундаж цэгт хамгийн ойр, хүн амьдардаг 100 м нүд (WorldPop). Хүн амгүй бол хорооны төв. */
export interface KhorooAnchor { lat: number; lng: number; how: "worldpop" | "center" }

/** Хорооны баримт ба 204 хороотой харьцуулсан хувь. Сервер (lib/khorooFacts.ts) бэлтгэнэ.
 *  Тоонууд (same_category, other_commerce, bus_stops, people_1km) нь гол цэгээс 1 км тойрогт. */
export interface KhorooFacts {
  id: string;
  name: string;
  district: string;
  zone: Zone | null;
  households: number | null;
  anchor: KhorooAnchor;
  /** Гол цэгээс 1 км дотор амьдардаг хүн (WorldPop 2025). */
  people_1km: number | null;
  area_km2: number | null;
  /** Бизнесийн ангилалтай ижил OSM бүртгэл 1 км дотор. Ангилалд тохирох OSM алга бол null. */
  same_category: number | null;
  /** Бусад худалдаа, үйлчилгээний газар (кафе, ресторан, дэлгүүр, салон, худалдааны төв — ижил төрлөөс бусад). */
  other_commerce: number;
  bus_stops: number;
  /** Загварын магадлал ба bootstrap 90% интервал (0–1). Загвар хангалтгүй бол null. */
  model: { p: number; lo: number; hi: number } | null;
  /** 1 км доторх барилгын шалны тооцоолсон талбайд гэр хорооллын байшингийн эзлэх хувь (0–1, OSM). Мэдээлэлгүй бол null. */
  ger_share: number | null;
  /** 0–100. null = өгөгдөлгүй эсвэл тухайн ангилалд хамаарахгүй. */
  pct: Record<KhorooFitKey, number | null>;
}

/** Загварын үнэлгээ — «Оноо хэрхэн бодогддог вэ?» хэсэгт ил тод харуулна. */
export interface ModelSummary {
  usable: boolean;           // CV AUC ≥ MIN_AUC
  auc: number;
  /** Харьцуулалт: санамсаргүй 5 хэсэгт хуваасан CV (хөрш хороо давхцдаг тул өөдрөг). */
  auc_random: number;
  folds: number;
  auc_by_fold: number[];
  accuracy: number;
  baseline_accuracy: number;
  confusion: { tp: number; fp: number; fn: number; tn: number };
  positives: number;
  n: number;
  threshold: number;
  features: string[];
  coef_std: Record<string, number>;
  spearman_with_count: Record<string, number>;
}
export const MIN_AUC = 0.7;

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
  total: number | null;   // null = тооцох үзүүлэлт алга эсвэл нотолгоо хангалтгүй
  /** Сонгосон жингийн талаас илүү нь өгөгдөлгүй → нийт оноо гаргахгүй (багийн «Чанарын дүрэм»). */
  insufficient: boolean;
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
  const chosen = keys.reduce((s, k) => s + weights[k], 0);
  const insufficient = chosen > 0 && W * 2 < chosen;
  const total = W && !insufficient ? Math.round(parts.reduce((s, p) => s + p.points, 0)) : null;
  return { total, insufficient, parts, missing: keys.filter((k) => values[k] == null) };
}

export function khorooFitValues(f: KhorooFacts): Partial<Record<FitKey, number | null>> {
  // null pct = энэ бизнест хамаарахгүй (загвар хангалтгүй, ангилал алга, худалдаа огт байхгүй) — 0 гэж тооцохгүй
  const v: Partial<Record<FitKey, number | null>> = {};
  for (const k of Object.keys(f.pct) as KhorooFitKey[]) {
    if (k === "similar" && f.model == null) continue;
    if (k === "low_competition" && f.same_category == null) continue;
    v[k] = f.pct[k];
  }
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
