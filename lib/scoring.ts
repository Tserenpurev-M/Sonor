// ОНОО ТООЦООЛОЛ — AI биш, КОД тооцно. Тайлбарлаж болохуйц, тогтвортой.
//
// 1. Үзүүлэлт бүрийг 204 хорооны дундах percentile байраар 0–100 болгоно
//    (өгөгдөлтэй хороонуудын дунд). "Урвуу" үзүүлэлт (түрээс, өрсөлдөгч) = 100 − percentile.
// 2. Жинтэй дундаж. Өгөгдөлгүй үзүүлэлтийн жинг үлдсэн үзүүлэлтүүдэд пропорциональ хуваана
//    (missing-д бичигдэнэ, UI харуулна).
// 3. Төсвөөс давсан түрээстэй хороог ХАСАХГҮЙ — overBudget гэж тэмдэглэнэ.
//
// ЖИН ӨӨРЧЛӨХ: зөвхөн DEFAULT_WEIGHTS (эсвэл businessTypes.ts дахь төрлийн weights) засна.

import { getBusinessType, SEGMENTS, type SegmentId } from "./businessTypes.ts";
import type { Khoroo, PoiKind } from "./types.ts";

export type MetricKey =
  | "foot_traffic" | "target_segment" | "rent" | "competitors" | "anchors" | "population_density";

export const DEFAULT_WEIGHTS: Record<MetricKey, number> = {
  foot_traffic: 0.30,
  target_segment: 0.20,
  rent: 0.20,          // урвуу: хямд нь сайн
  competitors: 0.15,   // урвуу: цөөн нь сайн
  anchors: 0.10,
  population_density: 0.05,
};

export const METRIC_LABELS: Record<MetricKey, string> = {
  foot_traffic: "Хүний урсгал",
  target_segment: "Зорилтот бүлэг",
  rent: "Түрээс (хямд байх тусам сайн)",
  competitors: "Өрсөлдөгч (цөөн байх тусам сайн)",
  anchors: "Татах объектууд",
  population_density: "Хүн амын нягтрал",
};

const INVERTED: Set<MetricKey> = new Set(["rent", "competitors"]);

export interface Criteria {
  businessType: string;
  budget: number;  // ₮/сар
  areaM2: number;
  segment: SegmentId;
}

export interface MetricResult {
  key: MetricKey;
  label: string;
  raw: number | null;       // хэмжсэн бодит утга
  rawLabel: string;         // хүнд ойлгомжтой тайлбар
  normalized: number | null; // 0–100
  weight: number;           // анхны жин
  effectiveWeight: number;  // дутуу өгөгдлийн дараах жин
  contribution: number;     // оноонд оруулсан хувь нэмэр (оноо)
  approx: boolean;          // ойролцоо тооцоо эсэх
}

export interface ScoredKhoroo {
  khoroo: Khoroo;
  score: number;            // 0–100
  rank: number;             // 1 = хамгийн сайн
  tier: "high" | "mid" | "low";
  metrics: MetricResult[];
  missing: MetricKey[];
  coverage: number;         // өгөгдөлтэй жингийн нийлбэр (0–1)
  monthlyRent: number | null;
  overBudget: boolean | null; // null = түрээсийн өгөгдөлгүй
}

const density = (k: Khoroo, kinds: PoiKind[]) =>
  kinds.reduce((s, kind) => s + (k.poi[kind] ?? 0), 0) / Math.max(k.area_km2, 0.01);

const SEGMENT_KINDS: Record<Exclude<SegmentId, "household">, PoiKind[]> = {
  student: ["university"],
  office: ["office"],
  tourist: ["tourism"],
};

const fmt = (n: number, d = 1) => n.toLocaleString("mn-MN", { maximumFractionDigits: d });

/** Хороо бүрийн хэмжсэн утга (null = өгөгдөлгүй). */
function rawValues(k: Khoroo, c: Criteria): Record<MetricKey, { v: number | null; label: string; approx: boolean }> {
  const bt = getBusinessType(c.businessType);
  const seg = SEGMENTS.find((s) => s.id === c.segment)!;
  const segVal = c.segment === "household" ? k.pop_density : density(k, SEGMENT_KINDS[c.segment]);
  const ft = k.foot_traffic;
  return {
    foot_traffic: {
      v: ft.value,
      label: ft.kind === "field" ? `${fmt(ft.value, 0)} хүн/өдөр (газар дээр тоолсон)` : `${fmt(ft.value)} / 100 индекс (ойролцоо тооцоо)`,
      approx: ft.kind === "proxy",
    },
    target_segment: {
      v: segVal,
      label: segVal == null ? "өгөгдөлгүй" : `${fmt(segVal)} / км² — ${seg.proxyLabel}`,
      approx: true,
    },
    rent: {
      v: k.rent.median_m2,
      label: k.rent.median_m2 == null ? "өгөгдөлгүй"
        : `${fmt(k.rent.median_m2, 0)} ₮/м² (${k.rent.level === "district" ? "дүүргийн медиан" : "хорооны медиан"}, ${k.rent.count} зар)`,
      approx: k.rent.level === "district",
    },
    competitors: {
      v: density(k, bt.competitorKinds),
      label: `${bt.competitorKinds.reduce((s, x) => s + (k.poi[x] ?? 0), 0)} ширхэг (${fmt(density(k, bt.competitorKinds))} / км²)`,
      approx: false,
    },
    anchors: {
      v: density(k, bt.anchorKinds),
      label: `${bt.anchorKinds.reduce((s, x) => s + (k.poi[x] ?? 0), 0)} ширхэг (${fmt(density(k, bt.anchorKinds))} / км²)`,
      approx: false,
    },
    population_density: {
      v: k.pop_density,
      label: k.pop_density == null ? "өгөгдөлгүй" : `${fmt(k.pop_density, 0)} хүн/км²`,
      approx: false,
    },
  };
}

