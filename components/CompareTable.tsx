"use client";

import type { ScoredKhoroo } from "@/lib/scoring";
import { TIER_COLOR, mnt, num } from "@/lib/format";

interface Props {
  items: ScoredKhoroo[];
  total: number;
  onRemove: (id: string) => void;
  onOpen: (id: string) => void;
}

export default function CompareTable({ items, total, onRemove, onOpen }: Props) {
  if (items.length === 0) return null;
  const metricKeys = items[0].metrics.map((m) => m.key);
  const best = (vals: (number | null)[]) => {
    const v = vals.filter((x): x is number => x != null);
    return v.length > 1 ? Math.max(...v) : null;
  };
  const scoreBest = best(items.map((s) => s.score));

  return (
    <section className="mx-3 md:mx-4 mb-4 rounded-xl bg-white ring-1 ring-slate-200">
      <div className="flex items-center justify-between px-3 md:px-4 pt-3">
        <h2 className="text-lg font-extrabold">Харьцуулалт ({items.length}/3)</h2>
        {items.length < 2 && <span className="text-xs text-slate-500">Дахиад 1–2 хороо сонгоно уу</span>}
      </div>
      <div className="overflow-x-auto p-3 md:p-4">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="text-left">
              <th className="w-56 pb-2 text-xs font-bold text-slate-500">Үзүүлэлт</th>
              {items.map((s) => (
                <th key={s.khoroo.id} className="pb-2 align-top">
                  <button onClick={() => onOpen(s.khoroo.id)} className="font-extrabold hover:underline text-left">{s.khoroo.name}</button>
                  <button onClick={() => onRemove(s.khoroo.id)} className="ml-2 text-xs text-slate-400 hover:text-red-600" aria-label="Хасах">✕</button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            <Row label="Нийт оноо">
              {items.map((s) => (
                <td key={s.khoroo.id} className="py-2">
                  <span className="inline-grid h-9 w-9 place-items-center rounded-full font-black text-white" style={{ background: TIER_COLOR[s.tier] }}>{Math.round(s.score)}</span>
                  <span className="ml-2 text-xs text-slate-500">#{s.rank}/{total}</span>
                  {scoreBest != null && s.score === scoreBest && <span className="ml-1 text-xs font-bold text-emerald-700">★ шилдэг</span>}
                </td>
              ))}
            </Row>
            {metricKeys.map((key) => {
              const vals = items.map((s) => s.metrics.find((m) => m.key === key)!.normalized);
              const b = best(vals);
              return (
                <Row key={key} label={items[0].metrics.find((m) => m.key === key)!.label}>
                  {items.map((s) => {
                    const m = s.metrics.find((x) => x.key === key)!;
                    return (
                      <td key={s.khoroo.id} className="py-2 align-top">
                        {m.normalized == null ? <span className="text-amber-700 text-xs font-semibold">өгөгдөлгүй</span> : (
                          <>
                            <span className={`font-black tabular-nums ${b != null && m.normalized === b ? "text-emerald-700" : ""}`}>{m.normalized}</span>
                            <span className="text-xs text-slate-400">/100</span>
                            <div className="text-[11px] text-slate-500 leading-tight">{m.rawLabel}</div>
                          </>
                        )}
                      </td>
                    );
                  })}
                </Row>
              );
            })}
            <Row label="Сарын түрээс (тооцоо)">
              {items.map((s) => (
                <td key={s.khoroo.id} className="py-2">
                  {s.monthlyRent == null ? <span className="text-xs text-slate-500">тодорхойгүй</span> : (
                    <span className={s.overBudget ? "font-bold text-red-700" : "font-bold"}>{mnt(s.monthlyRent)}{s.overBudget ? " · төсвөөс давсан" : ""}</span>
                  )}
                </td>
              ))}
            </Row>
            <Row label="Өгөгдлийн бүрэн байдал">
              {items.map((s) => <td key={s.khoroo.id} className="py-2">{num(s.khoroo.data_quality.score, 1)}/{s.khoroo.data_quality.of}</td>)}
            </Row>
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <tr>
      <th scope="row" className="py-2 pr-3 text-left text-xs font-bold text-slate-600 align-top">{label}</th>
      {children}
    </tr>
  );
}
