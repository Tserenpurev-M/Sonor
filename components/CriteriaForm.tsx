"use client";

import { useEffect, useRef, useState } from "react";
import { BUSINESS_TYPES, SEGMENTS, getBusinessType, type SegmentId } from "@/lib/businessTypes";
import type { Criteria } from "@/lib/scoring";
import { mntShort } from "@/lib/format";

interface Props {
  initial: Criteria;
  onSubmit: (c: Criteria) => void;
  /** Дээд мөрний товч хувилбар: өөрчлөлт шууд хэрэгжинэ (товч дарах шаардлагагүй) */
  compact?: boolean;
  submitLabel?: string;
}

const digits = (s: string) => Number(s.replace(/\D/g, "")) || 0;
const spaced = (n: number) => (n ? n.toLocaleString("en-US").replace(/,/g, " ") : "");

export default function CriteriaForm({ initial, onSubmit, compact, submitLabel }: Props) {
  const [c, setC] = useState<Criteria>(initial);
  const set = <K extends keyof Criteria>(k: K, v: Criteria[K]) => setC((p) => ({ ...p, [k]: v }));
  const valid = c.budget > 0 && c.areaM2 >= 5;

  // compact: өөрчлөлтийг 350 мс хүлээгээд автоматаар хэрэгжүүлнэ (тоо бичих үед тасалдахгүй)
  const first = useRef(true);
  useEffect(() => {
    if (!compact) return;
    if (first.current) { first.current = false; return; }
    if (!valid) return;
    const t = setTimeout(() => onSubmit(c), 350);
    return () => clearTimeout(t);
  }, [c, compact, valid, onSubmit]);

  const field = "w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm transition focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-500/15";
  const label = "block text-sm font-bold text-slate-800";
  const hint = "mt-0.5 mb-2 text-xs text-slate-500";

  if (compact) {
    const small = "block text-[11px] font-bold text-slate-500 mb-0.5";
    return (
      <div className="grid grid-cols-2 md:grid-cols-[1.3fr_1.2fr_0.7fr_1.2fr] gap-2 items-end">
        <div>
          <label className={small} htmlFor="bt-c">Бизнес</label>
          <select id="bt-c" className={field} value={c.businessType} onChange={(e) => set("businessType", e.target.value)}>
            {BUSINESS_TYPES.map((b) => <option key={b.id} value={b.id}>{b.icon} {b.label}</option>)}
          </select>
        </div>
        <div>
          <label className={small} htmlFor="budget-c">Сарын түрээсийн төсөв</label>
          <div className="relative">
            <input id="budget-c" className={`${field} pr-16`} inputMode="numeric" value={spaced(c.budget)}
              onChange={(e) => set("budget", digits(e.target.value))} />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">{mntShort(c.budget)}</span>
          </div>
        </div>
        <div>
          <label className={small} htmlFor="area-c">Талбай</label>
          <div className="relative">
            <input id="area-c" className={`${field} pr-9`} inputMode="numeric" value={c.areaM2 || ""}
              onChange={(e) => set("areaM2", digits(e.target.value))} />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">м²</span>
          </div>
        </div>
        <div>
          <label className={small} htmlFor="seg-c">Гол үйлчлүүлэгч</label>
          <select id="seg-c" className={field} value={c.segment} onChange={(e) => set("segment", e.target.value as SegmentId)}>
            {SEGMENTS.map((s) => <option key={s.id} value={s.id}>{s.icon} {s.label}</option>)}
          </select>
        </div>
      </div>
    );
  }

  const card = (active: boolean) =>
    `flex items-center gap-2 rounded-xl border-2 px-3 py-3 text-left text-sm font-bold transition active:scale-[0.98] ${
      active ? "border-emerald-500 bg-emerald-50 text-emerald-900 shadow-sm" : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"}`;

  return (
    <form onSubmit={(e) => { e.preventDefault(); if (valid) onSubmit(c); }} className="grid gap-6">
      <fieldset>
        <legend className={label}>1. Ямар бизнес нээх вэ?</legend>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {BUSINESS_TYPES.map((b) => (
            <button type="button" key={b.id} aria-pressed={c.businessType === b.id} className={card(c.businessType === b.id)}
              onClick={() => setC((p) => ({ ...p, businessType: b.id, areaM2: b.defaultAreaM2, budget: b.defaultBudget }))}>
              <span className="text-xl" aria-hidden>{b.icon}</span>{b.label}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className={label}>2. Гол үйлчлүүлэгч тань хэн бэ?</legend>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {SEGMENTS.map((s) => (
            <button type="button" key={s.id} aria-pressed={c.segment === s.id} className={card(c.segment === s.id)} onClick={() => set("segment", s.id)}>
              <span className="text-xl" aria-hidden>{s.icon}</span>{s.label}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-[1.4fr_1fr]">
        <div>
          <label className={label} htmlFor="budget">3. Сард түрээсэнд хэдийг зарцуулж чадах вэ?</label>
          <p className={hint}>Хамгийн их дүн. Төсвөөс давсан хороог хасахгүй, тэмдэглэнэ.</p>
          <div className="relative">
            <input id="budget" className={`${field} pr-24 text-base`} inputMode="numeric" value={spaced(c.budget)}
              onChange={(e) => set("budget", digits(e.target.value))} placeholder="4 000 000" />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-emerald-700">{mntShort(c.budget)}</span>
          </div>
        </div>
        <div>
          <label className={label} htmlFor="area">4. Хэдэн м² талбай хэрэгтэй вэ?</label>
          <p className={hint}>{getBusinessType(c.businessType).label}: ихэвчлэн {getBusinessType(c.businessType).defaultAreaM2} м² орчим</p>
          <div className="relative">
            <input id="area" className={`${field} pr-10 text-base`} inputMode="numeric" value={c.areaM2 || ""}
              onChange={(e) => set("areaM2", digits(e.target.value))} placeholder="60" />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-400">м²</span>
          </div>
        </div>
      </div>

      <button type="submit" disabled={!valid}
        className="rounded-xl bg-emerald-600 px-4 py-3.5 text-base font-extrabold text-white shadow-sm transition hover:bg-emerald-700 active:scale-[0.99] disabled:opacity-40">
        {submitLabel ?? "Шинжилгээ хийх"} →
      </button>
    </form>
  );
}
