// ЖАГСААЛТЫН ХОЁР ГОРИМ (2026-12-14, Claude + ChatGPT аудит хоёулаа санал болгосон).
//  • cluster «Ижил бизнес төвлөрсөн»: ижил бизнес олонтой газартай төстэй + худалдаа идэвхтэй (эрэлт батлагдсан, өрсөлдөөн их).
//  • gap «Өрсөлдөөн багатай»: хүн ам нягт боловч ижил төрлийн газар бүсийнхээ хороодоос олон биш.
//    Өрсөлдөөн өндөр (isCrowded) хороо болон хүн амын нягт хотын доод 60%-д орох хороо жагсаалтад орохгүй.
// Тоонууд (2026-12-14 өгөгдөл): кофе — Сонгинохайрхан 12–15 (≈30 мянган хүн, OSM-д кафе 0); ресторан, оффис — Баянзүрх.
// «0» нь OSM-д бүртгэгдээгүй гэсэн үг байж болно → UI газар дээр шалгахыг сануулна. Эрэлт, орлого таамаглахгүй.
import type { FitKey, KhorooFacts, Weight } from "./fit.ts";
import { isCrowded, type CompetitionThresholds } from "./why.ts";

export type ListMode = "cluster" | "gap";
export const GAP_WEIGHTS: Record<FitKey, Weight> = { similar: 0, activity: 2, density: 3, bus_access: 2, low_competition: 3, budget: 0 };
export const GAP_MIN_DENSITY_PCT = 60;

/** Өрсөлдөөний мэдээлэлгүй бизнест («Бусад») gap горим утгагүй. */
export const modeAvailable = (sameCategoryKinds: string[] | undefined) => !!sameCategoryKinds?.length;

export function gapEligible(f: KhorooFacts, t: CompetitionThresholds): boolean {
  return f.same_category != null && isCrowded(f, t) !== true && (f.pct.density ?? 0) >= GAP_MIN_DENSITY_PCT;
}
