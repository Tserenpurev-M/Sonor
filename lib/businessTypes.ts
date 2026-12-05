// Бизнесийн төрлүүд. ШИНЭ ТӨРӨЛ НЭМЭХ: энд нэг объект нэмэхэд л хангалттай.
// competitorKinds / anchorKinds нь pipeline/poi.py-ийн POI төрлүүд (lib/types.ts → PoiKind).

import type { PoiKind } from "./types.ts";
import type { MetricKey } from "./scoring.ts";

export interface BusinessType {
  id: string;
  label: string;
  competitorKinds: PoiKind[]; // 500м биш — ХОРООНЫ нягтрал (тоо/км²)
  anchorKinds: PoiKind[];     // үйлчлүүлэгч татдаг объектууд
  defaultAreaM2: number;
  defaultBudget: number;      // ₮/сар
  weights?: Partial<Record<MetricKey, number>>; // DEFAULT_WEIGHTS-ийг дарж бичих (заавал биш)
}

export const BUSINESS_TYPES: BusinessType[] = [
  {
    id: "coffee", label: "Кофе шоп",
    competitorKinds: ["cafe"],
    anchorKinds: ["university", "office", "mall", "hospital"],
    defaultAreaM2: 60, defaultBudget: 4_000_000,
  },
  {
    id: "grocery", label: "Хүнсний дэлгүүр",
    competitorKinds: ["grocery"],
    anchorKinds: ["school", "bus_stop", "hospital"],
    defaultAreaM2: 80, defaultBudget: 3_500_000,
  },
  {
    id: "salon", label: "Гоо сайхны салон",
    competitorKinds: ["salon"],
    anchorKinds: ["office", "mall", "university"],
    defaultAreaM2: 50, defaultBudget: 3_000_000,
  },
  {
    id: "restaurant", label: "Ресторан",
    competitorKinds: ["restaurant"],
    anchorKinds: ["office", "mall", "university", "tourism"],
    defaultAreaM2: 120, defaultBudget: 7_000_000,
  },
];

export type SegmentId = "student" | "office" | "household" | "tourist";

// Зорилтот бүлэг → түүнийг орлох үзүүлэлт (хорооны түвшинд шууд өгөгдөл байхгүй тул ОЙРОЛЦОО)
export const SEGMENTS: { id: SegmentId; label: string; proxyLabel: string }[] = [
  { id: "student", label: "Оюутан", proxyLabel: "их, дээд сургуулийн нягтрал" },
  { id: "office", label: "Оффисын ажилтан", proxyLabel: "оффисын нягтрал" },
  { id: "household", label: "Өрх", proxyLabel: "хүн амын нягтрал (1212.mn)" },
  { id: "tourist", label: "Жуулчин", proxyLabel: "зочид буудал, музей, үзвэрийн нягтрал" },
];

export function getBusinessType(id: string): BusinessType {
  return BUSINESS_TYPES.find((b) => b.id === id) ?? BUSINESS_TYPES[0];
}
