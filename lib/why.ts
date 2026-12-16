// «ЯАГААД ИЙМ ОНООТОЙ ВЭ?» — үзүүлэлт бүрийг энгийн нэг өгүүлбэрээр.
// Оноо хорооны «гол цэгээс» (хүн амын төв) 1 км тойрогт бодогддог — өгүүлбэр бүр үүнийг хэлнэ.
// Жагсаалтаас сонгоход «Ойр орчим» хэсэг яг тэр цэгээс 1 км-ийг харуулдаг тул тоо нь таарна.
// Статистикийн нэр томьёо (интервал, магадлал, percentile) хэрэглэхгүй — тэр нь «Оноо хэрхэн бодогддог вэ?» цонхонд.

import { ZONE_LABEL, type Fit, type FitKey, type KhorooFacts, type Zone } from "./fit.ts";

const num = (n: number) => n.toLocaleString("en-US").replace(/,/g, " ");
/** 0–100 хувийг энгийн үг болгоно: «хотын шилдэг 6%-д орно» (аудит 12-14: «94%-иас илүү» ойлгомжгүй байсан). */
export const standing = (v: number) =>
  v >= 50 ? `хотын шилдэг ${Math.max(1, 100 - v)}%-д орно` : v >= 25 ? "хотын дунджаас бага" : "хотын хамгийн бага хэсэгт";

/** crowded: competitionAlert-ийн дүн (ижил бүсийн хороодтой харьцуулсан). Өгвөл өрсөлдөөний үнэлгээ түүнтэй таарна. */
export function whyLine(key: FitKey, v: number, f: KhorooFacts, bizLabel: string | null, crowded?: boolean): string {
  const what = bizLabel ?? "Ижил төрлийн газар";
  const lower = what.toLowerCase();
  if (key === "density")
    return `1 км дотор ≈ ${num(Math.round((f.people_1km ?? 0) / 100) * 100)} хүн амьдардаг — ${standing(v)}`;
  if (key === "activity")
    return `1 км дотор өөр ${f.other_commerce} дэлгүүр, үйлчилгээний газар — ${standing(v)}`;
  if (key === "similar")
    return `${what} олонтой газруудтай төстэй — ${standing(v)}`;
  if (key === "low_competition") {
    const n = f.same_category ?? 0;
    if (n === 0) return `1 км дотор ${lower} бүртгэгдээгүй — өрсөлдөөн бага байж магадгүй, газар дээр нь шалгаарай`;
    const share = Math.round((n / Math.max(1, n + f.other_commerce)) * 100);
    const zone = f.zone ? `«${ZONE_LABEL[f.zone]}» бүлгийн` : "төстэй";
    const level = crowded === true ? `өрсөлдөөн өндөр — ${zone} хороодын ихэнхээс олон`
      : crowded === false ? `${zone} хороодын ихэнхтэй ойролцоо буюу цөөн`
      : v >= 50 ? "өрсөлдөөн харьцангуй бага" : "өрсөлдөөн харьцангуй их";
    return `1 км дотор ${lower} ${n} — дэлгүүр, үйлчилгээний газруудын ${share}% нь ${lower}, ${level}`;
  }
  if (key === "bus_access") return `1 км дотор автобусны буудал ${f.bus_stops} — ${standing(v)}`;
  if ((key === "spending" || key === "value_market") && f.ger_share != null) {
    const pct = Math.round(f.ger_share * 100);
    const share = pct < 1 ? "1%-иас бага" : `${pct}%`;
    return key === "spending"
      ? `1 км доторх барилгын талбайн ${share} нь гэр хорооллын байшин, бусад нь орон сууц, оффис — худалдан авах чадвараар ${standing(v)}`
      : `1 км доторх барилгын талбайн ${share} нь гэр хорооллын байшин — хямд үнэд тохирох хороололд ${standing(v)}`;
  }
  return `Түрээс төсөвт багтах байдал: 100-аас ${v}`;
}


// ── Жагсаалтын нэг мөр: хамгийн хүчтэй шалтгаан (өнгөт зураасны оронд, аудит 12-14) ──
const SHORT: Record<FitKey, string> = {
  activity: "худалдаа идэвхтэй",
  bus_access: "автобусны буудал ойр",
  density: "хүн ам нягт",
  similar: "ижил бизнесүүд төвлөрдөг бүс",
  low_competition: "өрсөлдөөн бага",
  spending: "худалдан авах чадвар өндөр",
  value_market: "хямд үнэд тохирох хороолол",
  budget: "түрээс төсөвт багтана",
};

/** Энэ газар аль үзүүлэлтээрээ хамгийн их ялгардаг вэ (жин > 0, хотын дээд хагаст). Хамгийн ихдээ 2. */
export function strongestReason(fit: Fit): string | null {
  const top = fit.parts
    .filter((p) => p.value != null && p.value >= 60)
    .sort((a, b) => b.value! - a.value! || b.weight - a.weight)
    .slice(0, 2)
    .map((p) => SHORT[p.key]);
  if (!top.length) return null;
  const line = top.join(", ");
  return line[0].toUpperCase() + line.slice(1);
}

// ── Өрсөлдөөний анхааруулга: ижил төрлийн (K-means бүс) хороодтой харьцуулна (Tsepu 12-14, хувилбар B) ──
// Хуучин дүрэм хувийг 204 хороотой харьцуулдаг байв → кофе шопгүй гэр хороолол олон тул 9 кофе шоптой төвийн хороо
// «өндөр» гарч, 226 дэлгүүртэй хороо огт гардаггүй байв. Одоо: тухайн бүсийн хороодын дээд 20%-д орвол анхааруулна.
export const CROWDED_SHARE = 0.8;
const MIN_ZONE_KHOROOS = 5;
export type CompetitionThresholds = Partial<Record<Zone, number>>;

/** Бүс бүрийн босго: тухайн бүсийн хороодын 1 км доторх ижил төрлийн тооны 80-р хувь. Бизнес бүрт дахин бодно. */
export function competitionThresholds(rows: KhorooFacts[]): CompetitionThresholds {
  const by = new Map<Zone, number[]>();
  for (const f of rows) {
    if (!f.zone || f.same_category == null) continue;
    (by.get(f.zone) ?? by.set(f.zone, []).get(f.zone)!).push(f.same_category);
  }
  const out: CompetitionThresholds = {};
  for (const [z, c] of by) {
    if (c.length < MIN_ZONE_KHOROOS) continue;
    c.sort((a, b) => a - b);
    out[z] = c[Math.floor(c.length * CROWDED_SHARE)];
  }
  return out;
}

/** Өрсөлдөөн өндөр эсэх. null = анхааруулахгүй (эсвэл тооцох боломжгүй). Жингээс үл хамааран харуулна. */
export function isCrowded(f: KhorooFacts, t: CompetitionThresholds): boolean | undefined {
  const n = f.same_category, cut = f.zone ? t[f.zone] : undefined;
  if (n == null || cut == null) return undefined;
  return n >= 5 && n >= cut;
}

export function competitionAlert(f: KhorooFacts, bizLabel: string | null, t: CompetitionThresholds): string | null {
  if (!isCrowded(f, t)) return null;
  return `1 км дотор ${(bizLabel ?? "ижил төрлийн газар").toLowerCase()} ${f.same_category}`;
}
