// ЖАГСААЛТЫН ХОЁР ГОРИМ (2026-12-14, Claude + ChatGPT аудит хоёулаа санал болгосон).
//  • cluster «Ижил бизнес төвлөрсөн»: ижил бизнес олонтой газартай төстэй + худалдаа идэвхтэй (эрэлт батлагдсан, өрсөлдөөн их).
//  • gap «Өрсөлдөөн багатай»: хүн ам нягт, оршин суугч тутамд ижил төрлийн газар цөөн.
//
// v2 (12-14, Tsepu-гийн асуулт + Claude аудит):
//  * Хуучин өрсөлдөөн = ижил төрлийн газар БҮХ худалдааны хэдэн хувь вэ. Кафе, ресторан олонтой төвд дэлгүүрийн хувь
//    багасдаг тул 166 дэлгүүртэй Чингэлтэй-2 «өрсөлдөөн бага»-д 95% авч, жижиглэн худалдаанд хоёр горим бараг ижил байв.
//    → gap горимд: 1 км доторх ижил төрлийн газар 10 000 оршин суугч тутамд (бага = нэг газарт ногдох хүн олон).
//  * OSM-д бүртгэгдээгүй «0» хамгийн их оноо авдаг байв → 0 бол дээд тал нь ZERO_CAP, UI «🔍 Газар дээр нь шалгах».
//  * Газрын зураг сайн бүртгэгдсэн газар л (бусад худалдаа ≥ GAP_MIN_OTHER_COMMERCE) — тэгвэл «0» илүү итгэмжтэй.
//  * Жагсаалтад зөвхөн өрсөлдөөн нь хотын дээд 40%-д бага (≥ GAP_MIN_COMP_PCT) хороо орно.
// Эрэлт, орлого таамаглахгүй.
import { percentileOf, type FitKey, type KhorooFacts, type Weight } from "./fit.ts";
import { isCrowded, type CompetitionThresholds } from "./why.ts";

export type ListMode = "cluster" | "gap";
export const GAP_WEIGHTS: Record<FitKey, Weight> = { similar: 0, activity: 1, density: 3, bus_access: 1, low_competition: 3, spending: 0, value_market: 0, budget: 0 };
export const GAP_MIN_DENSITY_PCT = 60;
export const GAP_MIN_COMP_PCT = 60;
export const GAP_MIN_OTHER_COMMERCE = 30;
export const ZERO_CAP = 60;

/** Өрсөлдөөний мэдээлэлгүй бизнест («Бусад») gap горим утгагүй. */
export const modeAvailable = (sameCategoryKinds: string[] | undefined) => !!sameCategoryKinds?.length;

/** 1 км доторх ижил төрлийн газар 10 000 оршин суугч тутамд. */
export function per10k(f: KhorooFacts): number | null {
  if (f.same_category == null || !f.people_1km) return null;
  return (f.same_category / f.people_1km) * 10_000;
}

const wellMapped = (f: KhorooFacts) => f.other_commerce >= GAP_MIN_OTHER_COMMERCE;

/** gap горимын «ижил төрлийн газар цөөн» (0–100): сайн бүртгэгдсэн хороодын дунд оршин суугч тутамд цөөн байх тусам өндөр. */
export function gapCompetition(rows: KhorooFacts[]): Map<string, number | null> {
  const pool = rows.filter(wellMapped).map(per10k).filter((x): x is number => x != null).map((x) => -x);
  return new Map(rows.map((f) => {
    const r = per10k(f);
    if (r == null) return [f.id, null];
    const v = percentileOf(pool, -r);
    return [f.id, f.same_category === 0 ? Math.min(v, ZERO_CAP) : v];
  }));
}

export function gapEligible(f: KhorooFacts, t: CompetitionThresholds, comp: number | null | undefined): boolean {
  return f.same_category != null && isCrowded(f, t) !== true && wellMapped(f)
    && (f.pct.density ?? 0) >= GAP_MIN_DENSITY_PCT && (comp ?? 0) >= GAP_MIN_COMP_PCT;
}

/** 0 = OSM-д бүртгэгдээгүй байж магадгүй → газар дээр шалгах шаардлагатай. */
export const needsFieldCheck = (f: KhorooFacts) => f.same_category === 0;
