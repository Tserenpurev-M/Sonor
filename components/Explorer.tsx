"use client";

// Хэрэглэгчийн урсгал: 1) бизнесийн ангилал → 2) байршил (газрын зураг/хороо) → 3) хүн ам, өрх →
// 4) ойр орчмын POI → 5) А/Б харьцуулалт → 6) AI тайлбар. Оноо, эрэмбэ, «тохиромжтой» шошго байхгүй.

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { BUSINESS_TYPES, getBusinessType } from "@/lib/businessTypes";
import { RADII, type LocationAnalysis, type Radius } from "@/lib/analysis";
import type { Side } from "@/lib/compare";
import { SIDE_COLOR, num, radiusLabel } from "@/lib/format";
import { GEO_MESSAGE, locateOnce, permissionState, type GeoStatus } from "@/lib/geolocate";
import {
  AREA_OPTIONS, LISTING_TYPE_LABEL, PRICE_OPTIONS, filterToQuery, listingTypeFor, listingsNear, priceLabel,
  type ListingFilter, type ListingSort, type ListingType, type ListingWithFacts,
} from "@/lib/listings";
import ListingsPanel, { type ListingsResponse } from "./ListingsPanel";
import FitPanel from "./FitPanel";
import { START_WEIGHTS, budgetValue, computeFit, khorooFitValues, type Fit, type FitKey, type KhorooFacts, type Weight } from "@/lib/fit";
import Header from "./Header";
import DataNotice from "./DataNotice";
import LocationPanel, { type KhorooOption } from "./LocationPanel";
import ComparePanel from "./ComparePanel";
import ReportPanel, { type ReportRequest } from "./ReportPanel";
import type { MapKhoroo } from "./KhorooMap";

const KhorooMap = dynamic(() => import("./KhorooMap"), {
  ssr: false,
  loading: () => <div className="grid h-full w-full place-items-center bg-slate-100 text-sm text-slate-500 animate-pulse">Газрын зураг ачаалж байна…</div>,
});

interface Selection { lat: number; lng: number; khorooId: string | null; via: "map" | "list" | "gps" | "listing"; accuracy?: number }
interface Fetched { key: string; data?: LocationAnalysis; error?: string }

const SIDES: Side[] = ["A", "B"];
const sideName = (s: Side) => (s === "A" ? "А" : "Б");

