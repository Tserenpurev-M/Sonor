// «ҮНИЙН ТҮВШИН» — бизнесийн бүтээгдэхүүн хэр үнэтэй вэ (бизнес эрхлэгчийн санал 12-16).
// Хямд бүтээгдэхүүн, боломж тааруу хэрэглэгчдэд зориулсан бол гэр хорооллын байшин ихтэй, олон нийтийн хорооллыг илүүд үзнэ;
// үнэтэй бол худалдан авах чадвар өндөр (орон сууц, оффис давамгай) хорооллыг. Хэмжүүр: OSM барилга (pipeline/living.py).
import type { FitKey, KhorooFacts, Weight } from "./fit.ts";

export type PriceLevel = "low" | "mid" | "high";
export const PRICE_LEVELS: { id: PriceLevel; label: string; help: string }[] = [
  { id: "low", label: "Хямд", help: "Хямд бүтээгдэхүүн, боломжийн үнэд мэдрэг хэрэглэгчид — олон нийтийн хорооллыг илүүд үзнэ" },
  { id: "mid", label: "Дунд", help: "Дундаж үнэ — худалдан авах чадварыг бага зэрэг харгалзана" },
  { id: "high", label: "Өндөр", help: "Үнэтэй бүтээгдэхүүн — худалдан авах чадвар өндөр хорооллыг хүчтэй илүүд үзнэ" },
];
export const DEFAULT_PRICE_LEVEL: PriceLevel = "mid";

const W: Record<PriceLevel, { spending: Weight; value_market: Weight }> = {
  low: { spending: 0, value_market: 2 },
  mid: { spending: 1, value_market: 0 },
  high: { spending: 3, value_market: 0 },
};
export const priceWeights = (l: PriceLevel) => ({ ...W[l] });

/** Хэрэглэгчийн «Юу чухал вэ?» (эсвэл горимын) жин дээр үнийн түвшний жинг давхарлана. */
export function withPriceLevel(w: Record<FitKey, Weight>, l: PriceLevel): Record<FitKey, Weight> {
  return { ...w, ...W[l] };
}

/** Гэр хорооллын байшин ийм хувиас их бол дунд/өндөр үнийн бизнест анхааруулна (192 хорооны медиан ≈ 13%). */
export const GER_WARN_SHARE = 0.15;

export function gerWarning(f: KhorooFacts, l: PriceLevel): string | null {
  if (l === "low" || f.ger_share == null || f.ger_share < GER_WARN_SHARE) return null;
  return `1 км доторх барилгын талбайн ${Math.round(f.ger_share * 100)}% нь гэр хорооллын байшин — ойр орчмын худалдан авах чадвар доогуур байж болзошгүй.`;
}
