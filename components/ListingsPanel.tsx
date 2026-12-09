"use client";

// «Шүүлтүүрт таарах зарууд»: хэрэглэгчийн шүүлтүүрт таарсан unegui.mn түрээсийн зарууд,
// зар бүрийн орчны баримттай. Оноо, AI дүгнэлт байхгүй — дарааллыг хэрэглэгч өөрөө сонгоно.

import { getBusinessType } from "@/lib/businessTypes";
import type { Fit } from "@/lib/fit";
import { FitBadge, FitBreakdown } from "./FitPanel";
import { num } from "@/lib/format";
import {
  LISTING_TYPE_LABEL, SORT_LABEL, listingHref, priceLabel,
  type ListingSort, type ListingWithFacts, type UneguiLink,
} from "@/lib/listings";

export interface ListingsResponse {
  total_listings: number;
  listings: ListingWithFacts[];
  city_search: UneguiLink;
  source: { label: string; limitations: string[] };
}

interface Props {
  data: ListingsResponse | null;
  loading: boolean;
  error: string | null;
  businessType: string | null;
  sort: ListingSort;
  onSort: (s: ListingSort) => void;
  focused: string | null;
  onShowOnMap: (l: ListingWithFacts) => void;
  fitFor: (l: ListingWithFacts) => Fit;
}

export default function ListingsPanel(p: Props) {
  const bt = getBusinessType(p.businessType);
  const raw = p.data?.listings ?? [];
  const fits = new Map(raw.map((l) => [l.id, p.fitFor(l)]));
  const items = p.sort === "fit_desc"
    ? [...raw].sort((a, b) => (fits.get(b.id)!.total ?? -1) - (fits.get(a.id)!.total ?? -1) || a.id.localeCompare(b.id))
    : raw;
  return (
    <section id="listings" className="mx-3 md:mx-4 mb-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200 scroll-mt-2" aria-label="Шүүлтүүрт таарах түрээсийн зарууд">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold">🏢 Шүүлтүүрт таарах түрээсийн зарууд</h2>
          <p className="text-xs text-slate-500">
            unegui.mn · зар бүрийн хажууд тухайн байршлын баримт · дарааллыг та сонгоно
          </p>
        </div>
        <label className="text-xs font-bold text-slate-600">
          Дараалал:{" "}
          <select value={p.sort} onChange={(e) => p.onSort(e.target.value as ListingSort)}
            className="ml-1 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold">
            {(Object.keys(SORT_LABEL) as ListingSort[]).map((s) => <option key={s} value={s}>{SORT_LABEL[s]}</option>)}
          </select>
        </label>
      </div>

      {p.error && <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">Зар ачаалж чадсангүй: {p.error}</p>}
      {p.loading && !p.data && <div className="mt-3 h-20 animate-pulse rounded-xl bg-slate-100" />}

      {p.data && (
        <>
          <p className="mt-2 text-sm">
            <b>{items.length}</b> зар таарлаа <span className="text-slate-500">(баг шалгасан {p.data.total_listings} идэвхтэй зараас)</span>
          </p>
          {items.length === 0 && (
            <p className="mt-2 rounded-xl bg-slate-50 p-3 text-sm text-slate-600 ring-1 ring-slate-200">
              {p.data.total_listings === 0
                ? <>Одоогоор баг шалгасан идэвхтэй зар алга. Дээрх <b>⭐ өндөр оноотой байршлуудын</b> «Идэвхтэй … unegui.mn ↗» товчоор тухайн хорооны одоо идэвхтэй заруудыг шууд харна уу.</>
                : "Шүүлтүүрт таарах шалгасан зар алга. Үнэ, талбайн хязгаарыг тэлэх эсвэл unegui.mn дээр шууд хайна уу."}
            </p>
          )}
          <ul className="mt-2 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
            {items.map((l) => (
              <li key={l.id} className={`rounded-xl p-3 ring-1 transition ${p.focused === l.id ? "bg-amber-50 ring-amber-400" : "bg-white ring-slate-200"}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-amber-800">{LISTING_TYPE_LABEL[l.type]}</div>
                    <div className="font-extrabold leading-snug">{l.title}</div>
                  </div>
                  <FitBadge total={fits.get(l.id)!.total} />
                </div>
                <div className="mt-1.5"><FitBreakdown fit={fits.get(l.id)!} /></div>
                <div className="mt-1 flex flex-wrap gap-x-3 text-sm">
                  <b className="tabular-nums">{priceLabel(l.price_mnt)}</b>
                  {l.area_m2 != null && <span className="tabular-nums text-slate-600">{l.area_m2} м²</span>}
                </div>
                {l.price_basis === "per_m2_x_area" && <div className="text-[11px] text-slate-500">м² үнэ × талбайгаар бодсон</div>}

                <dl className="mt-2 grid grid-cols-2 gap-x-2 gap-y-0.5 rounded-lg bg-slate-50 p-2 text-[11px]">
                  <dt className="text-slate-500">Хороо</dt>
                  <dd className="text-right font-semibold">{l.facts.khoroo?.name ?? (l.facts.khoroo_ambiguous ? "Хил давхцалтай" : "—")}</dd>
                  <dt className="text-slate-500">Хорооны өрх (2025)</dt>
                  <dd className="text-right font-semibold tabular-nums">{num(l.facts.households)}</dd>
                  {bt && (
                    <>
                      <dt className="text-slate-500">500 м-т ижил ангилал</dt>
                      <dd className="text-right font-semibold tabular-nums">{l.facts.same_category_500m ?? "—"}</dd>
                    </>
                  )}
                  <dt className="text-slate-500">500 м-т автобусны буудал</dt>
                  <dd className="text-right font-semibold tabular-nums">{l.facts.bus_stops_500m}</dd>
                </dl>

                <div className="mt-1.5 text-[11px] text-slate-500">
                  {l.location_precision === "area" ? "📍 Ойролцоо байршил: " : "📍 "}{l.location_note}
                  <br />
                  <span className="text-emerald-700">✓ Баг unegui дээр идэвхтэй гэж шалгасан: {l.seen_at}</span>
                </div>

                <div className="mt-2 flex gap-2">
                  <a href={listingHref(l, l.facts.khoroo)} target="_blank" rel="noopener noreferrer"
                    className="flex-1 rounded-lg bg-amber-600 px-3 py-2 text-center text-xs font-extrabold text-white hover:bg-amber-700">
                    {l.link_kind === "ad" ? "unegui.mn дээр харах ↗" : "Энэ орчмын зар unegui.mn ↗"}
                  </a>
                  <button type="button" onClick={() => p.onShowOnMap(l)}
                    className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold hover:bg-slate-200">
                    Газрын зураг
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <a href={p.data.city_search.url} target="_blank" rel="noopener noreferrer"
            className="mt-3 inline-block text-sm font-bold text-amber-700 underline underline-offset-2">
            {p.data.city_search.label} ↗
          </a>
          <details className="mt-2 text-[11px] text-slate-500">
            <summary className="cursor-pointer font-bold">Энэ зарууд хаанаас ирсэн бэ?</summary>
            <ul className="mt-1 list-disc pl-4">{p.data.source.limitations.map((t) => <li key={t}>{t}</li>)}</ul>
          </details>
        </>
      )}
    </section>
  );
}