export default function Explorer({ khoroos }: { khoroos: (KhorooOption & MapKhoroo)[] }) {
  const [businessType, setBusinessType] = useState<string | null>(null);
  const [radius, setRadius] = useState<Radius>(1000);
  const [active, setActive] = useState<Side>("A");
  const [sel, setSel] = useState<Record<Side, Selection | null>>({ A: null, B: null });
  const [fetched, setFetched] = useState<Record<Side, Fetched | null>>({ A: null, B: null });
  const [focusPoi, setFocusPoi] = useState<string | null>(null);
  const [geo, setGeo] = useState<{ status: GeoStatus; side: Side | null }>({ status: "idle", side: null });

  // Түрээсийн зарын шүүлтүүр. Төрөл null = бизнесийн ангиллаас автоматаар (кофе → талбай, оффис → оффис)
  const [typeOverride, setTypeOverride] = useState<ListingType | "all" | null>(null);
  const [maxPrice, setMaxPrice] = useState<number | null>(null);
  const [areaId, setAreaId] = useState("any");
  const [sortBy, setSortBy] = useState<ListingSort>("fit_desc");
  const [focusListing, setFocusListing] = useState<string | null>(null);
  const [listingsRes, setListingsRes] = useState<{ key: string; data?: ListingsResponse; error?: string } | null>(null);
  const listingType = typeOverride ?? listingTypeFor(businessType);

  // Ил тод оноо: сервер 204 хорооны баримт + хувийг өгнө, оноог хэрэглэгчийн жингээр энд бодно
  const [weights, setWeights] = useState<Record<FitKey, Weight>>(START_WEIGHTS);
  const [factsRes, setFactsRes] = useState<{ business: string; facts: KhorooFacts[] } | null>(null);
  useEffect(() => {
    const ctrl = new AbortController();
    const b = businessType ?? "";
    fetch(`/api/khoroo-facts?business=${encodeURIComponent(b)}`, { signal: ctrl.signal })
      .then((r) => r.json())
      .then((body) => setFactsRes({ business: b, facts: body.facts }))
      .catch(() => {});
    return () => ctrl.abort();
  }, [businessType]);
  const facts = factsRes?.facts ?? null;
  const factsById = useMemo(() => new Map((facts ?? []).map((f) => [f.id, f])), [facts]);
  const fitById = useMemo(() => new Map<string, Fit>((facts ?? []).map((f) => [f.id, computeFit(khorooFitValues(f), weights)])), [facts, weights]);
  const setWeight = (k: FitKey, w: Weight) => setWeights((x) => ({ ...x, [k]: w }));
  const filter: ListingFilter = useMemo(() => {
    const area = AREA_OPTIONS.find((x) => x.id === areaId) ?? AREA_OPTIONS[0];
    return { type: listingType, maxPrice, minArea: area.min, maxArea: area.max };
  }, [listingType, maxPrice, areaId]);
  const listingsKey = `${filterToQuery(filter)}|${businessType ?? ""}|${sortBy}`;
  useEffect(() => {
    const ctrl = new AbortController();
    const q = filterToQuery(filter);
    if (businessType) q.set("business", businessType);
    q.set("sort", sortBy);
    fetch(`/api/listings?${q}`, { signal: ctrl.signal })
      .then(async (r) => {
        const body = await r.json();
        setListingsRes(r.ok ? { key: listingsKey, data: body } : { key: listingsKey, error: body.error ?? `HTTP ${r.status}` });
      })
      .catch((e) => { if (e.name !== "AbortError") setListingsRes({ key: listingsKey, error: "Сүлжээний алдаа" }); });
    return () => ctrl.abort();
  }, [filter, businessType, sortBy, listingsKey]);
  // Шинэ хариу иртэл өмнөх жагсаалтыг харуулсаар байна (анивчихгүй)
  const listingsData = listingsRes?.data ?? null;
  const listings: ListingWithFacts[] = listingsData?.listings ?? [];
  // Зарын оноо = зарын хорооны үзүүлэлтүүд + төсөвт багтах эсэх (дээд хязгаар тавьсан үед)
  const fitForListing = (l: ListingWithFacts): Fit => {
    const f = l.facts.khoroo ? factsById.get(l.facts.khoroo.id) : undefined;
    const v = f ? khorooFitValues(f) : { households: null, bus_access: null };
    return computeFit(maxPrice != null ? { ...v, budget: budgetValue(l.price_mnt, maxPrice) } : v, weights);
  };

  // Одоогийн байршил: auto=true үед зөвхөн тухайн тал хоосон хэвээр байвал тавина (хэрэглэгчийн сонголтыг дарахгүй)
  const locate = useCallback((side: Side, auto: boolean) => {
    setGeo({ status: "locating", side });
    locateOnce().then(
      (fix) => {
        setFocusPoi(null);
        setSel((s) => (auto && s[side] ? s : { ...s, [side]: { lat: fix.lat, lng: fix.lng, khorooId: null, via: "gps", accuracy: fix.accuracy } }));
        setGeo({ status: "ok", side });
      },
      (status: GeoStatus) => setGeo({ status, side }),
    );
  }, []);

  // Хуудас нээгдэхэд одоогийн байршлыг шууд татаж «Байршил А» болгоно. Өмнө нь татгалзсан бол дахин асуухгүй.
  const autoLocated = useRef(false);
  useEffect(() => {
    if (autoLocated.current) return;
    autoLocated.current = true;
    permissionState().then((st) => { if (st !== "denied") locate("A", true); });
  }, [locate]);

  const keyOf = useCallback((s: Selection | null) =>
    s ? `${s.lat.toFixed(6)},${s.lng.toFixed(6)}|${s.khorooId ?? ""}|${radius}|${businessType ?? ""}` : null, [radius, businessType]);

  // Сонголт/радиус/ангилал өөрчлөгдөхөд сервераас шинжилгээ авна (7,407 цэгийг клиент рүү илгээхгүй)
  useEffect(() => {
    const ctrls: AbortController[] = [];
    for (const side of SIDES) {
      const s = sel[side];
      const key = keyOf(s);
      if (!s || !key) continue;
      const ctrl = new AbortController();
      ctrls.push(ctrl);
      const q = new URLSearchParams({ lat: String(s.lat), lng: String(s.lng), radius: String(radius) });
      if (s.khorooId) q.set("khoroo", s.khorooId);
      if (businessType) q.set("business", businessType);
      fetch(`/api/location?${q}`, { signal: ctrl.signal })
        .then(async (r) => {
          const body = await r.json();
          setFetched((f) => ({ ...f, [side]: r.ok ? { key, data: body } : { key, error: body.error ?? `HTTP ${r.status}` } }));
        })
        .catch((e) => { if (e.name !== "AbortError") setFetched((f) => ({ ...f, [side]: { key, error: "Сүлжээний алдаа" } })); });
    }
    return () => ctrls.forEach((c) => c.abort());
  }, [sel, radius, businessType, keyOf]);

  const current = (side: Side) => {
    const f = fetched[side];
    return f && f.key === keyOf(sel[side]) ? f : null;
  };
  const analysis = (side: Side) => current(side)?.data ?? null;

  const pick = useCallback((lat: number, lng: number) => {
    setFocusPoi(null);
    setFocusListing(null);
    setSel((s) => ({ ...s, [active]: { lat, lng, khorooId: null, via: "map" } }));
  }, [active]);

  const chooseKhoroo = (id: string, moveToCentroid: boolean) => {
    setFocusPoi(null);
    const k = khoroos.find((x) => x.id === id);
    if (!k) return;
    setSel((s) => {
      const prev = s[active];
      const next: Selection = moveToCentroid || !prev
        ? { lat: k.lat, lng: k.lng, khorooId: id, via: "list" }
        : { ...prev, khorooId: id };
      return { ...s, [active]: next };
    });
  };

  const a = analysis("A"), b = analysis("B");
  const reportRequest: ReportRequest | null = useMemo(() => {
    const locs = SIDES.flatMap((s) => (sel[s] ? [{ lat: sel[s]!.lat, lng: sel[s]!.lng, khorooId: sel[s]!.khorooId }] : []));
    return locs.length ? { locations: locs, radius, businessType } : null;
  }, [sel, radius, businessType]);

  const bt = getBusinessType(businessType);
  const activeSel = sel[active];
  const nearbyListings = activeSel ? listingsNear(listings, activeSel.lat, activeSel.lng, radius) : [];
  // Зарын жагсаалтаас «Газрын зураг» дарахад: тухайн зарыг идэвхтэй байршил болгож, газрын зураг руу гүйлгэнэ
  const showListing = (l: ListingWithFacts) => {
    setFocusPoi(null);
    setFocusListing(l.id);
    setSel((s) => ({ ...s, [active]: { lat: l.lat, lng: l.lng, khorooId: null, via: "listing" } }));
    document.getElementById("map-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const select = "rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold focus:border-sky-500 focus:outline-none";
  const pill = (on: boolean) =>
    `shrink-0 whitespace-nowrap rounded-full px-3 py-2 md:py-1.5 text-xs font-bold ring-1 transition active:scale-95 ${on ? "bg-slate-900 text-white ring-slate-900" : "bg-white text-slate-700 ring-slate-300 hover:bg-slate-50"}`;

  // Mobile: газрын зураг ба дэлгэрэнгүй хэсгийн хооронд шилжих
  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  const chooseSide = (s: Side) => { setActive(s); setFocusPoi(null); };
  // POI жагсаалтаас дарахад: mobile-д газрын зураг дэлгэцнээс гадуур байдаг тул тийш нь гүйлгэнэ
  const focusPoiOnMap = (id: string) => {
    setFocusPoi(id);
    if (window.matchMedia("(max-width: 1023px)").matches) scrollTo("map-section");
  };

  return (
    <>
      <Header />
      <div className="border-b border-slate-200 bg-white px-3 md:px-5 py-2 md:py-2.5 flex flex-col md:flex-row md:flex-wrap md:items-center gap-x-5 gap-y-1.5">
        {/* Mobile: нэг мөрөнд хажуу тийш гүйлгэнэ; desktop: мөр шилжинэ */}
        <div className="no-scrollbar fade-x -mx-3 pl-3 pr-8 md:mx-0 md:px-0 flex items-center gap-1.5 overflow-x-auto md:flex-wrap md:overflow-visible" role="group" aria-label="Бизнесийн ангилал">
          <span className="mr-1 shrink-0 text-[11px] font-extrabold text-slate-500"><span className="md:hidden">Ангилал</span><span className="hidden md:inline">1. Бизнесийн ангилал</span></span>
          {BUSINESS_TYPES.map((x) => (
            <button key={x.id} aria-pressed={businessType === x.id} className={pill(businessType === x.id)} onClick={() => setBusinessType(x.id)}>
              <span aria-hidden>{x.icon}</span> {x.label}
            </button>
          ))}
        </div>
        <div className="no-scrollbar -mx-3 px-3 md:mx-0 md:px-0 flex items-center gap-1.5 overflow-x-auto" role="group" aria-label="Хайлтын радиус">
          <span className="mr-1 shrink-0 text-[11px] font-extrabold text-slate-500">Радиус <span className="font-semibold">(шулуун зай)</span></span>
          {RADII.map((r) => (
            <button key={r} aria-pressed={radius === r} className={pill(radius === r)} onClick={() => setRadius(r)}>{radiusLabel(r)}</button>
          ))}
        </div>
        <div className="no-scrollbar -mx-3 px-3 md:mx-0 md:px-0 flex items-center gap-1.5 overflow-x-auto" role="group" aria-label="Түрээсийн зарын шүүлтүүр">
          <span className="mr-1 shrink-0 text-[11px] font-extrabold text-slate-500">🏢 Түрээс</span>
          <select aria-label="Талбайн төрөл" value={typeOverride ?? "auto"} className={select}
            onChange={(e) => setTypeOverride(e.target.value === "auto" ? null : (e.target.value as ListingType | "all"))}>
            <option value="auto">{businessType ? `Ангиллаар: ${listingType === "all" ? "бүгд" : LISTING_TYPE_LABEL[listingType].toLowerCase()}` : "Төрөл: бүгд"}</option>
            <option value="retail">{LISTING_TYPE_LABEL.retail}</option>
            <option value="office">{LISTING_TYPE_LABEL.office}</option>
            <option value="all">Бүгд</option>
          </select>
          <select aria-label="Сарын түрээсийн дээд хязгаар" value={maxPrice ?? ""} className={select}
            onChange={(e) => setMaxPrice(e.target.value ? Number(e.target.value) : null)}>
            {PRICE_OPTIONS.map((v) => <option key={v ?? "any"} value={v ?? ""}>{v == null ? "Үнэ: хязгааргүй" : `≤ ${priceLabel(v)}`}</option>)}
          </select>
          <select aria-label="Талбайн хэмжээ" value={areaId} className={select} onChange={(e) => setAreaId(e.target.value)}>
            {AREA_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
          {facts && (
            <button type="button" onClick={() => document.getElementById("fit")?.scrollIntoView({ behavior: "smooth" })}
              className="shrink-0 rounded-full bg-cyan-700 px-3 py-1.5 text-xs font-extrabold text-white hover:bg-cyan-800">
              ⭐ Оноо ↓
            </button>
          )}
          {listingsData && listings.length > 0 && (
            <button type="button" onClick={() => document.getElementById("listings")?.scrollIntoView({ behavior: "smooth" })}
              className="shrink-0 rounded-full bg-amber-600 px-3 py-1.5 text-xs font-extrabold text-white hover:bg-amber-700">
              {listings.length} зар ↓
            </button>
          )}
        </div>
      </div>
      <DataNotice />

      <main className="flex-1 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_440px] gap-3 p-3 md:p-4 min-h-0">
        <section id="map-section" className="relative scroll-mt-2 h-[58vh] lg:h-[calc(100vh-210px)] min-h-[340px] rounded-2xl overflow-hidden ring-1 ring-slate-200 bg-white" aria-label="Улаанбаатарын газрын зураг">
          {geo.status !== "idle" && geo.status !== "ok" && (
            <div role="status" className={`absolute left-1/2 top-3 z-[1001] flex w-[min(92%,26rem)] -translate-x-1/2 items-start gap-2 rounded-xl px-3 py-2 text-xs shadow ring-1 ${geo.status === "locating" ? "bg-white text-slate-700 ring-slate-200" : "bg-amber-50 text-amber-900 ring-amber-200"}`}>
              <span aria-hidden className={geo.status === "locating" ? "animate-pulse" : ""}>📍</span>
              <span className="flex-1">{GEO_MESSAGE[geo.status]}</span>
              {geo.status !== "locating" && (
                <button type="button" onClick={() => setGeo({ status: "idle", side: null })} aria-label="Хаах" className="font-bold text-amber-700 hover:text-amber-900">✕</button>
              )}
            </div>
          )}
          <KhorooMap
            khoroos={khoroos}
            locations={{
              A: sel.A ? { lat: sel.A.lat, lng: sel.A.lng, analysis: a } : null,
              B: sel.B ? { lat: sel.B.lat, lng: sel.B.lng, analysis: b } : null,
            }}
            active={active}
            radius={radius}
            sameKinds={bt?.sameCategoryKinds ?? []}
            focusPoi={focusPoi}
            onPick={pick}
            locating={geo.status === "locating"}
            onLocate={() => locate(active, false)}
            listings={listings}
            focusListing={focusListing}
            fitTotals={fitById}
          />
        </section>
        <aside id="details" className="scroll-mt-2 lg:h-[calc(100vh-210px)] lg:overflow-y-auto rounded-2xl bg-white ring-1 ring-slate-200">
          <div className="sticky top-0 z-10 flex gap-1 border-b border-slate-200 bg-white p-2" role="tablist" aria-label="Байршил">
            {SIDES.map((s) => (
              <button key={s} role="tab" aria-selected={active === s} onClick={() => chooseSide(s)}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-sm font-extrabold transition ${active === s ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"}`}>
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: SIDE_COLOR[s] }} />
                Байршил {sideName(s)}
                <span className="font-semibold opacity-70">{sel[s] ? "✓" : ""}</span>
              </button>
            ))}
          </div>
          <LocationPanel
            key={active}
            side={active}
            analysis={analysis(active)}
            loading={!!sel[active] && !current(active)}
            error={current(active)?.error ?? null}
            hasPoint={!!sel[active]}
            via={sel[active]?.via ?? null}
            accuracy={sel[active]?.accuracy ?? null}
            locating={geo.status === "locating"}
            onLocate={() => locate(active, false)}
            khoroos={khoroos}
            businessType={businessType}
            onChooseKhoroo={chooseKhoroo}
            onFocusPoi={focusPoiOnMap}
            onClear={() => setSel((s) => ({ ...s, [active]: null }))}
            listingType={listingType}
            nearbyListings={nearbyListings}
            fit={analysis(active)?.khoroo ? fitById.get(analysis(active)!.khoroo!.id) ?? null : null}
            weights={weights}
            onWeight={setWeight}
            onFocusListing={(id) => { setFocusListing(id); if (window.matchMedia("(max-width: 1023px)").matches) scrollTo("map-section"); }}
          />
          {active === "A" && sel.A && !sel.B && (
            <div className="mx-4 mb-4 rounded-xl bg-sky-50 p-3 text-xs text-sky-900 ring-1 ring-sky-200">
              Харьцуулах бол <button className="font-extrabold underline" onClick={() => setActive("B")}>Байршил Б</button>-г сонгоод газрын зураг дээр дарна уу.
            </div>
          )}
        </aside>
      </main>

      <FitPanel
        facts={facts}
        fitById={fitById}
        weights={weights}
        onWeight={setWeight}
        businessType={businessType}
        listingType={listingType}
        selectedId={analysis(active)?.khoroo?.id ?? null}
        onChoose={(id) => { chooseKhoroo(id, true); scrollTo("map-section"); }}
      />
      <ListingsPanel
        data={listingsData}
        loading={!listingsRes || listingsRes.key !== listingsKey}
        error={listingsRes?.error ?? null}
        businessType={businessType}
        sort={sortBy}
        onSort={setSortBy}
        focused={focusListing}
        onShowOnMap={showListing}
        fitFor={fitForListing}
      />
      {a && b ? <ComparePanel a={a} b={b} /> : (
        <p className="mx-3 md:mx-4 mb-3 text-xs text-slate-500">Хоёр байршил (А, Б) сонгосны дараа харьцуулалт энд гарна.</p>
      )}
      <ReportPanel request={reportRequest} />
      <MobileBar
        active={active}
        selected={{ A: !!sel.A, B: !!sel.B }}
        analysis={analysis(active)}
        loading={!!sel[active] && !current(active)}
        error={current(active)?.error ?? null}
        hasPoint={!!sel[active]}
        onSide={(s) => { chooseSide(s); scrollTo("map-section"); }}
        onDetails={() => scrollTo("details")}
      />
      <footer className="px-4 pb-24 lg:pb-6 text-center text-[11px] text-slate-400">
        Хүн ам, өрх: ҮСХ (CC BY 4.0) · Газрын зураг, POI: © OpenStreetMap contributors (ODbL) · Хорооны хил: khoroo-map (албан бус) · Түрээсийн зар: unegui.mn (холбоос) · ҮСХ энэ бүтээгдэхүүнийг дэмжээгүй
      </footer>
    </>
  );
}

/** Mobile-ийн доод самбар: А/Б солих, идэвхтэй байршлын товч дүн, дэлгэрэнгүй рүү очих. Desktop-д харагдахгүй. */
function MobileBar(p: {
  active: Side; selected: Record<Side, boolean>; analysis: LocationAnalysis | null; loading: boolean; error: string | null;
  hasPoint: boolean; onSide: (s: Side) => void; onDetails: () => void;
}) {
  const a = p.analysis;
  let summary: ReactNode;
  if (!p.hasPoint) summary = <>Газрын зураг дээр дарж <b>байршил {sideName(p.active)}</b>-г сонгоно уу</>;
  else if (p.error) summary = <span className="text-red-700">Ачаалж чадсангүй</span>;
  else if (p.loading || !a) summary = <span className="text-slate-500">Ачаалж байна…</span>;
  else if (a.khoroo_resolution.status === "ambiguous_boundary") summary = <span className="font-bold text-amber-800">⚠ Хороо хоёрдмол — дэлгэрэнгүйд сонгоно уу</span>;
  else if (!a.khoroo) summary = <span className="text-amber-800">Хорооны хилийн гадна</span>;
  else summary = (
    <>
      <b className="block truncate">{a.khoroo.name}</b>
      <span className="text-slate-600">{num(a.population.population)} хүн · {num(a.population.households)} өрх · {a.poi.total} POI</span>
    </>
  );
  return (
    <div className="lg:hidden fixed inset-x-0 bottom-0 z-[1100] border-t border-slate-200 bg-white/95 px-3 py-2 shadow-[0_-4px_16px_rgb(15_23_42/0.08)] backdrop-blur"
      style={{ paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))" }} aria-label="Байршлын товч мэдээлэл">
      <div className="flex items-center gap-2">
        <div className="flex shrink-0 rounded-xl bg-slate-100 p-0.5" role="group" aria-label="Идэвхтэй байршил">
          {SIDES.map((s) => (
            <button key={s} type="button" aria-pressed={p.active === s} onClick={() => p.onSide(s)}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-extrabold transition ${p.active === s ? "bg-slate-900 text-white" : "text-slate-600"}`}>
              <span className="h-2 w-2 rounded-full" style={{ background: SIDE_COLOR[s] }} />
              {sideName(s)}{p.selected[s] ? " ✓" : ""}
            </button>
          ))}
        </div>
        <div className="min-w-0 flex-1 text-xs leading-snug" aria-live="polite">{summary}</div>
        {p.hasPoint && (
          <button type="button" onClick={p.onDetails} className="shrink-0 rounded-xl bg-slate-900 px-3 py-2 text-xs font-extrabold text-white active:scale-95">
            Дэлгэрэнгүй ↓
          </button>
        )}
      </div>
    </div>
  );
}
