"use client";

import { useState } from "react";
import { BUSINESS_TYPES, SEGMENTS, getBusinessType, type SegmentId } from "@/lib/businessTypes";
import type { Criteria } from "@/lib/scoring";

interface Props {
  initial: Criteria;
  onSubmit: (c: Criteria) => void;
  compact?: boolean;
  submitLabel: string;
}

export default function CriteriaForm({ initial, onSubmit, compact, submitLabel }: Props) {
  const [c, setC] = useState<Criteria>(initial);
  const set = <K extends keyof Criteria>(k: K, v: Criteria[K]) => setC((p) => ({ ...p, [k]: v }));

  const field = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20";
  const label = "block text-xs font-bold text-slate-600 mb-1";

  return (
    <form
      onSubmit={(e) => { e.preventDefault(); onSubmit(c); }}
      className={compact ? "grid grid-cols-2 md:grid-cols-[1.2fr_1fr_0.7fr_1.2fr_auto] gap-2 items-end" : "grid gap-4"}
    >
      <div>
        <label className={label} htmlFor="bt">Бизнесийн төрөл</label>
        <select
          id="bt" className={field} value={c.businessType}
          onChange={(e) => {
            const bt = getBusinessType(e.target.value);
            setC((p) => ({ ...p, businessType: bt.id, ...(compact ? {} : { areaM2: bt.defaultAreaM2, budget: bt.defaultBudget }) }));
          }}
        >
          {BUSINESS_TYPES.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
        </select>
      </div>
      <div>
        <label className={label} htmlFor="budget">Сарын түрээсийн дээд төсөв (₮)</label>
        <input
          id="budget" className={field} type="number" min={0} step={100000} value={c.budget}
          onChange={(e) => set("budget", Number(e.target.value))}
        />
      </div>
      <div>
        <label className={label} htmlFor="area">Талбай (м²)</label>
        <input
          id="area" className={field} type="number" min={5} max={2000} value={c.areaM2}
          onChange={(e) => set("areaM2", Number(e.target.value))}
        />
      </div>
      <div className={compact ? "" : ""}>
        <span className={label}>Зорилтот хэрэглэгч</span>
        {compact ? (
          <select className={field} value={c.segment} onChange={(e) => set("segment", e.target.value as SegmentId)} aria-label="Зорилтот хэрэглэгч">
            {SEGMENTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {SEGMENTS.map((s) => (
              <button
                type="button" key={s.id} onClick={() => set("segment", s.id)}
                className={`rounded-lg border px-3 py-2 text-sm font-semibold transition ${c.segment === s.id ? "border-emerald-500 bg-emerald-50 text-emerald-800" : "border-slate-300 hover:border-slate-400"}`}
              >
                {s.label}
              </button>
            ))}
          </div>
        )}
      </div>
      <button
        type="submit"
        className={`rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 ${compact ? "col-span-2 md:col-span-1" : "mt-1"}`}
      >
        {submitLabel}
      </button>
    </form>
  );
}