/** 0–100 percentile байр. Тэнцүү утгууд дундаж байр авна. */
export function percentileRanks(values: (number | null)[]): (number | null)[] {
  const idx = values.map((v, i) => [v, i] as const).filter((x): x is readonly [number, number] => x[0] != null);
  idx.sort((a, b) => a[0] - b[0]);
  const out: (number | null)[] = values.map(() => null);
  const n = idx.length;
  for (let i = 0; i < n; ) {
    let j = i;
    while (j + 1 < n && idx[j + 1][0] === idx[i][0]) j++;
    const r = n > 1 ? ((i + j) / 2 / (n - 1)) * 100 : 50;
    for (let t = i; t <= j; t++) out[idx[t][1]] = r;
    i = j + 1;
  }
  return out;
}

export function scoreAll(khoroos: Khoroo[], c: Criteria): ScoredKhoroo[] {
  const bt = getBusinessType(c.businessType);
  const weights = { ...DEFAULT_WEIGHTS, ...bt.weights };
  const keys = Object.keys(DEFAULT_WEIGHTS) as MetricKey[];
  const raws = khoroos.map((k) => rawValues(k, c));

  // Хүний урсгал: газар дээр тоолсон хороонуудыг хоорондоо, proxy-тойг хоорондоо percentile болгоно
  // (хоёулаа 0–100 хэмжүүрт буудаг тул нэг жагсаалтад нийлүүлж болно).
  const norm: Record<MetricKey, (number | null)[]> = {} as never;
  for (const key of keys) {
    if (key === "foot_traffic") {
      const field = percentileRanks(khoroos.map((k) => (k.foot_traffic.kind === "field" ? k.foot_traffic.value : null)));
      norm[key] = khoroos.map((k, i) => (k.foot_traffic.kind === "field" ? field[i] : k.foot_traffic.proxy));
    } else {
      const pr = percentileRanks(raws.map((r) => r[key].v));
      norm[key] = pr.map((p) => (p == null ? null : INVERTED.has(key) ? 100 - p : p));
    }
  }

  const scored = khoroos.map((k, i): ScoredKhoroo => {
    const available = keys.filter((key) => norm[key][i] != null);
    const wSum = available.reduce((s, key) => s + weights[key], 0);
    const totalW = keys.reduce((s, key) => s + weights[key], 0);
    const metrics: MetricResult[] = keys.map((key) => {
      const n = norm[key][i];
      const eff = n == null || wSum === 0 ? 0 : weights[key] / wSum;
      return {
        key, label: METRIC_LABELS[key], raw: raws[i][key].v, rawLabel: raws[i][key].label,
        normalized: n == null ? null : Math.round(n),
        weight: weights[key], effectiveWeight: eff,
        contribution: n == null ? 0 : eff * n, approx: raws[i][key].approx,
      };
    });
    const score = metrics.reduce((s, m) => s + m.contribution, 0);
    const monthlyRent = k.rent.median_m2 == null ? null : k.rent.median_m2 * c.areaM2;
    return {
      khoroo: k, score: Math.round(score * 10) / 10, rank: 0, tier: "mid", metrics,
      missing: keys.filter((key) => norm[key][i] == null),
      coverage: wSum / totalW,
      monthlyRent, overBudget: monthlyRent == null ? null : monthlyRent > c.budget,
    };
  });

  // Эрэмбэ + өнгө: дээд 1/3 ногоон, дунд шар, доод улаан (оноо хэт ойр байхаас сэргийлж байраар)
  const sorted = [...scored].sort((a, b) => b.score - a.score);
  sorted.forEach((s, i) => {
    s.rank = i + 1;
    s.tier = i < sorted.length / 3 ? "high" : i < (2 * sorted.length) / 3 ? "mid" : "low";
  });
  return sorted;
}
