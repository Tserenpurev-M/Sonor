"use client";

import type { Criteria, ScoredKhoroo } from "@/lib/scoring";
import { FIELD_LABEL, TIER_COLOR, TIER_LABEL, mnt, num } from "@/lib/format";
import { Tag } from "./RankedList";
import AiReport from "./AiReport";

interface Props {
  s: ScoredKhoroo;
  total: number;
  criteria: Criteria;
  businessLabel: string;
  inCompare: boolean;
  onCompare: () => void;
  onBack: () => void;
}

export default function KhorooDetail({ s, total, criteria, businessLabel, inCompare, onCompare, onBack }: Props) {
  const k = s.khoroo;
  const q = k.data_quality;
  return (
    <div className="p-3 md:p-4">
      <button onClick={onBack} className="text-sm font-semibold text-emerald-700 hover:underline">← Жагсаалт руу</button>

      <div className="mt-2 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold leading-tight">{k.name}</h2>
          <p className="text-xs text-slate-500">{businessLabel} · {num(k.area_km2, 2)} км² · #{s.rank} / {total}</p>
        </div>
        <div className="text-center">
          <div className="grid h-16 w-16 place-items-center rounded-full text-2xl font-black text-white" style={{ background: TIER_COLOR[s.tier] }}>
            {Math.round(s.score)}
          </div>
          <div className="mt-1 text-[11px] font-bold text-slate-500">{TIER_LABEL[s.tier]}</div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {s.overBudget === true && <Tag tone="red">Төсвөөс давсан: {mnt(s.monthlyRent)}/сар</Tag>}
        {s.overBudget === false && <Tag tone="emerald">Төсөвт багтана: {mnt(s.monthlyRent)}/сар</Tag>}
        {s.overBudget === null && <Tag tone="slate">Түрээсийн өгөгдөлгүй — төсөв шалгах боломжгүй</Tag>}
        <button onClick={onCompare} className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${inCompare ? "bg-slate-900 text-white ring-slate-900" : "ring-slate-300 hover:bg-slate-100"}`}>
          {inCompare ? "✓ Харьцуулалтад" : "+ Харьцуулах"}
        </button>
      </div>

      <h3 className="mt-5 text-sm font-extrabold">Оноог задалбал</h3>
      <p className="text-[11px] text-slate-500">Бар = 204 хорооны дундах байр (0–100). Баруун тоо = оноонд оруулсан хувь нэмэр.</p>
      <ul className="mt-2 space-y-2.5">
        {s.metrics.map((m) => (
          <li key={m.key}>
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className="font-bold">
                {m.label}{" "}
                <span className="font-normal text-slate-500">· жин {Math.round(m.weight * 100)}%{m.normalized != null && Math.abs(m.effectiveWeight - m.weight) > 0.005 ? ` → ${Math.round(m.effectiveWeight * 100)}%` : ""}</span>
              </span>
              <span className="font-black tabular-nums">{m.normalized == null ? "—" : `+${m.contribution.toFixed(1)}`}</span>
            </div>
            <div className="mt-1 h-2.5 w-full rounded-full bg-slate-100">
              {m.normalized != null && (
                <div className="h-2.5 rounded-full" style={{ width: `${Math.max(m.normalized, 2)}%`, background: m.normalized >= 67 ? TIER_COLOR.high : m.normalized >= 33 ? TIER_COLOR.mid : TIER_COLOR.low }} />
              )}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500">
              {m.normalized == null ? <span className="text-amber-700 font-semibold">Өгөгдөлгүй — жинг бусад үзүүлэлтэд хуваасан</span> : m.rawLabel}
              {m.approx && m.normalized != null && <span className="ml-1 text-amber-700">(ойролцоо тооцоо)</span>}
            </div>
          </li>
        ))}
      </ul>

      <h3 className="mt-5 text-sm font-extrabold">Өгөгдлийн бүрэн байдал: {q.score}/{q.of}</h3>
      <div className="mt-1 flex flex-wrap gap-1.5">
        {Object.entries(q.fields).map(([f, v]) => (
          <Tag key={f} tone={v === 1 ? "emerald" : v === 0.5 ? "amber" : "red"}>
            {v === 1 ? "✓" : v === 0.5 ? "≈" : "✗"} {FIELD_LABEL[f] ?? f}
          </Tag>
        ))}
      </div>

      <AiReport khorooId={k.id} criteria={criteria} />
    </div>
  );
}
