"use client";

import type { ScoredKhoroo } from "@/lib/scoring";
import type { SegmentId } from "@/lib/businessTypes";
import { TIER_COLOR, mntShort } from "@/lib/format";
import { VERDICT, metricQuestion, rating, reliability } from "@/lib/explain";
import { Tag } from "./RankedList";

interface Props {
  items: ScoredKhoroo[];
  total: number;
  segment: SegmentId;
  onRemove: (id: string) => void;
  onOpen: (id: string) => void;
}

export default function CompareTable({ items, total, segment, onRemove, onOpen }: Props) {
  if (items.length === 0) return null;
  const metricKeys = items[0].metrics.map((m) => m.key);
  const best = (vals: (number | null)[]) => {
    const v = vals.filter((x): x is number => x != null);
    return v.length > 1 ? Math.max(...v) : null;
  };
  const scoreBest = best(items.map((s) => s.score));
  const winner = scoreBest == null ? null : items.find((s) => s.score === scoreBest)!;

  return (
    <section className="mx-3 md:mx-4 mb-4 rounded-2xl bg-white ring-1 ring-slate-200 animate-slide-up">
      <div className="px-4 pt-4">
        <h2 className="text-lg font-extrabold">Хороодыг харьцуулах</h2>
        <p className="text-xs text-slate-500">
          {items.length < 2
            ? "Харьцуулахын тулд жагсаалтаас дахиад 1–2 хороо нэмнэ үү."
            : <>★ = тухайн мөрөнд хамгийн сайн. {winner && <>Нийт дүнгээр <b className="text-slate-700">{winner.khoroo.name}</b> тэргүүлж байна.</>}</>}
        </p>
      </div>
      <div className="overflow-x-auto p-4">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="text-left">
              <th className="w-52 pb-3" />
              {items.map((s) => (
                <th key={s.khoroo.id} className="pb-3 pr-3 align-top">
                  <div className="flex items-start gap-1">
                    <button onClick={() => onOpen(s.khoroo.id)} className="text-left font-extrabold leading-tight hover:underline">{s.khoroo.name}</button>
                    <button onClick={() => onRemove(s.khoroo.id)} aria-label={`${s.khoroo.name} хасах`} title="Хасах"
                      className="grid h-5 w-5 shrink-0 place-items-center rounded-full text-xs text-slate-400 transition hover:bg-red-50 hover:text-red-600">✕</button>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            <Row label="Нийт дүн">
              {items.map((s) => (
                <td key={s.khoroo.id} className="py-3 pr-3">
                  <div className="flex items-center gap-2">
                    <span className="inline-grid h-10 w-10 place-items-center rounded-full font-black text-white" style={{ background: TIER_COLOR[s.tier] }}>{Math.round(s.score)}</span>
                    <div className="leading-tight">
                      <div className="font-bold" style={{ color: TIER_COLOR[s.tier] }}>{VERDICT[s.tier].word}{scoreBest != null && s.score === scoreBest && " ★"}</div>
                      <div className="text-xs text-slate-500">{total} хорооноос {s.rank}-р байр</div>
                    </div>
                  </div>
                </td>
              ))}
            </Row>
            {metricKeys.map((key) => {
              const b = best(items.map((s) => s.metrics.find((m) => m.key === key)!.normalized));
              return (
                <Row key={key} label={metricQuestion(key, segment)}>
                  {items.map((s) => {
                    const m = s.metrics.find((x) => x.key === key)!;
                    const r = rating(m.normalized);
                    const isBest = b != null && m.normalized === b;
                    return (
                      <td key={s.khoroo.id} className="py-2.5 pr-3 align-top">
                        <div className="flex items-center gap-2">
                          <span className="rounded-full px-2 py-0.5 text-[11px] font-extrabold" style={{ color: r.color, background: r.bg }}>{r.word}</span>
                          {isBest && <span className="text-xs font-bold text-emerald-700">★</span>}
                        </div>
                        {m.normalized != null && (
                          <>
                            <div className="mt-1 h-1.5 w-full max-w-[160px] rounded-full bg-slate-100">
                              <div className="h-1.5 rounded-full transition-[width] duration-700" style={{ width: `${Math.max(m.normalized, 3)}%`, background: r.color }} />
                            </div>
                            <div className="mt-1 text-[11px] leading-snug text-slate-500">{m.rawLabel}</div>
                          </>
                        )}
                      </td>
                    );
                  })}
                </Row>
              );
            })}
            <Row label="Сарын түрээс (таамаг)">
              {items.map((s) => (
                <td key={s.khoroo.id} className="py-2.5 pr-3">
                  {s.monthlyRent == null ? <span className="text-xs text-slate-500">Мэдээлэл алга</span> : (
                    <span className={s.overBudget ? "font-bold text-red-700" : "font-bold"}>~{mntShort(s.monthlyRent)}{s.overBudget ? " · төсвөөс давна" : ""}</span>
                  )}
                </td>
              ))}
            </Row>
            <Row label="Дүн хэр найдвартай вэ?">
              {items.map((s) => {
                const r = reliability(s.khoroo.data_quality);
                return <td key={s.khoroo.id} className="py-2.5 pr-3"><Tag tone={r.tone}>{r.word}</Tag></td>;
              })}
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
      <th scope="row" className="py-2.5 pr-3 text-left text-xs font-bold text-slate-600 align-top">{label}</th>
      {children}
    </tr>
  );
}
