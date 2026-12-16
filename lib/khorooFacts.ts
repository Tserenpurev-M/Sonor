// 204 хорооны баримт + 204 хороотой харьцуулсан хувь (сервер). Оноог клиент хэрэглэгчийн жингээр бодно.
// Хорооны түвшний бүх тоо ба загварын гаралт нэг эх сурвалжаас: data/khoroo_model.json (pipeline/model.py).
// 2026-12-10-оос: тоонууд хорооны ГОЛ ЦЭГЭЭС 1 КМ тойрогт (хил биш) — хотын төвийн жижиг хорооны гажуудлыг арилгав.
import type { AnalysisContext } from "./analysis.ts";
import { getBusinessType } from "./businessTypes.ts";
import { MIN_AUC, percentileOf, type KhorooAnchor, type KhorooFacts, type ModelSummary, type Zone } from "./fit.ts";

const COMMERCE = ["cafe", "restaurant", "grocery", "salon", "mall"];

interface ModelKhoroo { p: number; p_lo: number; p_hi: number; p_pct: number; activity_pct: number; low_competition_pct: number | null }
interface ModelBusiness extends Omit<ModelSummary, "usable" | "auc" | "auc_by_fold" | "accuracy" | "baseline_accuracy" | "confusion"> {
  cv: { auc: number; auc_by_fold: number[]; auc_random_5fold: number; split: "district"; folds: number; accuracy: number; baseline_accuracy: number; confusion: ModelSummary["confusion"] };
  khoroos: Record<string, ModelKhoroo>;
}
export interface KhorooModel {
  meta: { method: string; kmeans_silhouette: Record<string, number>; n_khoroo: number; radius_m: number };
  zones: Record<Zone, { n: number; median_people_1km: number; median_commerce_1km: number; median_bus_1km: number; median_area_km2: number }>;
  khoroos: Record<string, {
    zone: Zone; anchor: KhorooAnchor; area_km2: number; people_1km: number; people_pct: number; bus_pct: number; counts: Record<string, number>;
  }>;
  models: Record<string, ModelBusiness>;
}

/** data/khoroo_living.json ← pipeline/living.py (OSM барилга). Хороо null = 1 км-т барилга хэт цөөн бүртгэлтэй. */
export interface LivingData {
  meta: { source: string; osm_date: string | null; built: string; radius_m: number; min_buildings: number; method: string };
  khoroos: Record<string, { ger_share: number; buildings: number } | null>;
}

/** «Бусад» эсвэл тодорхойгүй бизнест ерөнхий худалдааны загвар. */
const modelKey = (businessId: string | null) => getBusinessType(businessId)?.id ?? "other";

export function modelSummary(m: KhorooModel, businessId: string | null): ModelSummary {
  const b = m.models[modelKey(businessId)];
  return {
    usable: b.cv.auc >= MIN_AUC,
    auc: b.cv.auc, auc_by_fold: b.cv.auc_by_fold, accuracy: b.cv.accuracy, baseline_accuracy: b.cv.baseline_accuracy,
    confusion: b.cv.confusion, positives: b.positives, n: b.n, threshold: b.threshold,
    auc_random: b.cv.auc_random_5fold, folds: b.cv.folds,
    features: b.features, coef_std: b.coef_std, spearman_with_count: b.spearman_with_count,
  };
}

export function buildKhorooFacts(ctx: AnalysisContext, m: KhorooModel, businessId: string | null, living?: LivingData): KhorooFacts[] {
  const bt = getBusinessType(businessId);
  // Худалдан авах чадвар: гэр хорооллын байшингийн хувь БАГА байх тусам өндөр (мэдээлэлтэй хороодын дунд)
  const ger = (id: string) => living?.khoroos[id]?.ger_share ?? null;
  const shares = ctx.khoroos.map((k) => ger(k.id)).filter((x): x is number => x != null).map((x) => -x);
  const kinds: string[] = bt?.sameCategoryKinds ?? [];
  const mb = m.models[modelKey(businessId)];
  const usable = mb.cv.auc >= MIN_AUC;
  return ctx.khoroos.map((k) => {
    const base = m.khoroos[k.id];
    const mk = mb.khoroos[k.id];
    const c = base?.counts ?? {};
    const same = kinds.length ? kinds.reduce((s, x) => s + (c[x] ?? 0), 0) : null;
    const g = ger(k.id);
    const spending = g == null ? null : percentileOf(shares, -g);
    return {
      id: k.id, name: k.name, district: k.district,
      zone: base?.zone ?? null,
      households: k.households,
      anchor: base?.anchor ?? { lat: k.lat, lng: k.lng, how: "center" },
      people_1km: base?.people_1km ?? null,
      area_km2: base?.area_km2 ?? null,
      same_category: same,
      other_commerce: COMMERCE.filter((x) => !kinds.includes(x)).reduce((s, x) => s + (c[x] ?? 0), 0),
      bus_stops: c.bus_stop ?? 0,
      model: usable && mk ? { p: mk.p, lo: mk.p_lo, hi: mk.p_hi } : null,
      ger_share: g,
      pct: {
        density: base?.people_pct ?? null,
        activity: mk?.activity_pct ?? null,
        similar: usable && mk ? mk.p_pct : null,
        low_competition: kinds.length ? mk?.low_competition_pct ?? null : null,
        bus_access: base?.bus_pct ?? null,
        spending,
        value_market: spending == null ? null : 100 - spending,
      },
    };
  });
}
