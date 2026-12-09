"use client";

import { useState } from "react";
import type { LocationAnalysis } from "@/lib/analysis";
import { POI_GROUP_LABEL, POI_LABEL, getBusinessType, type PoiGroup } from "@/lib/businessTypes";
import { GROUP_COLOR, dist, num, radiusLabel } from "@/lib/format";
import { accuracyLabel } from "@/lib/geolocate";
import { POI_KINDS } from "@/lib/types";
import type { Side } from "@/lib/compare";
import type { Fit, FitKey, Weight } from "@/lib/fit";
import { FitBadge, FitBreakdown, WeightControls } from "./FitPanel";
import { LISTING_TYPE_LABEL, listingHref, priceLabel, uneguiSearchUrl, type ListingType, type ListingWithFacts } from "@/lib/listings";

export interface KhorooOption { id: string; name: string; district: string; khoroo: string; lat: number; lng: number }

interface Props {
  side: Side;
  analysis: LocationAnalysis | null;
  loading: boolean;
  error: string | null;
  hasPoint: boolean;
  via: "map" | "list" | "gps" | "listing" | null;
  accuracy: number | null;
  locating: boolean;
  onLocate: () => void;
  khoroos: KhorooOption[];
  businessType: string | null;
  onChooseKhoroo: (id: string, moveToCentroid: boolean) => void;
  onFocusPoi: (id: string) => void;
  onClear: () => void;
  listingType: ListingType | "all";
  nearbyListings: (ListingWithFacts & { distance_m: number })[];
  onFocusListing: (id: string) => void;
  fit: Fit | null;
  weights: Record<FitKey, Weight>;
  onWeight: (k: FitKey, w: Weight) => void;
}

const sideName = (s: Side) => (s === "A" ? "А" : "Б");

