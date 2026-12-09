"use client";

// «Танд тохирох газрууд»: 204 хороо таны шалгуураар, дугаартай (газрын зураг дээрх дугаартай ижил).
import { useState } from "react";
import { getBusinessType } from "@/lib/businessTypes";
import { num } from "@/lib/format";
import type { Fit, KhorooFacts } from "@/lib/fit";
import { FitBadge, FitBar, ZoneTag } from "./fit-ui";

export interface RankedPlace { f: KhorooFacts; fit: Fit; n: number }

interface Props {
  places: RankedPlace[] | null;
  businessType: string | null;
  khorooOptions: { id: string; name: string; district: string }[];
  onSelect: (id: string) => void;
  onLocate: () => void;
  locating: boolean;
  geoMessage: string | null;
  pinnedName: string | null;
  onUnpin: () => void;
  shown: number;
  onShowMore: () => void;
  onMethod: () => void;
}

export default function PlaceList(p: Props) {
  const bt = getBusinessType(p.businessType);
  const [q, setQ] = useState("");
  const districts = [...new Set(p.khorooOptions.map((k) => k.district))];
  return (
    <div className="p-4 animate-fade-in">
      {p.pinnedName && (
        <div className="mb-3 flex items-start gap-2 rounded-xl bg-pink-50 p-3 text-sm ring-1 ring-pink-200" role="status">
          <span aria-hidden>⇄</span>
          <span className="flex-1"><b>{p.pinnedName}</b>-тэй харьцуулах газраа жагсаалт эсвэл газрын зургаас сонгоно уу.</span>
          <button type="button" onClick={p.onUnpin} className="text-xs font-bold text-pink-700 underline">Болих</button>
        </div>
      )}

      <h2 className="text-xl font-black">Танд тохирох газрууд</h2>
      <p className="text-sm text-slate-600">
        {bt ? <>{bt.icon} {bt.label}-д</> : "Таны бизнест"} тохирох байдлаар Улаанбаатарын 204 хороог эрэмбэлэв. Дарж дэлгэрэнгүйг үзнэ.{" "}
        <button type="button" onClick={p.onMethod} className="font-bold text-sky-700 underline hover:text-sky-900">📊 Оноо хэрхэн бодогддог вэ?</button>
      </p>

      <div className="mt-3 flex gap-2">
        <button type="button" onClick={p.onLocate} disabled={p.locating}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-white px-3 py-2.5 text-sm font-bold ring-1 ring-slate-300 transition hover:bg-slate-50 disabled:opacity-60">
          📍 {p.locating ? "Хайж байна…" : "Миний байгаа газар"}
        </button>
        <select aria-label="Хороогоор хайх" value={q}
          onChange={(e) => { setQ(""); if (e.target.value) p.onSelect(e.target.value); }}
          className="min-w-0 flex-1 rounded-xl border-0 bg-white px-3 py-2.5 text-sm font-bold ring-1 ring-slate-300">
          <option value="">🔎 Хороогоор хайх</option>
          {districts.map((d) => (
            <optgroup key={d} label={d}>
              {p.khorooOptions.filter((k) => k.district === d).map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
            </optgroup>
          ))}
        </select>
      </div>
      {p.geoMessage && <p className="mt-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-900">{p.geoMessage}</p>}
      <p className="mt-2 text-xs text-slate-500">Эсвэл газрын зураг дээр дурын цэг дарж шалгаж болно.</p>

      {!p.places && <div className="mt-4 space-y-2">{[0, 1, 2, 3].map((i) => <div key={i} className="h-20 animate-pulse rounded-2xl bg-slate-100" />)}</div>}
      {p.places && (
        <ol className="mt-4 space-y-2">
          {p.places.slice(0, p.shown).map(({ f, fit, n }) => (
            <li key={f.id}>
              <button type="button" onClick={() => p.onSelect(f.id)}
                className="flex w-full items-center gap-3 rounded-2xl bg-white p-3 text-left ring-1 ring-slate-200 transition hover:ring-sky-400 hover:shadow-sm active:scale-[0.99]">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-slate-900 text-xs font-black text-white">{n}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate font-extrabold">{f.name}</span>
                    <ZoneTag zone={f.zone} />
                  </span>
                  <span className="block text-xs text-slate-500">
                    {f.households_per_km2 != null && <>{num(Math.round(f.households_per_km2))} өрх/км²</>}
                    {f.same_category != null && <> · {bt?.label.toLowerCase()} {f.same_category}</>}
                    {" "}· буудал {f.bus_stops}
                  </span>
                  <span className="mt-1.5 block"><FitBar fit={fit} /></span>
                </span>
                <FitBadge total={fit.total} size="sm" />
              </button>
            </li>
          ))}
        </ol>
      )}
      {p.places && p.places.length > p.shown && (
        <button type="button" onClick={p.onShowMore} className="mt-3 w-full rounded-xl bg-slate-100 py-2.5 text-sm font-bold hover:bg-slate-200">
          Дараагийн 10-ыг харах
        </button>
      )}
    </div>
  );
}
