"use client";

// «Таны шалгуураар өндөр оноотой байршлууд»: хэрэглэгчийн жингээр бодсон ил тод оноо, задаргаатай.
// Байршил бүрээс unegui.mn-ийн тухайн хорооны идэвхтэй зар руу шууд үсэрнэ.

import { useState } from "react";
import { getBusinessType } from "@/lib/businessTypes";
import { num } from "@/lib/format";
import {
  FIT_HELP, FIT_LABEL, WEIGHT_LABEL, fitColor,
  type Fit, type FitKey, type KhorooFacts, type Weight,
} from "@/lib/fit";
import { LISTING_TYPE_LABEL, uneguiSearchUrl, type ListingType } from "@/lib/listings";

const PART_COLOR: Record<FitKey, string> = {
  households: "#0e7490", low_competition: "#059669", bus_access: "#7c3aed", budget: "#b45309",
};

/** Нийт оноо + үзүүлэлт бүрийн хувь нэмрийн зураас. */
export function FitBreakdown({ fit, compact = false }: { fit: Fit; compact?: boolean }) {
  if (fit.total == null) return <p className="text-xs text-slate-500">Оноо тооцох өгөгдөл алга.</p>;
  return (
    <div>
      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100" aria-hidden>
        {fit.parts.map((p) => (
          <span key={p.key} style={{ width: `${p.points}%`, background: PART_COLOR[p.key] }} />
        ))}
      </div>
      {!compact && (
        <ul className="mt-1.5 space-y-0.5 text-[11px]">
          {fit.parts.map((p) => (
            <li key={p.key} className="flex items-center gap-1.5" title={FIT_HELP[p.key]}>
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: PART_COLOR[p.key] }} />
              <span className="flex-1 text-slate-600">{p.label} <span className="text-slate-400">(жин: {WEIGHT_LABEL[p.weight]})</span></span>
              {p.value == null
                ? <span className="text-slate-400">өгөгдөлгүй</span>
                : <span className="tabular-nums"><b>+{Math.round(p.points)}</b> <span className="text-slate-400">· хороодын {p.value}%-иас</span></span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function FitBadge({ total }: { total: number | null }) {
  return (
    <span className="inline-flex min-w-[3.2rem] flex-col items-center rounded-xl px-2 py-1 ring-1 ring-slate-200" style={{ background: fitColor(total) }}>
      <span className={`text-lg font-black leading-none tabular-nums ${total != null && total >= 60 ? "text-white" : "text-slate-900"}`}>{total ?? "—"}</span>
      <span className={`text-[9px] font-bold ${total != null && total >= 60 ? "text-white/80" : "text-slate-600"}`}>/100</span>
    </span>
  );
}

/** Жин тохируулах: үзүүлэлт бүрд Хамаагүй/Бага/Дунд/Их. */
export function WeightControls({ weights, onChange, keys }: {
  weights: Record<FitKey, Weight>; onChange: (k: FitKey, w: Weight) => void; keys: FitKey[];
}) {
  return (
    <div className="grid gap-1.5 sm:grid-cols-2">
      {keys.map((k) => (
        <div key={k} className="rounded-lg bg-slate-50 px-2 py-1.5 ring-1 ring-slate-200">
          <div className="text-[11px] font-bold text-slate-700" title={FIT_HELP[k]}>
            <span className="mr-1 inline-block h-2 w-2 rounded-full" style={{ background: PART_COLOR[k] }} />{FIT_LABEL[k]}
          </div>
          <div className="mt-1 flex gap-0.5" role="group" aria-label={`${FIT_LABEL[k]} — хэр чухал`}>
            {([0, 1, 2, 3] as Weight[]).map((w) => (
              <button key={w} type="button" aria-pressed={weights[k] === w} onClick={() => onChange(k, w)}
                className={`flex-1 rounded-md px-1 py-1 text-[10px] font-bold transition ${weights[k] === w ? "bg-slate-900 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100"}`}>
                {WEIGHT_LABEL[w]}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

interface Props {
  facts: KhorooFacts[] | null;
  fitById: Map<string, Fit>;
  weights: Record<FitKey, Weight>;
  onWeight: (k: FitKey, w: Weight) => void;
  businessType: string | null;
  listingType: ListingType | "all";
  selectedId: string | null;
  onChoose: (id: string) => void;
}

export default function FitPanel(p: Props) {
  const [shown, setShown] = useState(10);
  const bt = getBusinessType(p.businessType);
  const items = (p.facts ?? [])
    .map((f) => ({ f, fit: p.fitById.get(f.id)! }))
    .filter((x) => x.fit && x.fit.total != null)
    .sort((a, b) => b.fit.total! - a.fit.total! || a.f.id.localeCompare(b.f.id));
  const what = p.listingType === "all" ? "түрээсийн зар" : LISTING_TYPE_LABEL[p.listingType].toLowerCase();

  return (
    <section id="fit" className="mx-3 md:mx-4 mb-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200 scroll-mt-2" aria-label="Таны шалгуураар өндөр оноотой байршлууд">
      <h2 className="text-lg font-extrabold">⭐ Таны шалгуураар өндөр оноотой байршлууд{bt && <span className="text-slate-500"> · {bt.icon} {bt.label}</span>}</h2>
      <p className="text-xs text-slate-500">
        Оноо = таны сонгосон жингээр үзүүлэлтүүдийн жигнэсэн дундаж. Үзүүлэлт бүрийг 204 хороотой харьцуулав. Хүний урсгал, орлого таамаглаагүй.
      </p>
      <div className="mt-3">
        <div className="mb-1 text-[11px] font-extrabold text-slate-500">Юу хэр чухал вэ? (оноо шууд шинэчлэгдэнэ)</div>
        <WeightControls weights={p.weights} onChange={p.onWeight} keys={["households", "low_competition", "bus_access"]} />
        {!bt?.sameCategoryKinds.length && (
          <p className="mt-1 text-[11px] text-slate-500">«Ижил төрлийн газар цөөн» нь бизнесийн ангилал сонгосны дараа (Бусад-аас бусад) тооцогдоно.</p>
        )}
      </div>

      {!p.facts && <div className="mt-3 h-24 animate-pulse rounded-xl bg-slate-100" />}
      {p.facts && (
        <ol className="mt-3 grid gap-2 md:grid-cols-2">
          {items.slice(0, shown).map(({ f, fit }, i) => {
            const link = uneguiSearchUrl(p.listingType, { id: f.id, name: f.name });
            return (
              <li key={f.id} className={`rounded-xl p-3 ring-1 ${p.selectedId === f.id ? "bg-sky-50 ring-sky-400" : "ring-slate-200"}`}>
                <div className="flex items-start gap-2.5">
                  <span className="mt-1 w-5 shrink-0 text-right text-xs font-bold text-slate-400">{i + 1}.</span>
                  <div className="min-w-0 flex-1">
                    <div className="font-extrabold leading-tight">{f.name}</div>
                    <div className="text-[11px] text-slate-500">
                      {num(f.households)} өрх
                      {f.same_category != null && <> · ижил ангилал {f.same_category}</>}
                      {" "}· буудал {f.bus_stops}
                    </div>
                    <div className="mt-1.5"><FitBreakdown fit={fit} compact /></div>
                  </div>
                  <FitBadge total={fit.total} />
                </div>
                <div className="mt-2 flex gap-2 pl-7">
                  <a href={link.url} target="_blank" rel="noopener noreferrer"
                    className="flex-1 rounded-lg bg-amber-600 px-2.5 py-1.5 text-center text-[11px] font-extrabold text-white hover:bg-amber-700">
                    {link.scope === "khoroo" ? `Идэвхтэй ${what} unegui.mn ↗` : `unegui.mn (хотын хайлт) ↗`}
                  </a>
                  <button type="button" onClick={() => p.onChoose(f.id)}
                    className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] font-bold hover:bg-slate-200">Дэлгэрэнгүй</button>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {items.length > shown && (
        <button onClick={() => setShown((s) => s + 20)} className="mt-2 w-full rounded-lg bg-slate-100 py-2 text-xs font-bold hover:bg-slate-200">
          Дахиад харуулах ({items.length - shown} үлдсэн)
        </button>
      )}
      <p className="mt-2 text-[11px] text-slate-500">
        Хорооны хил албан бус. OSM бүртгэл бүрэн биш. Оноо нь таны шалгуурын харьцуулалт — ашиг, борлуулалтын баталгаа биш.
      </p>
    </section>
  );
}
