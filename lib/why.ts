// «ЯАГААД ИЙМ ОНООТОЙ ВЭ?» — үзүүлэлт бүрийг энгийн нэг өгүүлбэрээр.
// Оноо хорооны «гол цэгээс» (хүн амын төв) 1 км тойрогт бодогддог — өгүүлбэр бүр үүнийг хэлнэ.
// Жагсаалтаас сонгоход «Ойр орчим» хэсэг яг тэр цэгээс 1 км-ийг харуулдаг тул тоо нь таарна.
// Статистикийн нэр томьёо (интервал, магадлал, percentile) хэрэглэхгүй — тэр нь «Оноо хэрхэн бодогддог вэ?» цонхонд.

import type { FitKey, KhorooFacts } from "./fit.ts";

const num = (n: number) => n.toLocaleString("en-US").replace(/,/g, " ");
/** 0–100 хувийг энгийн үг болгоно. */
const standing = (v: number) => `204 хорооноос ${100 - v <= 5 ? "хамгийн дээд хэсэгт" : `${v}%-иас илүү`}`;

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
    const level = v >= 50 ? `өрсөлдөөн харьцангуй бага (204 хорооны ${v}%-иас бага)` : `өрсөлдөөн харьцангуй их (204 хорооны ${100 - v}%-иас их)`;
    return `1 км дотор ${lower} ${n} — дэлгүүр, үйлчилгээний газруудын ${share}% нь ${lower}, ${level}`;
  }
  if (key === "bus_access") return `1 км дотор автобусны буудал ${f.bus_stops} — ${standing(v)}`;
  return `Түрээс төсөвт багтах байдал: 100-аас ${v}`;
}
