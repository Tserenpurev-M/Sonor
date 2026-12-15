"use client";

// «Танд тохирох газрууд»: 204 хороо таны шалгуураар, дугаартай (газрын зураг дээрх дугаартай ижил).
import { useState } from "react";
import { getBusinessType } from "@/lib/businessTypes";
import { num } from "@/lib/format";
import type { Fit, KhorooFacts } from "@/lib/fit";
import { competitionAlert, strongestReason, type CompetitionThresholds } from "@/lib/why";
import { needsFieldCheck, type ListMode } from "@/lib/modes";
import { FitBadge, ZoneTag } from "./fit-ui";
import BrandLoader from "./BrandLoader";
import { Icon } from "./Icon";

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
  thresholds: CompetitionThresholds;
  mode: ListMode;
  /** null = энэ бизнест горим сонгох боломжгүй (өрсөлдөөний мэдээлэлгүй). */
  onMode: ((m: ListMode) => void) | null;
}

export default function PlaceList(p: Props) {
  const bt = getBusinessType(p.businessType);
  const [q, setQ] = useState("");
  const districts = [...new Set(p.khorooOptions.map((k) => k.district))];
  return (
    <div className="p-4 animate-fade-in">
      {p.pinnedName && (
        <div className="mb-3 flex items-start gap-2 rounded-xl bg-pink-50 p-3 text-sm ring-1 ring-pink-200" role="status">
          <Icon name="compare" className="h-4 w-4" />
          <span className="flex-1">А: <b>{p.pinnedName}</b>. Харьцуулах хоёр дахь газраа (Б) жагсаалт эсвэл газрын зургаас сонгоно уу.</span>
          <button type="button" onClick={p.onUnpin} className="text-xs font-bold text-pink-700 underline">Болих</button>
        </div>
      )}

      <h2 className="text-xl font-black">Танд тохирох газрууд</h2>
      <p className="text-sm text-slate-600">
        {bt ? <>{bt.label}-д</> : "Таны бизнест"} тохирох байдлаар Улаанбаатарын 204 хороог эрэмбэлэв. Дарж дэлгэрэнгүйг үзнэ.{" "}
        <button type="button" onClick={p.onMethod} className="font-bold text-sky-700 underline hover:text-sky-900"><Icon name="chart" className="mr-1" />Оноо хэрхэн бодогддог вэ?</button>
      </p>

      {p.onMode && (
        <div className="mt-3">
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1" role="group" aria-label="Жагсаалтын горим">
            {([["cluster", "cluster", "Ижил бизнес төвлөрсөн"], ["gap", "gem", "Өрсөлдөөн багатай"]] as const).map(([m, ic, t]) => (
              <button key={m} type="button" aria-pressed={p.mode === m} onClick={() => p.onMode!(m)}
                className={`flex flex-col items-center justify-center gap-1 rounded-lg px-2 py-2 text-xs font-extrabold leading-tight transition ${p.mode === m ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}><Icon name={ic} className={`h-[18px] w-[18px] ${p.mode === m ? "text-orange-600" : ""}`} /><span>{t}</span></button>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-slate-600">
            {p.mode === "cluster"
              ? "Ийм бизнес аль хэдийн олон байгаа, худалдаа идэвхтэй газрууд. Эрэлт нь батлагдсан ч өрсөлдөөн их байж болно."
              : <>Хүн олон амьдардаг ч оршин суугч тутамд {bt?.label.toLowerCase() ?? "ижил төрлийн газар"} цөөн газрууд. Газрын зураг сайн бүртгэгдсэн хороод л орно. «0» нь бүртгэгдээгүй гэсэн үг байж болох тул «Газар дээр нь шалгах» тэмдэгтэйг очиж шалгаарай.</>}
            {" "}<span className="text-slate-500">Оноог зөвхөн нэг горим дотор харьцуулна.</span>
          </p>
        </div>
      )}

      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <button type="button" onClick={p.onLocate} disabled={p.locating}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-white px-3 py-2.5 text-sm font-bold ring-1 ring-slate-300 transition hover:bg-slate-50 disabled:opacity-60">
          <Icon name="locate" className={`h-4 w-4 ${p.locating ? "animate-pulse" : ""}`} /><span className="whitespace-nowrap">{p.locating ? "Хайж байна…" : "Миний байгаа газар"}</span>
        </button>
        <select aria-label="Хороогоор хайх" value={q}
          onChange={(e) => { setQ(""); if (e.target.value) p.onSelect(e.target.value); }}
          className="min-w-0 flex-1 rounded-xl border-0 bg-white px-3 py-2.5 text-sm font-bold ring-1 ring-slate-300">
          <option value="">Хороогоор хайх…</option>
          {districts.map((d) => (
            <optgroup key={d} label={d}>
              {p.khorooOptions.filter((k) => k.district === d).map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
            </optgroup>
          ))}
        </select>
      </div>
      {p.geoMessage && <p className="mt-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-900">{p.geoMessage}</p>}
      <p className="mt-2 text-xs text-slate-500">Эсвэл газрын зураг дээр дурын цэг дарж шалгаж болно.</p>

      {!p.places && <BrandLoader label="Тохирох газруудыг тооцоолж байна…" className="py-10" />}
      {p.places && (
        <ol className="mt-4 space-y-2">
          {p.places.slice(0, p.shown).map(({ f, fit, n }) => (
            <li key={f.id}>
              <button type="button" onClick={() => p.onSelect(f.id)}
                className="flex w-full items-center gap-3 rounded-2xl bg-white p-3 text-left ring-1 ring-slate-200 transition hover:ring-sky-400 hover:shadow-sm active:scale-[0.99]">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-slate-900 text-xs font-black text-white dark:text-[#0f172a]">{n}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-extrabold leading-snug">{f.name}</span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500">
                    <ZoneTag zone={f.zone} />
                    {f.people_1km != null && <span>1 км дотор ≈ {num(Math.round(f.people_1km / 100) * 100)} хүн{f.same_category != null && !competitionAlert(f, bt?.label ?? null, p.thresholds) ? "," : ""}</span>}
                    {f.same_category != null && !competitionAlert(f, bt?.label ?? null, p.thresholds) && <span>{bt?.label.toLowerCase()} {f.same_category}</span>}
                  </span>
                  {strongestReason(fit) && <span className="mt-1 block text-[13px] font-semibold leading-snug text-slate-800">✓ {strongestReason(fit)}</span>}
                  {p.mode === "gap" && needsFieldCheck(f) && (
                    <span className="mt-1 inline-flex items-center gap-1 rounded-md bg-sky-100 px-1.5 py-0.5 text-[11px] font-bold text-sky-900"><Icon name="search" className="h-3.5 w-3.5" />Газар дээр нь шалгах · газрын зурагт {bt?.label.toLowerCase()} бүртгэгдээгүй</span>
                  )}
                  {competitionAlert(f, bt?.label ?? null, p.thresholds) && (
                    <span className="mt-1 inline-flex items-center gap-1 rounded-md bg-amber-100 px-1.5 py-0.5 text-[11px] font-bold text-amber-900"><Icon name="warning" className="h-3.5 w-3.5" />Өрсөлдөөн өндөр · {competitionAlert(f, bt?.label ?? null, p.thresholds)}</span>
                  )}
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
