// Бизнесийн төрлүүд. ШИНЭ ТӨРӨЛ НЭМЭХ: энд нэг объект нэмэхэд л хангалттай.
// competitorKinds / anchorKinds нь pipeline/poi.py-ийн POI төрлүүд (lib/types.ts → PoiKind).

import type { PoiKind } from "./types.ts";
import type { MetricKey } from "./scoring.ts";

export interface BusinessType {
  id: string;
  label: string;
  icon: string;               // UI-д харагдах emoji
  competitorKinds: PoiKind[]; // 500м биш — ХОРООНЫ нягтрал (тоо/км²)
  anchorKinds: PoiKind[];     // үйлчлүүлэгч татдаг объектууд
  defaultAreaM2: number;
  defaultBudget: number;      // ₮/сар
  weights?: Partial<Record<MetricKey, number>>; // DEFAULT_WEIGHTS-ийг дарж бичих (заавал биш)
}

export const BUSINESS_TYPES: BusinessType[] = [
  {
    id: "coffee", label: "Кофе шоп", icon: "☕",
    competitorKinds: ["cafe"],
    anchorKinds: ["university", "office", "mall", "hospital"],
    defaultAreaM2: 60, defaultBudget: 4_000_000,
  },
  {
    id: "grocery", label: "Хүнсний дэлгүүр", icon: "🛒",
    competitorKinds: ["grocery"],
    anchorKinds: ["school", "bus_stop", "hospital"],
    defaultAreaM2: 80, defaultBudget: 3_500_000,
  },
  {
    id: "salon", label: "Гоо сайхны салон", icon: "💇",
    competitorKinds: ["salon"],
    anchorKinds: ["office", "mall", "university"],
    defaultAreaM2: 50, defaultBudget: 3_000_000,
  },
  {
    id: "restaurant", label: "Ресторан", icon: "🍽️",
    competitorKinds: ["restaurant"],
    anchorKinds: ["office", "mall", "university", "tourism"],
    defaultAreaM2: 120, defaultBudget: 7_000_000,
  },
];

export type SegmentId = "student" | "office" | "household" | "tourist";

// Зорилтот бүлэг. Хорооны түвшинд шууд тоо байхгүй тул ОЙРОЛЦОО үзүүлэлтээр орлуулна.
//   question — хэрэглэгчид харагдах асуулт;  more — "хотын хороодын N хувиас илүү ___"
//   short — жагсаалтын товч давуу тал;  note — ойролцоо тооцоог юугаар хийснийг энгийнээр
export const SEGMENTS: { id: SegmentId; label: string; icon: string; question: string; more: string; short: string; note: string }[] = [
  { id: "student", label: "Оюутан", icon: "🎓", question: "Оюутан олон уу?", more: "оюутан олонтой", short: "Оюутан олон",
    note: "оюутны тоог их, дээд сургуулийн тоогоор ойролцоолсон" },
  { id: "office", label: "Оффисын ажилтан", icon: "💼", question: "Оффисын ажилтан олон уу?", more: "оффисын ажилтан олонтой", short: "Оффис олон",
    note: "ажилтны тоог оффисын тоогоор ойролцоолсон" },
  { id: "household", label: "Өрх", icon: "🏠", question: "Айл өрх олон уу?", more: "айл өрх олонтой", short: "Айл өрх олон",
    note: "хүн амын тооллогоос (1212.mn)" },
  { id: "tourist", label: "Жуулчин", icon: "🧳", question: "Жуулчин олон уу?", more: "жуулчин олонтой", short: "Жуулчин олон",
    note: "жуулчны тоог зочид буудал, музей, үзвэрийн тоогоор ойролцоолсон" },
];

// POI төрлийн нэр — хэрэглэгчид харагдана
export const POI_LABEL: Record<PoiKind, string> = {
  cafe: "кафе, кофе шоп", restaurant: "ресторан", grocery: "хүнсний дэлгүүр", salon: "гоо сайхны салон",
  university: "их, дээд сургууль", school: "сургууль", mall: "худалдааны төв", hospital: "эмнэлэг",
  office: "оффис", bus_stop: "автобусны буудал", tourism: "зочид буудал, музей, үзвэр",
};

export function getBusinessType(id: string): BusinessType {
  return BUSINESS_TYPES.find((b) => b.id === id) ?? BUSINESS_TYPES[0];
}