export default function LocationPanel(p: Props) {
  const { analysis: a } = p;
  return (
    <div className="p-4 space-y-4">
      <KhorooSelect khoroos={p.khoroos} value={a?.khoroo?.id ?? ""} onChange={(id) => p.onChooseKhoroo(id, true)} />

      {!p.hasPoint && (
        <div className="rounded-xl border-2 border-dashed border-slate-200 p-5 text-center text-sm text-slate-600">
          <div className="text-2xl" aria-hidden>📍</div>
          Газрын зураг дээр дарж <b>байршил {sideName(p.side)}</b>-г сонгоно уу, эсвэл дээрх жагсаалтаас хороо сонгоно уу.
          <button type="button" onClick={p.onLocate} disabled={p.locating}
            className="mx-auto mt-3 flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-extrabold text-white transition active:scale-95 disabled:opacity-60">
            📍 {p.locating ? "Байршлыг тодорхойлж байна…" : "Миний одоогийн байршлыг ашиглах"}
          </button>
        </div>
      )}

      {p.hasPoint && p.loading && (
        <div className="space-y-2" aria-busy>{[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-slate-100" />)}</div>
      )}
      {p.error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">Мэдээлэл ачаалж чадсангүй: {p.error}</p>}

      {a && !p.loading && (
        <div className="space-y-4 animate-fade-in">
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs text-slate-500">
              {p.via === "list" ? "Хорооны төв цэг (centroid)" : p.via === "listing" ? "Сонгосон зарын байршил" : p.via === "gps" ? <>📍 <b className="text-slate-700">Таны одоогийн байршил</b>{p.accuracy != null && ` (${accuracyLabel(p.accuracy)})`}</> : "Сонгосон цэг"}: {a.point.lat.toFixed(5)}, {a.point.lng.toFixed(5)}
            </div>
            <button onClick={p.onClear} className="shrink-0 text-xs font-bold text-slate-500 underline hover:text-slate-800">Цэвэрлэх</button>
          </div>
          <KhorooStatus a={a} onChoose={(id) => p.onChooseKhoroo(id, false)} />
          {p.fit && a.khoroo && <FitCard fit={p.fit} weights={p.weights} onWeight={p.onWeight} />}
          <PopulationCards a={a} />
          <RentSection a={a} type={p.listingType} items={p.nearbyListings} onFocus={p.onFocusListing} />
          <PoiSection a={a} businessType={p.businessType} onFocus={p.onFocusPoi} />
        </div>
      )}
    </div>
  );
}

function KhorooSelect({ khoroos, value, onChange }: { khoroos: KhorooOption[]; value: string; onChange: (id: string) => void }) {
  const districts = [...new Set(khoroos.map((k) => k.district))];
  return (
    <div>
      <label htmlFor="khoroo-select" className="block text-[11px] font-bold text-slate-500 mb-0.5">Хороогоор сонгох</label>
      <select id="khoroo-select" value={value} onChange={(e) => e.target.value && onChange(e.target.value)}
        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-sky-500 focus:outline-none focus:ring-4 focus:ring-sky-500/15">
        <option value="">— Хороо сонгох (204) —</option>
        {districts.map((d) => (
          <optgroup key={d} label={d}>
            {khoroos.filter((k) => k.district === d).map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
          </optgroup>
        ))}
      </select>
    </div>
  );
}

function KhorooStatus({ a, onChoose }: { a: LocationAnalysis; onChoose: (id: string) => void }) {
  const r = a.khoroo_resolution;
  if (r.status === "ambiguous_boundary") {
    return (
      <div className="rounded-xl bg-amber-50 p-3 text-sm ring-1 ring-amber-200" role="status">
        <div className="font-extrabold text-amber-900">⚠ Хороо хоёрдмол байна</div>
        <p className="mt-1 text-amber-900">
          Энэ цэг {r.candidates.length} хорооны (албан бус) хилд давхар орж байна. Систем аль нэгийг автоматаар сонгохгүй.
          Хүн ам, өрхийг харахын тулд хороог өөрөө сонгоно уу:
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {r.candidates.map((c) => (
            <button key={c.id} onClick={() => onChoose(c.id)}
              className="rounded-lg bg-white px-3 py-1.5 text-xs font-bold ring-1 ring-amber-300 hover:bg-amber-100">{c.name}</button>
          ))}
        </div>
      </div>
    );
  }
  if (r.status === "unassigned" && !a.khoroo) {
    return (
      <div className="rounded-xl bg-slate-100 p-3 text-sm text-slate-700" role="status">
        Энэ цэг аль ч хорооны (албан бус) хилд орохгүй байна. Хүн ам, өрхийг харуулах боломжгүй. Ойр орчмын цэгүүдийг доор харуулав.
      </div>
    );
  }
  const note =
    r.status === "user_selected_from_candidates" ? `Таны сонгосон хороо (цэг ${r.candidates.map((c) => c.name).join(", ")} хорооны хилд давхар орсон)`
    : r.status === "user_selected" ? "Жагсаалтаас сонгосон хороо"
    : "Албан бус хилээр тодорхойлсон";
  return (
    <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
      <div className="text-lg font-extrabold leading-tight">{a.khoroo?.name}</div>
      <div className="text-xs text-slate-500">{note}</div>
    </div>
  );
}

function PopulationCards({ a }: { a: LocationAnalysis }) {
  const ok = a.population.status === "verified";
  const card = (label: string, value: number | null, unit: string) => (
    <div className="rounded-xl bg-white p-3 ring-1 ring-slate-200">
      <div className="text-xs font-bold text-slate-500">{label}</div>
      <div className="mt-0.5 text-2xl font-extrabold tabular-nums">{ok ? num(value) : <span className="text-base text-slate-400">Харуулах боломжгүй</span>}</div>
      <div className="text-[11px] text-slate-500">{ok ? unit : "Хороо тодорхойгүй"}</div>
    </div>
  );
  return (
    <section aria-label="Хүн ам, өрх">
      <div className="grid grid-cols-2 gap-2">
        {card("Хүн ам", a.population.population, "хүн · хорооны нийт")}
        {card("Өрх", a.population.households, "өрх · хорооны нийт")}
      </div>
      <p className="mt-1.5 text-[11px] leading-snug text-slate-500">
        {ok
          ? <>✓ Баталгаатай · <b>2025 он</b> · Үндэсний статистикийн хороо (ҮСХ), DT_NSO_0300_004V5 / 006V5 · CC BY 4.0. Радиусын доторх хүн ам биш.</>
          : a.population.reason}
      </p>
    </section>
  );
}

function FitCard({ fit, weights, onWeight }: { fit: Fit; weights: Record<FitKey, Weight>; onWeight: (k: FitKey, w: Weight) => void }) {
  const [edit, setEdit] = useState(false);
  return (
    <section aria-label="Таны шалгуурт нийцэх оноо" className="rounded-xl bg-cyan-50/60 p-3 ring-1 ring-cyan-200">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-extrabold">⭐ Таны шалгуураар</h3>
          <p className="text-[11px] text-slate-600">Энэ хороог 204 хороотой харьцуулсан, таны жингээр</p>
        </div>
        <FitBadge total={fit.total} />
      </div>
      <div className="mt-2"><FitBreakdown fit={fit} /></div>
      <button type="button" onClick={() => setEdit((e) => !e)} className="mt-2 text-[11px] font-bold text-cyan-800 underline underline-offset-2">
        {edit ? "Жин тохируулгыг хаах" : "Юу хэр чухлыг тохируулах"}
      </button>
      {edit && <div className="mt-2"><WeightControls weights={weights} onChange={onWeight} keys={["households", "low_competition", "bus_access"]} /></div>}
    </section>
  );
}

function RentSection({ a, type, items, onFocus }: {
  a: LocationAnalysis; type: ListingType | "all"; items: (ListingWithFacts & { distance_m: number })[]; onFocus: (id: string) => void;
}) {
  const link = uneguiSearchUrl(type, a.khoroo);
  return (
    <section aria-label="Ойрын түрээсийн зар" className="rounded-xl bg-amber-50/60 p-3 ring-1 ring-amber-200">
      <h3 className="text-base font-extrabold">🏢 Энэ орчмын түрээсийн зар</h3>
      <p className="text-xs text-slate-600">
        {type === "all" ? "Оффис ба худалдааны талбай" : LISTING_TYPE_LABEL[type]} · {a.poi.radius_m < 1000 ? `${a.poi.radius_m} м` : `${a.poi.radius_m / 1000} км`} радиус · таны шүүлтүүрээр
      </p>
      {items.length > 0 ? (
        <ul className="mt-2 divide-y divide-amber-100 rounded-lg bg-white ring-1 ring-amber-200">
          {items.map((l) => (
            <li key={l.id} className="flex items-center gap-2 px-3 py-2">
              <button type="button" onClick={() => onFocus(l.id)} className="min-w-0 flex-1 text-left">
                <span className="block truncate text-[13px] font-semibold">{l.title}</span>
                <span className="block text-[11px] text-slate-500">
                  <b className="text-slate-700">{priceLabel(l.price_mnt)}</b>{l.area_m2 != null && ` · ${l.area_m2} м²`} · {l.distance_m < 1000 ? `${l.distance_m} м` : `${(l.distance_m / 1000).toFixed(1)} км`}
                </span>
              </button>
              <a href={listingHref(l, a.khoroo)} target="_blank" rel="noopener noreferrer"
                className="shrink-0 rounded-lg bg-amber-600 px-2.5 py-1.5 text-[11px] font-extrabold text-white hover:bg-amber-700">unegui ↗</a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-xs text-slate-600">Баг шалгасан идэвхтэй зар энэ радиус дотор алга. Доорх товчоор unegui.mn дээрх одоо идэвхтэй заруудыг шууд харна уу.</p>
      )}
      <a href={link.url} target="_blank" rel="noopener noreferrer"
        className="mt-2 flex items-center justify-center gap-1 rounded-lg bg-white px-3 py-2 text-xs font-extrabold text-amber-800 ring-1 ring-amber-300 hover:bg-amber-100">
        {link.scope === "khoroo" ? `Идэвхтэй зарууд — ${link.label}` : link.label} ↗
      </a>
      {link.scope === "city" && a.khoroo && (
        <p className="mt-1 text-[11px] text-slate-500">Энэ хорооны unegui.mn хаяг тодорхойгүй тул хотын хайлтыг нээнэ.</p>
      )}
      <p className="mt-1 text-[11px] text-slate-500">Үнэ, талбайн шүүлтүүрийг unegui.mn дээр дахин тохируулна уу.</p>
    </section>
  );
}

function PoiSection({ a, businessType, onFocus }: { a: LocationAnalysis; businessType: string | null; onFocus: (id: string) => void }) {
  const [shown, setShown] = useState(30);
  const bt = getBusinessType(businessType);
  const poi = a.poi;
  const cats = POI_KINDS.filter((k) => poi.by_category[k] > 0).sort((x, y) => poi.by_category[y] - poi.by_category[x]);
  return (
    <section aria-label="Ойр орчмын газрууд">
      <h3 className="text-base font-extrabold">Ойр орчмын бүртгэлтэй газрууд</h3>
      <p className="text-xs text-slate-500">{radiusLabel(poi.radius_m)} радиус (шулуун зай) · OpenStreetMap · нөхцөлтэй</p>

      <div className="mt-2 rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
        <div className="text-2xl font-extrabold tabular-nums">{num(poi.total)} <span className="text-sm font-bold text-slate-500">бүртгэлтэй цэг</span></div>
        <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs">
          {(Object.keys(POI_GROUP_LABEL) as PoiGroup[]).map((g) => (
            <span key={g} className="flex items-center gap-1" title={POI_GROUP_LABEL[g].note}>
              <span className="h-2 w-2 rounded-full" style={{ background: GROUP_COLOR[g] }} />{POI_GROUP_LABEL[g].label}: <b>{poi.by_group[g]}</b>
            </span>
          ))}
        </div>
        {bt && (
          <div className="mt-2 text-xs">
            {poi.same_category
              ? <>Ижил ангиллын бүртгэл ({bt.label}): <b>{poi.same_category.count}</b> <span className="text-slate-500">— {bt.sameCategoryNote}. Өрсөлдөгч гэж батлагдаагүй.</span></>
              : <span className="text-slate-500">«{bt.label}» ангилалд шууд тохирох OSM ангилал байхгүй.</span>}
          </div>
        )}
        <div className="mt-1 text-xs text-slate-600">
          Нэргүй бичлэг: <b>{poi.unnamed}</b>
          {poi.ambiguous_assignment > 0 && <> · Хорооны хил давхцалтай: <b className="text-amber-700">{poi.ambiguous_assignment}</b></>}
        </div>
      </div>

      {cats.length > 0 && (
        <table className="mt-2 w-full text-xs">
          <tbody>
            {cats.map((k) => (
              <tr key={k} className={bt?.sameCategoryKinds.includes(k) ? "font-bold" : ""}>
                <td className="py-0.5">{POI_LABEL[k]}</td>
                <td className="py-0.5 text-right tabular-nums">{poi.by_category[k]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <p className="mt-2 text-[11px] leading-snug text-slate-500">
        OSM-д сайн дурынхны бүртгэсэн сонгосон 11 ангиллын цэг. Бүх бизнесийн бүрэн жагсаалт биш. Тоо нь хүний урсгал, эрэлтийг илэрхийлэхгүй.
      </p>

      {poi.records.length > 0 && (
        <ul className="mt-2 divide-y divide-slate-100 rounded-xl ring-1 ring-slate-200" aria-label="Ойр орчмын цэгүүд, ойроос нь">
          {poi.records.slice(0, shown).map((r) => (
            <li key={r.record_id}>
              <button onClick={() => onFocus(r.record_id)} className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[13px] hover:bg-slate-50">
                <span className="min-w-0 flex-1">
                  <span className={`block truncate ${r.name ? "font-semibold" : "italic text-slate-400"}`}>{r.name ?? "Нэргүй"}</span>
                  <span className="block text-[11px] text-slate-500">
                    {POI_LABEL[r.category]}
                    {r.location_assignment.status === "ambiguous_boundary" && <span className="text-amber-700"> · хорооны оноолт хоёрдмол</span>}
                  </span>
                </span>
                <span className="shrink-0 tabular-nums text-xs text-slate-600">{dist(r.distance_m)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {poi.records.length > shown && (
        <button onClick={() => setShown((s) => s + 50)} className="mt-2 w-full rounded-lg bg-slate-100 py-2 text-xs font-bold hover:bg-slate-200">
          Дахиад харуулах ({poi.records.length - shown} үлдсэн)
        </button>
      )}
      {poi.records_truncated && (
        <p className="mt-1 text-[11px] text-slate-500">Жагсаалтад хамгийн ойрын {poi.records.length}-ийг харуулав. Дээрх нийт тоо бүх цэгийг тоолсон.</p>
      )}
    </section>
  );
}
