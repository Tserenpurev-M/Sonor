"use client";

import type { ScoredKhoroo } from "@/lib/scoring";
import type { SegmentId } from "@/lib/businessTypes";
import { TIER_COLOR, mntShort } from "@/lib/format";
import { topStrengths } from "@/lib/explain";

interface Props {
  scored: ScoredKhoroo[];
  segment: SegmentId;
  compare: string[];
  hovered: string | null;
  title: string;
  onSelect: (id: string) => void;
  onCompare: (id: string) => void;
  onHover: (id: string | null) => void;
}

const LOW_COVERAGE = 0.6;

export default function RankedList({ scored, segment, compare, hovered, title, onSelect, onCompare, onHover }: Props) {
  const top = scored.slice(0, 10);
  return (
    <div className="p-4 animate-fade-in">
      <h2 className="text-lg font-extrabold leading-tight">{title}</h2>
      <p className="mt-1 text-xs text-slate-500">
        Оноо 100 хүртэл — өндөр байх тусам тохиромжтой. Хороон дээр дарж учрыг нь үзээрэй, «+» дарж 3 хүртэл хороог харьцуулаарай.
      </p>
      <ol className="mt-3 space-y-2">
        {top.map((s, i) => {
          const strengths = topStrengths(s, segment);
          const active = hovered === s.khoroo.id;
          const inCompare = compare.includes(s.khoroo.id);
          return (
            <li key={s.khoroo.id} className="flex items-stretch gap-1 animate-slide-up" style={{ animationDelay: `${i * 30}ms` }}
              onMouseEnter={() => onHover(s.khoroo.id)} onMouseLeave={() => onHover(null)}>
              <button
                onClick={() => onSelect(s.khoroo.id)}
                className={`group flex min-w-0 flex-1 items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition ${
                  active ? "border-emerald-400 bg-emerald-50/60 shadow-sm" : "border-slate-200 hover:border-emerald-300"}`}
              >
                <span className="w-5 shrink-0 text-center text-sm font-black text-slate-400">{s.rank}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{s.khoroo.name}</span>
                  <span className="mt-1 flex flex-wrap gap-1">
                    {strengths.map((t) => <Tag key={t} tone="emerald">{t}</Tag>)}
                    {s.overBudget === true && <Tag tone="red">Төсвөөс давна · {mntShort(s.monthlyRent)}</Tag>}
                    {s.coverage < LOW_COVERAGE && <Tag tone="amber">Мэдээлэл хангалтгүй</Tag>}
                  </span>
                </span>
                <span className="flex shrink-0 flex-col items-center">
                  <span className="grid h-11 w-11 place-items-center rounded-full text-base font-black text-white transition group-hover:scale-105"
                    style={{ background: TIER_COLOR[s.tier] }}>
                    {Math.round(s.score)}
                  </span>
                  <span className="mt-0.5 text-[10px] font-semibold text-slate-400">оноо</span>
                </span>
              </button>
              <button
                onClick={() => onCompare(s.khoroo.id)}
                aria-pressed={inCompare}
                title={inCompare ? "Харьцуулалтаас хасах" : "Харьцуулалтад нэмэх"}
                className={`flex w-11 shrink-0 flex-col items-center justify-center rounded-xl border text-[10px] font-bold transition ${
                  inCompare ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 text-slate-500 hover:border-slate-400 hover:text-slate-800"}`}
              >
                <span className="text-lg leading-none">{inCompare ? "✓" : "+"}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function Tag({ tone, children, title }: { tone: "red" | "amber" | "slate" | "emerald"; children: React.ReactNode; title?: string }) {
  const c = {
    red: "bg-red-50 text-red-700 ring-red-200",
    amber: "bg-amber-50 text-amber-800 ring-amber-200",
    slate: "bg-slate-100 text-slate-600 ring-slate-200",
    emerald: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  }[tone];
  return <span title={title} className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${c}`}>{children}</span>;
}
