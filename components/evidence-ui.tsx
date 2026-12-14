"use client";

// Тоо бүрийн «хаанаас ирсэн бэ» шошго (дарахад тайлбар нээгдэнэ — утсанд title харагддаггүй)
// + «Өдөрт хэдэн хүн хэрэгтэй вэ?» тооцоолуур.
import { useEffect, useRef, useState } from "react";
import { BADGE, factBadge, factStatus, type BadgeKind, type FactKey } from "@/lib/dataStatus";
import { breakEven, parseInput } from "@/lib/breakeven";
import { num } from "@/lib/format";

const BADGE_STYLE: Record<BadgeKind, string> = {
  official: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  map: "bg-lime-50 text-lime-900 ring-lime-300",
  listing: "bg-orange-50 text-orange-900 ring-orange-200",
  estimate: "bg-sky-50 text-sky-800 ring-sky-200",
  yours: "bg-amber-50 text-amber-900 ring-amber-200",
  counted: "bg-violet-50 text-violet-800 ring-violet-200",
  missing: "bg-slate-100 text-slate-600 ring-slate-300",
  conflict: "bg-red-50 text-red-800 ring-red-200",
};

/** Дарахад «энэ тоо юу вэ» тайлбар доор нь гарна. align: тайлбарын хайрцаг аль ирмэгээс эхлэх. */
export function FactTag({ k, value, align = "left" }: { k: FactKey | "calculator"; value: number | null | undefined; align?: "left" | "right" }) {
  const b = factBadge(k, value);
  const src = k !== "calculator" && b.kind !== "missing" ? factStatus(k, value) : null;
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: Event) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", off);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", off); document.removeEventListener("keydown", esc); };
  }, [open]);
  return (
    <span ref={ref} className="relative inline-block max-w-full align-middle">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open}
        aria-label={`${b.label} — энэ тоо юу гэсэн үг вэ?`}
        className={`inline-flex min-h-6 max-w-full items-center gap-1 rounded-full px-2 py-1 text-[11px] font-bold ring-1 whitespace-nowrap max-[340px]:whitespace-normal max-[340px]:text-[10px] ${BADGE_STYLE[b.kind]}`}>
        <span aria-hidden>{b.icon}</span>{b.label}<span aria-hidden className="opacity-60">ⓘ</span>
      </button>
      {open && (
        <span role="tooltip"
          className={`absolute top-full z-30 mt-1 block w-64 max-w-[80vw] rounded-xl bg-slate-900 p-3 text-left text-xs font-normal leading-snug text-white shadow-lg ${align === "right" ? "right-0" : "left-0"}`}>
          <b className="block">{b.icon} {b.label}</b>
          <span className="mt-1 block">{b.meaning}</span>
          {src && <span className="mt-1.5 block text-slate-300">Эх сурвалж: {src.source} · {src.as_of}</span>}
          {src?.note && <span className="mt-0.5 block text-slate-300">{src.note}</span>}
        </span>
      )}
    </span>
  );
}

