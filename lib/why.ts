// «ЯАГААД ИЙМ ОНООТОЙ ВЭ?» — үзүүлэлт бүрийг энгийн нэг өгүүлбэрээр.
// Оноо нь ХОРООНЫ ХИЛ доторх тоогоор бодогддог, «Ойр орчим» нь цэгээс РАДИУС доторх тоо.
// Хоёр зөрвөл (жишээ: хороонд кофе шоп 0, 1 км дотор 14) хоёуланг нь хэлж, буруу дүгнэлтээс сэргийлнэ.
// Статистикийн нэр томьёо (интервал, магадлал, percentile) хэрэглэхгүй — тэр нь «Оноо хэрхэн бодогддог вэ?» цонхонд.

import type { FitKey, KhorooFacts } from "./fit.ts";

export interface NearbyCounts { radius_m: number; same: number | null; bus: number }

const num = (n: number) => n.toLocaleString("en-US").replace(/,/g, " ");
const rl = (m: number) => (m >= 1000 ? `${m / 1000} км` : `${m} м`);
/** 0–100 хувийг энгийн үг болгоно. */
const standing = (v: number) => `204 хорооноос ${100 - v <= 5 ? "хамгийн дээд хэсэгт" : `${v}%-иас илүү`}`;

export function whyLine(key: FitKey, v: number, f: KhorooFacts, bizLabel: string | null, near: NearbyCounts | null): string {
  const what = bizLabel ?? "Ижил төрлийн газар";
  const lower = what.toLowerCase();
  if (key === "density")
    return `Хүн ам нягт: 1 км² талбайд ${num(Math.round(f.households_per_km2 ?? 0))} өрх — ${standing(v)}`;
  if (key === "activity")
    return `Худалдаа идэвхтэй: хороонд өөр ${f.other_commerce} дэлгүүр, үйлчилгээний газар — талбайдаа ногдох тоогоор ${standing(v)}`;
  if (key === "similar")
    return `${what} олонтой хороодтой төстэй — ${standing(v)}`;
  if (key === "low_competition") {
    const inside = f.same_category ?? 0;
    if (near?.same != null && near.same > inside)
      return `Хорооны хил дотор ${lower} ${inside} бүртгэгдсэн, гэхдээ ${rl(near.radius_m)} дотор ${near.same} байна — өрсөлдөгчөө газар дээр нь шалгаарай`;
    if (inside === 0) return `Хорооны хил дотор ${lower} бүртгэгдээгүй${near ? ", ойр орчимд ч алга" : ""} — өрсөлдөөн бага байж магадгүй`;
    return `Хорооны хил дотор ${lower} ${inside} — бусад хороотой харьцуулахад цөөн, ${standing(v)}`;
  }
  if (key === "bus_access") {
    const tail = near ? `, ${rl(near.radius_m)} дотор ${near.bus}` : "";
    return `Автобусны буудал: хороонд ${f.bus_stops}${tail} — талбайдаа ногдох тоогоор ${standing(v)}`;
  }
  return `Түрээс төсөвт багтах байдал: 100-аас ${v}`;
}
