// «ЯАГААД ИЙМ ОНООТОЙ ВЭ?» — үзүүлэлт бүрийг энгийн нэг өгүүлбэрээр.
// Оноо хорооны «гол цэгээс» (хүн амын төв) 1 км тойрогт бодогддог — өгүүлбэр бүр үүнийг хэлнэ.
// Жагсаалтаас сонгоход «Ойр орчим» хэсэг яг тэр цэгээс 1 км-ийг харуулдаг тул тоо нь таарна.
// Статистикийн нэр томьёо (интервал, магадлал, percentile) хэрэглэхгүй — тэр нь «Оноо хэрхэн бодогддог вэ?» цонхонд.

import type { Fit, FitKey, KhorooFacts } from "./fit.ts";

const num = (n: number) => n.toLocaleString("en-US").replace(/,/g, " ");
/** 0–100 хувийг энгийн үг болгоно: «хотын шилдэг 6%-д орно» (аудит 12-14: «94%-иас илүү» ойлгомжгүй байсан). */
export const standing = (v: number) =>
  v >= 50 ? `хотын шилдэг ${Math.max(1, 100 - v)}%-д орно` : v >= 25 ? "хотын дунджаас бага" : "хотын хамгийн бага хэсэгт";

export function whyLine(key: FitKey, v: number, f: KhorooFacts, bizLabel: string | null): string {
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
    const level = v >= 50 ? "өрсөлдөөн харьцангуй бага" : "өрсөлдөөн харьцангуй их";
    return `1 км дотор ${lower} ${n} — дэлгүүр, үйлчилгээний газруудын ${share}% нь ${lower}, ${level}`;
  }
  if (key === "bus_access") return `1 км дотор автобусны буудал ${f.bus_stops} — ${standing(v)}`;
  return `Түрээс төсөвт багтах байдал: 100-аас ${v}`;
}


// ── Жагсаалтын нэг мөр: хамгийн хүчтэй шалтгаан (өнгөт зураасны оронд, аудит 12-14) ──
const SHORT: Record<FitKey, string> = {
  activity: "худалдаа идэвхтэй",
  bus_access: "автобусны буудал ойр",
  density: "хүн ам нягт",
  similar: "ижил бизнесүүд төвлөрдөг бүс",
  low_competition: "өрсөлдөөн бага",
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

/** Өрсөлдөөн өндөр эсэх — жингээс үл хамааран харуулна (оноонд +1 болж нуугдаж байсан). */
export function competitionAlert(f: KhorooFacts, bizLabel: string | null): string | null {
  const v = f.pct.low_competition, n = f.same_category;
  if (v == null || n == null || n < 5 || v > 30) return null;
  return `1 км дотор ${(bizLabel ?? "ижил төрлийн газар").toLowerCase()} ${n}`;
}
