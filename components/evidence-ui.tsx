"use client";

// Тоо бүрийн «хаанаас ирсэн бэ» шошго (дарахад тайлбар нээгдэнэ — утсанд title харагддаггүй)
// + «Өдрийн борлуулалтын жишээ тооцоолол».
import { useEffect, useRef, useState, type ReactNode } from "react";
import { BADGE, factBadge, factStatus, type BadgeKind, type FactKey } from "@/lib/dataStatus";
import { dailySales, parseInput } from "@/lib/breakeven";
import { num } from "@/lib/format";
import { Icon } from "./Icon";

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
        <Icon name={b.icon} className="h-3.5 w-3.5" />{b.label}<Icon name="info" className="h-3 w-3 opacity-60" />
      </button>
      {open && (
        <span role="tooltip"
          className={`absolute top-full z-30 mt-1 block w-64 max-w-[80vw] rounded-xl bg-slate-900 dark:bg-[#334155] p-3 text-left text-xs font-normal leading-snug text-white shadow-lg ${align === "right" ? "right-0" : "left-0"}`}>
          <b className="flex items-center gap-1.5"><Icon name={b.icon} className="h-4 w-4" />{b.label}</b>
          <span className="mt-1 block">{b.meaning}</span>
          {src && <span className="mt-1.5 block text-slate-300 dark:text-[#cbd5e1]">Эх сурвалж: {src.source} · {src.as_of}</span>}
          {src?.note && <span className="mt-0.5 block text-slate-300 dark:text-[#cbd5e1]">{src.note}</span>}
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
            <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 font-bold ring-1 whitespace-nowrap ${BADGE_STYLE[k]}`}><Icon name={BADGE[k].icon} className="h-3.5 w-3.5" />{BADGE[k].label}</span>
            <span>{BADGE[k].meaning}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** 150 / 36 100 → «0.4%»; 0.1%-иас бага бол «0.1%-иас бага». */
const shareOf = (part: number, whole: number) => {
  const pct = (part / whole) * 100;
  return pct < 0.1 ? "0.1%-иас бага" : `${pct < 10 ? Math.round(pct * 10) / 10 : Math.round(pct)}%`;
};
/** Тоо мөрийн дундуур тасрахгүй. */
const N = ({ children, bold = false }: { children: ReactNode; bold?: boolean }) =>
  <span className={`whitespace-nowrap ${bold ? "font-bold" : ""}`}>{children}</span>;

/** Хэрэглэгч өдөрт үйлчлүүлэх хүн, сагсны дунджаа оруулж өдрийн/сарын борлуулалтын жишээг харна. */
export function SalesEstimateCard({ people1km = null, placeName = null }: { people1km?: number | null; placeName?: string | null }) {
  const [customers, setCustomers] = useState("");
  const [basket, setBasket] = useState("");
  const c = parseInput(customers, "count"), b = parseInput(basket, "money");
  const r = c.value && b.value ? dailySales({ customers: c.value, basket: b.value }) : null;
  const field = (err: string | null) =>
    `w-full rounded-lg bg-white px-3 py-2 text-base tabular-nums ring-1 focus:outline-none focus:ring-2 ${err ? "ring-red-400 focus:ring-red-500" : "ring-slate-300 focus:ring-sky-500"}`;
  const Field = ({ label, ph, v, set, p }: { label: string; ph: string; v: string; set: (s: string) => void; p: { error: string | null } }) => (
    <label className="grid gap-1 text-xs font-bold text-slate-600">
      {label}
      <input inputMode="numeric" placeholder={ph} value={v} onChange={(e) => set(e.target.value)} className={field(p.error)} aria-invalid={!!p.error} />
      {p.error && <span className="font-normal text-red-700">{p.error}</span>}
    </label>
  );
  const residents = people1km != null && people1km > 0 ? Math.round(people1km / 100) * 100 : null;
  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200" aria-label="Өдрийн борлуулалтын жишээ тооцоолол">
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-sm font-extrabold"><Icon name="calculator" className="mr-1.5 text-slate-500" />Өдрийн борлуулалтын жишээ тооцоолол</h3>
        <FactTag k="calculator" value={1} align="right" />
      </div>
      <p className="mt-0.5 text-xs text-slate-500">
        Хоёр тоогоо оруулбал өдрийн нийт борлуулалт шууд гарна.
        {residents != null && <> Үйлчлүүлэгчийн тоог энэ газрын хүн амтай (1 км дотор <N bold>≈ {num(residents)}</N>) харьцуулж харуулна.</>}
      </p>
      <div className="mt-3 grid gap-2.5">
        {Field({ label: "1. Танайхаар өдөрт хэдэн хүн үйлчлүүлэх вэ?", ph: "жишээ: 150", v: customers, set: setCustomers, p: c })}
        {Field({ label: "2. Нэг үйлчлүүлэгчийн сагсны дундаж хэдэн ₮ вэ?", ph: "жишээ: 12 000", v: basket, set: setBasket, p: b })}
      </div>
      {r && c.value && (
        <div className="mt-3 rounded-xl bg-sky-50 p-3 ring-1 ring-sky-200" role="status">
          <div className="text-xs font-bold text-slate-600">3. Өдрийн нийт борлуулалт</div>
          <div className="text-2xl font-black tabular-nums">{num(r.daily)} ₮</div>
          <p className="mt-1 text-xs text-slate-700">
            <N>{num(c.value)}</N> үйлчлүүлэгч × <N>{num(b.value!)} ₮</N>. Сард (30 хоног) <N bold>{num(r.monthly)} ₮</N>.
          </p>
          {residents != null && people1km != null && (
            <p className="mt-2 border-t border-sky-200 pt-2 text-xs text-slate-700">
              {placeName ? `${placeName}: 1` : "Энэ газрын 1"} км дотор <N bold>≈ {num(residents)}</N> хүн амьдардаг.
              Өдөрт <N>{num(c.value)}</N> үйлчлүүлэгч гэдэг нь тэдний <N bold>{shareOf(c.value, people1km)}</N>.
              {c.value > people1km * 0.1 && " Энэ нь их өндөр таамаг — үйлчлүүлэгчийн тоогоо дахин бодоорой."}
              <span className="block text-slate-500">Оршин суугчаас гадна ажилчид, зорчигчид ч үйлчлүүлдэг тул зөвхөн жишиг.</span>
            </p>
          )}
        </div>
      )}
      {!r && !c.error && !b.error && (customers || basket) && (
        <p className="mt-2 text-xs text-slate-500">Хоёр асуултад хоёуланд нь хариулахад тооцоо гарна.</p>
      )}
      <p className="mt-2 text-[11px] leading-snug text-slate-500">
        Үйлчлүүлэгчийн тоо, сагсны дундаж нь <b>таны таамаг</b>. Шалгахын тулд газар дээр нь эсвэл ойролцоох ижил төрлийн газарт
        ажлын 2 өдөр, амралтын 1 өдөр өглөө, өдөр, оройн цагаар хэдэн хүн орж үйлчлүүлж байгааг тоолоорой.
      </p>
    </section>
  );
}
