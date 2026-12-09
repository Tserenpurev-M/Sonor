"use client";

// Хоёр байршлын харьцуулалт — оноо, эрэмбэ, «ялагч» байхгүй. Үзүүлэлт бүр тусдаа.
import type { LocationAnalysis } from "@/lib/analysis";
import { compareLocations } from "@/lib/compare";
import { POI_LABEL } from "@/lib/businessTypes";
import { SIDE_COLOR } from "@/lib/format";

export default function ComparePanel({ a, b, embedded = false }: { a: LocationAnalysis; b: LocationAnalysis; embedded?: boolean }) {
  const full = compareLocations(a, b);
  // Нарийн самбарт зөвхөн шийдвэрт хэрэгтэй мөрүүдийг энгийн нэрээр (техник мөрүүд «Мэдээлэл хаанаас вэ?»-д бий)
  const PLAIN: Record<string, string> = {
    population: "Хүн ам (хороо)", households: "Өрх (хороо)",
    poi_total: `Ойр орчмын газрууд (${a.poi.radius_m < 1000 ? `${a.poi.radius_m} м` : `${a.poi.radius_m / 1000} км`})`,
    same_category: "Үүнээс ижил төрлийн",
  };
  const c = embedded
    ? { ...full, rows: full.rows.filter((r) => r.key in PLAIN).map((r) => ({ ...r, label: PLAIN[r.key], note: null })) }
    : full;
  const head = (side: "A" | "B", x: LocationAnalysis) => (
    <th className="px-3 py-2 text-left align-bottom">
      <span className="inline-flex items-center gap-1.5">
        <span className="grid h-5 w-5 place-items-center rounded-full text-[11px] font-extrabold text-white" style={{ background: SIDE_COLOR[side] }}>{side === "A" ? "А" : "Б"}</span>
        <span className="font-extrabold">{x.khoroo?.name ?? "Хороо тодорхойгүй"}</span>
      </span>
    </th>
  );
  const dot = (side: "A" | "B", x: LocationAnalysis) => (
    <span className="inline-flex items-center gap-1.5"><Badge side={side} /><b>{x.khoroo?.name ?? "Хороо тодорхойгүй"}</b></span>
  );
  return (
    <section className={embedded ? "animate-fade-in" : "mx-3 md:mx-4 mb-4 rounded-2xl bg-white p-4 ring-1 ring-slate-200 animate-fade-in"} aria-label="Байршлын харьцуулалт">
      {!embedded && <h2 className="text-lg font-extrabold">Байршлын харьцуулалт</h2>}
      <p className="text-xs text-slate-500">Үзүүлэлт бүрийг зэрэгцүүлэв. Шийдвэрийг та гаргана.</p>
      {/* Нарийн самбарт (embedded) болон mobile-д үзүүлэлт бүр тусдаа карт */}
      <div className={`mt-3 ${embedded ? "" : "md:hidden"}`}>
        <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">{dot("A", a)}{dot("B", b)}</div>
        <ul className="space-y-2">
          {c.rows.map((r) => (
            <li key={r.key} className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
              <div className="text-xs font-bold text-slate-600">{r.label}</div>
              <div className="mt-1 grid grid-cols-2 gap-2 text-sm">
                <div className="flex items-start gap-1.5"><Badge side="A" /><span className="tabular-nums">{r.a}</span></div>
                <div className="flex items-start gap-1.5"><Badge side="B" /><span className="tabular-nums">{r.b}</span></div>
              </div>
              {r.note && <div className="mt-1 text-xs text-slate-500">{r.note}</div>}
            </li>
          ))}
        </ul>
      </div>
      <div className={`mt-3 hidden overflow-x-auto ${embedded ? "" : "md:block"}`}>
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-slate-50 text-xs text-slate-600">
            <tr><th className="px-3 py-2 text-left">Үзүүлэлт</th>{head("A", a)}{head("B", b)}<th className="px-3 py-2 text-left">Тэмдэглэл</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {c.rows.map((r) => (
              <tr key={r.key}>
                <td className="px-3 py-2 text-xs font-bold text-slate-600">{r.label}</td>
                <td className="px-3 py-2 tabular-nums">{r.a}</td>
                <td className="px-3 py-2 tabular-nums">{r.b}</td>
                <td className="px-3 py-2 text-xs text-slate-600">{r.note ?? ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!embedded && <details className="mt-3">
        <summary className="cursor-pointer text-sm font-bold">Ойр орчмын газрууд төрлөөр</summary>
        <table className="mt-2 w-full max-w-lg text-xs">
          <thead className="text-slate-500"><tr><th className="py-1 text-left">Ангилал</th><th className="py-1 text-right">А</th><th className="py-1 text-right">Б</th></tr></thead>
          <tbody>{c.categories.map((x) => (
            <tr key={x.kind}><td className="py-0.5">{POI_LABEL[x.kind]}</td><td className="py-0.5 text-right tabular-nums">{x.a}</td><td className="py-0.5 text-right tabular-nums">{x.b}</td></tr>
          ))}</tbody>
        </table>
      </details>}
      {!embedded && <ul className="mt-3 list-disc space-y-0.5 rounded-xl bg-amber-50 py-2 pl-7 pr-3 text-xs text-amber-900">
        {c.cautions.map((t) => <li key={t}>{t}</li>)}
      </ul>}
    </section>
  );
}

function Badge({ side }: { side: "A" | "B" }) {
  return (
    <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] font-extrabold text-white" style={{ background: SIDE_COLOR[side] }}>
      {side === "A" ? "А" : "Б"}
    </span>
  );
}
