"use client";

import type { Criteria, ScoredKhoroo } from "@/lib/scoring";
import { TIER_COLOR, mntShort } from "@/lib/format";
import { HOW_IT_WORKS, SOURCE_INFO, VERDICT, metricQuestion, metricSentence, rating, reliability } from "@/lib/explain";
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
  const verdict = VERDICT[s.tier];
  const rel = reliability(k.data_quality);
  const missing = s.metrics.filter((m) => m.normalized == null);

  return (
    <div className="p-4 animate-slide-in">
      <button onClick={onBack} className="-ml-1 rounded-lg px-1 py-0.5 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-50">
        ← Шилдэг 10 руу буцах
      </button>

      {/* Дүгнэлт */}
      <div className="mt-3 rounded-2xl p-4" style={{ background: `${TIER_COLOR[s.tier]}12`, boxShadow: `inset 0 0 0 1px ${TIER_COLOR[s.tier]}55` }}>
        <h2 className="text-xl font-extrabold leading-tight">{k.name}</h2>
        <p className="text-xs text-slate-600">{businessLabel} нээх байршлаар</p>
        <div className="mt-3 flex items-center gap-4">
          <div className="grid h-[72px] w-[72px] shrink-0 place-items-center rounded-full bg-white animate-pop" style={{ boxShadow: `0 0 0 4px ${TIER_COLOR[s.tier]}` }}>
            <div className="text-center leading-none">
              <div className="text-2xl font-black">{Math.round(s.score)}</div>
              <div className="mt-0.5 text-[10px] font-bold text-slate-400">/ 100</div>
            </div>
          </div>
          <div>
            <div className="text-lg font-extrabold" style={{ color: TIER_COLOR[s.tier] }}>{verdict.word}</div>
            <div className="text-sm text-slate-700">Хотын {total} хорооноос <b>{s.rank}-р байр</b>. {cap(verdict.hint)}.</div>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {s.overBudget === true && <Tag tone="red">Таны төсвөөс давна: сард ~{mntShort(s.monthlyRent)}</Tag>}
          {s.overBudget === false && <Tag tone="emerald">Төсөвт багтана: сард ~{mntShort(s.monthlyRent)}</Tag>}
          {s.overBudget === null && <Tag tone="slate">Түрээсийн үнэ тодорхойгүй тул төсвийг шалгаж чадсангүй</Tag>}
          <button onClick={onCompare}
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 transition active:scale-95 ${inCompare ? "bg-slate-900 text-white ring-slate-900" : "bg-white ring-slate-300 hover:bg-slate-100"}`}>
            {inCompare ? "✓ Харьцуулалтад нэмэгдсэн" : "+ Харьцуулалтад нэмэх"}
          </button>
        </div>
      </div>

      {/* Яагаад */}
      <h3 className="mt-6 text-base font-extrabold">Яагаад ийм оноо авсан бэ?</h3>
      <p className="mt-0.5 text-xs text-slate-500">
        Хүчин зүйл бүрээр нь хотын бусад хороотой харьцуулсан. Зурвас урт байх тусам сайн, босоо зураас нь хотын дундаж.
      </p>
      <ul className="mt-3 space-y-4">
        {s.metrics.map((m) => {
          const r = rating(m.normalized);
          return (
            <li key={m.key}>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-bold">{metricQuestion(m.key, criteria.segment)}</span>
                <span className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-extrabold" style={{ color: r.color, background: r.bg }}>{r.word}</span>
              </div>
              {m.normalized != null && (
                <div className="relative mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full transition-[width] duration-700 ease-out" style={{ width: `${Math.max(m.normalized, 3)}%`, background: r.color }} />
                  <div className="absolute inset-y-0 left-1/2 w-0.5 bg-slate-400/70" aria-hidden />
                </div>
              )}
              <p className="mt-1 text-xs text-slate-700">{metricSentence(m, criteria.segment)}</p>
              {m.normalized != null && (
                <p className="text-[11px] text-slate-500">
                  {m.rawLabel}
                  {m.approx && <span className="ml-1 font-semibold text-amber-700" title="Шууд хэмжээгүй, ойр орчмын мэдээллээс таамагласан">· ойролцоо тооцоо</span>}
                </p>
              )}
              {m.normalized != null && (
                <p className="text-[11px] text-slate-400" title="Нийт оноонд энэ хүчин зүйл хэр их нөлөөлдөг вэ">
                  Нийт оноонд {Math.round(m.effectiveWeight * 100)}% нөлөөлнө
                </p>
              )}
            </li>
          );
        })}
      </ul>
      {missing.length > 0 && (
        <p className="mt-3 rounded-lg bg-slate-50 p-2.5 text-[11px] text-slate-600">
          Дараах мэдээлэл одоогоор алга тул үлдсэн {s.metrics.length - missing.length} хүчин зүйлээр дүгнэлээ: {missing.map((m) => m.label.toLowerCase()).join(", ")}.
        </p>
      )}

      {/* Найдвартай байдал */}
      <h3 className="mt-6 flex items-center gap-2 text-base font-extrabold">
        Энэ дүн хэр найдвартай вэ? <Tag tone={rel.tone}>{rel.word}</Tag>
      </h3>
      <p className="mt-0.5 text-xs text-slate-500">{rel.text}</p>
      <ul className="mt-2 divide-y divide-slate-100 rounded-xl ring-1 ring-slate-200">
        {(["poi", "foot_traffic", "population", "rent"] as const).map((f) => {
          const v = k.data_quality.fields[f];
          const info = SOURCE_INFO[f];
          const [icon, color, text] = v === 1 ? ["✓", "text-emerald-600", info.full] : v === 0.5 ? ["≈", "text-amber-600", info.half] : ["✕", "text-red-500", info.none];
          return (
            <li key={f} className="flex items-start gap-2.5 px-3 py-2 text-xs">
              <span className={`mt-px w-3 text-center font-black ${color}`}>{icon}</span>
              <span><b className="text-slate-800">{info.label}:</b> <span className="text-slate-600">{text}</span></span>
            </li>
          );
        })}
      </ul>

      <details className="group mt-4 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
        <summary className="cursor-pointer select-none font-bold text-slate-700 marker:content-none">
          <span className="inline-block transition group-open:rotate-90">▸</span> Оноог хэрхэн тооцсон бэ?
        </summary>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          {HOW_IT_WORKS.map((t) => <li key={t}>{t}</li>)}
        </ol>
      </details>

      <AiReport khorooId={k.id} criteria={criteria} />
    </div>
  );
}

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