/** Хуудасны доор: тэмдэг бүр юу гэсэн үг вэ (энгийн тайлбартай). */
export function StatusLegend() {
  const shown: BadgeKind[] = ["official", "map", "estimate", "yours", "missing"];
  return (
    <section className="rounded-2xl bg-white p-3 ring-1 ring-slate-200" aria-label="Тэмдгийн тайлбар">
      <h3 className="text-xs font-extrabold text-slate-700">Тоо бүрийн хажуудах тэмдэг юу гэсэн үг вэ?</h3>
      <ul className="mt-2 space-y-1.5">
        {shown.map((k) => (
          <li key={k} className="flex items-start gap-2 text-[11px] leading-snug text-slate-600">
            <span className={`shrink-0 rounded-full px-2 py-0.5 font-bold ring-1 whitespace-nowrap ${BADGE_STYLE[k]}`}>{BADGE[k].icon} {BADGE[k].label}</span>
            <span>{BADGE[k].meaning}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Хэрэглэгч өөрийн таамгаа оруулж, өдөрт хэдэн хүн хажуугаар өнгөрөх хэрэгтэйг харна. */
/** 2 800 / 36 100 → «8%»; 1%-иас бага бол «1%-иас бага». */
const shareOf = (part: number, whole: number) => {
  const pct = (part / whole) * 100;
  return pct < 1 ? "1%-иас бага" : `${pct < 10 ? Math.round(pct * 10) / 10 : Math.round(pct)}%`;
};

export function BreakEvenCard({ people1km = null, placeName = null }: { people1km?: number | null; placeName?: string | null }) {
  const [ticket, setTicket] = useState("");
  const [target, setTarget] = useState("");
  const [conv, setConv] = useState("");
  const t = parseInput(ticket, "money"), g = parseInput(target, "money"), c = parseInput(conv, "percent");
  const r = t.value && g.value && c.value ? breakEven({ ticket: t.value, targetDaily: g.value, conversionPct: c.value }) : null;
  const field = (err: string | null) =>
    `w-full rounded-lg bg-white px-3 py-2 text-base tabular-nums ring-1 focus:outline-none focus:ring-2 ${err ? "ring-red-400 focus:ring-red-500" : "ring-slate-300 focus:ring-sky-500"}`;
  const Field = ({ label, ph, v, set, p, mode }: { label: string; ph: string; v: string; set: (s: string) => void; p: { error: string | null }; mode: "numeric" | "decimal" }) => (
    <label className="grid gap-1 text-xs font-bold text-slate-600">
      {label}
      <input inputMode={mode} placeholder={ph} value={v} onChange={(e) => set(e.target.value)} className={field(p.error)} aria-invalid={!!p.error} />
      {p.error && <span className="font-normal text-red-700">{p.error}</span>}
    </label>
  );
  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200" aria-label="Өдөрт хэдэн хүн хэрэгтэй вэ">
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-sm font-extrabold">🧮 Өдөрт хэдэн хүн хажуугаар өнгөрөх хэрэгтэй вэ?</h3>
        <FactTag k="calculator" value={1} align="right" />
      </div>
      <p className="mt-0.5 text-xs text-slate-500">
        Өөрийн бизнесийн тоог оруулбал зорилгодоо хүрэхэд хэдэн хүн хэрэгтэйг тооцно.
        {people1km != null && people1km > 0 && <> Хариуг энэ газрын хүн амтай (1 км дотор ≈ <b>{num(Math.round(people1km / 100) * 100)}</b>) харьцуулж харуулна.</>}
      </p>
      <div className="mt-3 grid gap-2.5">
        {Field({ label: "Нэг худалдан авалт дунджаар хэдэн ₮ вэ?", ph: "жишээ: 12 000", v: ticket, set: setTicket, p: t, mode: "numeric" })}
        {Field({ label: "Өдөрт хэдэн ₮-ийн борлуулалт хийх зорилготой вэ?", ph: "жишээ: 1 000 000", v: target, set: setTarget, p: g, mode: "numeric" })}
        {Field({ label: "Хажуугаар өнгөрсөн 100 хүнээс хэд нь орж худалдан авах вэ?", ph: "жишээ: 3", v: conv, set: setConv, p: c, mode: "decimal" })}
      </div>
      {r && (
        <div className="mt-3 rounded-xl bg-sky-50 p-3 ring-1 ring-sky-200" role="status">
          <div className="text-2xl font-black tabular-nums">{num(r.footTraffic)} хүн</div>
          <div className="text-xs text-slate-600">өдөрт хажуугаар өнгөрөх хэрэгтэй</div>
          <p className="mt-2 text-xs text-slate-700">
            Үүнээс <b>{num(r.transactions)}</b> нь худалдан авбал өдөрт <b>{num(r.daily)} ₮</b>, сард (30 хоног) <b>{num(r.monthly)} ₮</b>.
          </p>
          {people1km != null && people1km > 0 && (
            <p className="mt-2 border-t border-sky-200 pt-2 text-xs text-slate-700">
              {placeName ? `${placeName}: 1` : "Энэ газрын 1"} км дотор ≈ <b>{num(Math.round(people1km / 100) * 100)}</b> хүн амьдардаг.
              Өдөр бүр тэдний <b>{shareOf(r.footTraffic, people1km)}</b>-тай тэнцэх хүн таны хаалганы өмнүүр өнгөрөх хэрэгтэй.
              {r.footTraffic > people1km * 0.2 && " Энэ нь их өндөр — зорилгоо эсвэл байршлаа дахин бодоорой."}
              <span className="block text-slate-500">Оршин суугч бүр өнгөрдөггүй, ажилчид, зорчигчид ч өнгөрдөг тул зөвхөн жишиг.</span>
            </p>
          )}
        </div>
      )}
      {!r && !t.error && !g.error && !c.error && (ticket || target || conv) && (
        <p className="mt-2 text-xs text-slate-500">Гурван асуултад бүгдэд нь хариулахад тооцоо гарна.</p>
      )}
      <p className="mt-2 text-[11px] leading-snug text-slate-500">
        Энэ газрын бодит урсгал одоогоор <b>хэмжээгүй</b>. Шалгахын тулд газар дээр нь ажлын 2 өдөр, амралтын 1 өдөр
        өглөө, өдөр, оройн цагаар хажуугаар өнгөрөх хүнийг тоолоорой.
      </p>
    </section>
  );
}
