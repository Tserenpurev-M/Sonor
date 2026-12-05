"use client";

import type { ScoredKhoroo } from "@/lib/scoring";
import { TIER_COLOR, mnt } from "@/lib/format";

interface Props {
  scored: ScoredKhoroo[];
  budget: number;
  compare: string[];
  title: string;
  onSelect: (id: string) => void;
  onCompare: (id: string) => void;
}

export default function RankedList({ scored, compare, title, onSelect, onCompare }: Props) {
  const top = scored.slice(0, 10);
  return (
    <div className="p-3 md:p-4">
      <h2 className="text-lg font-extrabold">{title}</h2>
      <p className="mt-0.5 text-xs text-slate-500">Хороон дээр дарж дэлгэрэнгүй, AI тайлан харна. ☐ — харьцуулахад нэмнэ (3 хүртэл).</p>
      <ol className="mt-3 space-y-2">
        {top.map((s) => (
          <li key={s.khoroo.id} className="flex items-stretch gap-2">
            <button
              onClick={() => onSelect(s.khoroo.id)}
              className="flex min-w-0 flex-1 items-center gap-3 rounded-xl border border-slate-200 px-3 py-2 text-left hover:border-emerald-400 hover:bg-emerald-50/40"
            >
              <span className="w-6 text-center text-sm font-black text-slate-400">{s.rank}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold">{s.khoroo.name}</span>
                <span className="flex flex-wrap gap-1 mt-0.5">
                  {s.overBudget === true && <Tag tone="red">Төсвөөс давсан ({mnt(s.monthlyRent)})</Tag>}
                  {s.overBudget === null && <Tag tone="slate">Түрээс тодорхойгүй</Tag>}
                  {s.missing.length > 0 && <Tag tone="amber">Дутуу: {s.missing.length}</Tag>}
                </span>
              </span>
              <span
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-sm font-black text-white"
                style={{ background: TIER_COLOR[s.tier] }}
              >
                {Math.round(s.score)}
              </span>
            </button>
            <label className="flex items-center px-1 cursor-pointer" title="Харьцуулах">
              <input
                type="checkbox" className="h-4 w-4 accent-emerald-600"
                checked={compare.includes(s.khoroo.id)} onChange={() => onCompare(s.khoroo.id)}
                aria-label={`${s.khoroo.name} харьцуулах`}
              />
            </label>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function Tag({ tone, children }: { tone: "red" | "amber" | "slate" | "emerald"; children: React.ReactNode }) {
  const c = {
    red: "bg-red-50 text-red-700 ring-red-200",
    amber: "bg-amber-50 text-amber-800 ring-amber-200",
    slate: "bg-slate-100 text-slate-600 ring-slate-200",
    emerald: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  }[tone];
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${c}`}>{children}</span>;
}
