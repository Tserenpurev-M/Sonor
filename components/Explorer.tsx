"use client";

// Хэрэглэгчийн урсгал (энгийн, нэг чиглэлтэй):
//   1) Эхлэл: «Ямар бизнес нээх гэж байна вэ?» → 2) Танд тохирох газрууд (жагсаалт + газрын зураг, ижил дугаар)
//   → 3) Газрын дэлгэрэнгүй: оноо + «Яагаад?», unegui.mn идэвхтэй зар, харьцуулах, AI тайлбар, ойр орчим.
// Оноо = хэрэглэгчийн «Юу чухал вэ?» жингээр 204 хороотой харьцуулсан ил тод дундаж (lib/fit.ts).

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getBusinessType, BUSINESS_TYPES } from "@/lib/businessTypes";
import type { LocationAnalysis, Radius } from "@/lib/analysis";
import { GEO_MESSAGE, locateOnce, type GeoStatus } from "@/lib/geolocate";
import { filterToQuery, listingTypeFor, listingsNear, type ListingFilter, type ListingWithFacts } from "@/lib/listings";
import { WEIGHT_LABEL, computeFit, khorooFitValues, startWeights, type Fit, type FitKey, type KhorooFacts, type ModelSummary, type Weight } from "@/lib/fit";
import Header from "./Header";
import Landing from "./Landing";
import PlaceList, { type RankedPlace } from "./PlaceList";
import PlaceDetail from "./PlaceDetail";
import SourcesDialog from "./SourcesDialog";
import FeedbackDialog from "./FeedbackDialog";
import WishDialog from "./WishDialog";
import type { FeedbackContext } from "@/lib/feedback";
import MethodDialog, { type ZoneStats } from "./MethodDialog";
import { PRIORITY_LABEL, WeightControls } from "./fit-ui";
import type { ReportRequest } from "./ReportPanel";
import { competitionThresholds } from "@/lib/why";
import { GAP_WEIGHTS, gapCompetition, gapEligible, modeAvailable, type ListMode } from "@/lib/modes";
import { sonorLevel } from "@/lib/historyNav";
import { track, trackVisit } from "@/lib/track";
import { DEFAULT_PRICE_LEVEL, PRICE_LEVELS, withPriceLevel, type PriceLevel } from "@/lib/priceLevel";
import type { MapKhoroo } from "./KhorooMap";
import BrandLoader from "./BrandLoader";
import { Icon } from "./Icon";

const KhorooMap = dynamic(() => import("./KhorooMap"), {
  ssr: false,
  loading: () => <div className="grid h-full w-full place-items-center bg-slate-100"><BrandLoader label="Газрын зураг ачаалж байна…" size="lg" /></div>,
});

export interface KhorooOption { id: string; name: string; district: string; khoroo: string; lat: number; lng: number }

interface Selection { lat: number; lng: number; khorooId: string | null; via: "map" | "list" | "gps" | "listing"; accuracy?: number }
interface Fetched { key: string; data?: LocationAnalysis; error?: string }

const PRIORITY_KEYS: FitKey[] = ["similar", "activity", "density", "bus_access", "low_competition"];
const PAGE = 10;

export default function Explorer({ khoroos }: { khoroos: (KhorooOption & MapKhoroo)[] }) {
  const [businessType, setBusinessType] = useState<string | null>(null);
  const [weights, setWeights] = useState<Record<FitKey, Weight>>(() => startWeights(null));
  // Үнийн түвшин бизнес, горим солиход хадгалагдана (хэрэглэгчийн бизнесийн шинж чанар)
  const [priceLevel, setPriceLevel] = useState<PriceLevel>(DEFAULT_PRICE_LEVEL);
  const [prioOpen, setPrioOpen] = useState(false);
  const [mode, setMode] = useState<ListMode>("cluster");
  const [radius, setRadius] = useState<Radius>(1000);
  const [focus, setFocus] = useState<Selection | null>(null);
  const [pinned, setPinned] = useState<Selection | null>(null);
  const [fetched, setFetched] = useState<Record<"focus" | "pinned", Fetched | null>>({ focus: null, pinned: null });
  const [focusPoi, setFocusPoi] = useState<string | null>(null);
  const [focusListing, setFocusListing] = useState<string | null>(null);
  const [geo, setGeo] = useState<GeoStatus>("idle");
  const [shown, setShown] = useState(PAGE);
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [methodOpen, setMethodOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [wishOpen, setWishOpen] = useState(false);
  // Утсан дээр зураг жижиг (жагсаалт, товч эрт харагдана), хүсвэл томруулна
  const [mapBig, setMapBig] = useState(false);

  const bt = getBusinessType(businessType);
  const listingType = listingTypeFor(businessType);

  // ── 204 хорооны баримт → оноо (хэрэглэгчийн жингээр) ──
  const [facts, setFacts] = useState<{ business: string; rows: KhorooFacts[]; model: ModelSummary; zones: ZoneStats } | null>(null);
  useEffect(() => {
    if (!businessType) return;
    const ctrl = new AbortController();
    fetch(`/api/khoroo-facts?business=${encodeURIComponent(businessType)}`, { signal: ctrl.signal })
      .then((r) => r.json())
      .then((body) => setFacts({ business: businessType, rows: body.facts, model: body.model, zones: body.zones }))
      .catch(() => {});
    return () => ctrl.abort();
  }, [businessType]);
  const rows = facts && facts.business === businessType ? facts.rows : null;
  const model = facts && facts.business === businessType ? facts.model : null;
  const thresholds = useMemo(() => competitionThresholds(rows ?? []), [rows]);
  const factsById = useMemo(() => new Map((rows ?? []).map((f) => [f.id, f])), [rows]);
  const gapComp = useMemo(() => gapCompetition(rows ?? []), [rows]);
  // gap горимд «ижил төрлийн газар цөөн» = оршин суугч тутамд (lib/modes.ts); бусад үед хуучин хувь
  const effWeights = useMemo(() => withPriceLevel(weights, priceLevel), [weights, priceLevel]);
  const fitById = useMemo(() => new Map<string, Fit>((rows ?? []).map((f) => [f.id, computeFit(
    mode === "gap" ? { ...khorooFitValues(f), low_competition: gapComp.get(f.id) ?? null } : khorooFitValues(f), effWeights)])), [rows, effWeights, mode, gapComp]);
  const ranked: RankedPlace[] | null = useMemo(() => {
    if (!rows) return null;
    return rows
      .map((f) => ({ f, fit: fitById.get(f.id)! }))
      .filter((x) => x.fit.total != null && (mode !== "gap" || gapEligible(x.f, thresholds, gapComp.get(x.f.id))))
      .sort((a, b) => b.fit.total! - a.fit.total! || a.f.id.localeCompare(b.f.id))
      .map((x, i) => ({ ...x, n: i + 1 }));
  }, [rows, fitById, mode, thresholds, gapComp]);
  const khorooById = useMemo(() => new Map(khoroos.map((k) => [k.id, k])), [khoroos]);
  // Дугаартай тэмдэг ба сонголт хорооны «гол цэг» дээр — оноо тэндээс 1 км-ээр бодогддог
  const topPlaces = (ranked ?? []).slice(0, shown).map((r) => ({ id: r.f.id, lat: r.f.anchor.lat, lng: r.f.anchor.lng, n: r.n }));

  // ── Баг шалгасан идэвхтэй түрээсийн зар (ихэнхдээ хоосон; гол зам нь unegui.mn-ийн шууд хайлт) ──
  const [listings, setListings] = useState<ListingWithFacts[]>([]);
  useEffect(() => {
    if (!businessType) return;
    const ctrl = new AbortController();
    const f: ListingFilter = { type: listingType, maxPrice: null, minArea: null, maxArea: null };
    const q = filterToQuery(f);
    q.set("business", businessType);
    fetch(`/api/listings?${q}`, { signal: ctrl.signal })
      .then((r) => r.json())
      .then((body) => setListings(body.listings ?? []))
      .catch(() => {});
    return () => ctrl.abort();
  }, [businessType, listingType]);

  // ── Сонгосон газрын шинжилгээ (/api/location) ──
  const keyOf = useCallback((s: Selection | null) =>
    s ? `${s.lat.toFixed(6)},${s.lng.toFixed(6)}|${s.khorooId ?? ""}|${radius}|${businessType ?? ""}` : null, [radius, businessType]);
  useEffect(() => {
    const ctrls: AbortController[] = [];
    for (const slot of ["focus", "pinned"] as const) {
      const s = slot === "focus" ? focus : pinned;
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
          setFetched((f) => ({ ...f, [slot]: r.ok ? { key, data: body } : { key, error: body.error ?? `HTTP ${r.status}` } }));
        })
        .catch((e) => { if (e.name !== "AbortError") setFetched((f) => ({ ...f, [slot]: { key, error: "Сүлжээний алдаа" } })); });
    }
    return () => ctrls.forEach((c) => c.abort());
  }, [focus, pinned, radius, businessType, keyOf]);
  const cur = (slot: "focus" | "pinned") => {
    const f = fetched[slot];
    return f && f.key === keyOf(slot === "focus" ? focus : pinned) ? f : null;
  };
  const focusA = cur("focus")?.data ?? null;
  const pinnedA = cur("pinned")?.data ?? null;

  // ── Үйлдлүүд ──
  const scrollTop = () => {
    document.getElementById("sidebar")?.scrollTo({ top: 0, behavior: "smooth" });
    if (window.matchMedia("(max-width: 1023px)").matches) document.getElementById("map-section")?.scrollIntoView({ behavior: "smooth" });
  };
  const open = (s: Selection) => { setFocusPoi(null); setFocusListing(null); setFocus(s); scrollTop(); };
  // Хоёр дахь газар нээгдэхэд харьцуулалт руу гүйлгэнэ (хуудасны доор нуугдаж байсан)
  const scrolledFor = useRef<Selection | null>(null);
  useEffect(() => {
    if (!pinned || !focus || !pinnedA || !focusA || scrolledFor.current === focus) return;
    scrolledFor.current = focus; // нэг газарт нэг л удаа (радиус солиход дахин гүйлгэхгүй)
    const t = setTimeout(() => document.getElementById("compare")?.scrollIntoView({ behavior: "smooth", block: "start" }), 150);
    return () => clearTimeout(t);
  }, [pinned, focus, pinnedA, focusA]);
  const selectKhoroo = (id: string) => {
    const a = factsById.get(id)?.anchor ?? khorooById.get(id);
    if (a) { setRadius(1000); open({ lat: a.lat, lng: a.lng, khorooId: id, via: "list" }); }
  };
  const pickPoint = useCallback((lat: number, lng: number) => {
    setFocusPoi(null); setFocusListing(null);
    setFocus({ lat, lng, khorooId: null, via: "map" });
    document.getElementById("sidebar")?.scrollTo({ top: 0, behavior: "smooth" });
  }, []);
  const locate = () => {
    setGeo("locating");
    locateOnce().then(
      (fix) => { setGeo("ok"); open({ lat: fix.lat, lng: fix.lng, khorooId: null, via: "gps", accuracy: fix.accuracy }); },
      (st: GeoStatus) => setGeo(st),
    );
  };
  const pin = () => { if (focus) { track("compare", { business: businessType, khoroo: focusA?.khoroo?.id ?? null }); setPinned(focus); setFocus(null); scrollTop(); } };
  const home = () => { setBusinessType(null); setFocus(null); setPinned(null); setShown(PAGE); window.scrollTo({ top: 0 }); };

  // ── Утасны «буцах» (шудрах, Android товч, хөтчийн ←) апп доторх алхмыг дагана ──
  // Түвшин: 0 = эхлэл, 1 = жагсаалт, 2 = газрын дэлгэрэнгүй. Түүхийн бичлэг бүр түвшнээ хадгална,
  // тэгэхээр «буцах» дарахад сайтаас гарахгүй, нэг алхам буцна (баг 12-16).
  // ── Нэргүй хэрэглээний статистик (/admin): табын анхны нээлт, нээсэн хороо (координат биш) ──
  useEffect(() => { trackVisit(); }, []);
  const openedKhoroo = focusA?.khoroo?.id ?? null;
  useEffect(() => {
    if (!openedKhoroo || !focus) return;
    track("place_open", { khoroo: openedKhoroo, via: focus.via === "listing" ? null : focus.via, business: businessType, price_level: priceLevel });
    // зөвхөн шинэ газар нээгдэхэд (жин, үнийн түвшин солиход дахин тоолохгүй)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openedKhoroo, focus]);

  const view = !businessType ? 0 : focus ? 2 : 1;
  const viewRef = useRef(view);
  useEffect(() => { viewRef.current = view; }, [view]);
  useEffect(() => {
    if (sonorLevel(history.state) == null) history.replaceState({ ...history.state, sonor: 0 }, "");
    history.scrollRestoration = "manual"; // гүйлгэлтийг бид өөрсдөө удирдана
    const onPop = () => {
      const lvl = sonorLevel(history.state);
      // Апп-ын бус мөр (жишээ нь #hash холбоос) — одоогийн алхмаа хадгалж, тэр мөрийг түвшинтэй болгоно.
      // Өмнө нь үүнийг «эхлэл» гэж уншаад «AI тайлбар» дээр дарахад эхний нүүр рүү үсэрдэг байв (12-16).
      if (lvl == null) { history.replaceState({ ...history.state, sonor: viewRef.current }, ""); return; }
      if (lvl === 0) { setBusinessType(null); setFocus(null); setPinned(null); setShown(PAGE); window.scrollTo({ top: 0 }); }
      else if (lvl === 1) { setFocus(null); document.getElementById("sidebar")?.scrollTo({ top: 0 }); }
      // lvl 2 руу «урагш» очвол нээх газар мэдэгдэхгүй — жагсаалт дээр үлдэнэ
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  useEffect(() => {
    const now = sonorLevel(history.state);
    if (now == null) { history.replaceState({ ...history.state, sonor: view }, ""); return; }
    if (view > now) for (let l = now + 1; l <= view; l++) history.pushState({ sonor: l }, "");
    else if (view < now) history.go(view - now); // апп доторх товчоор буцсан — түүхийг ч мөн буцаана
  }, [view]);

  const chooseBusiness = (id: string) => { track("business", { business: id, price_level: priceLevel }); setBusinessType(id); setWeights(startWeights(id)); setMode("cluster"); setFocus(null); setShown(PAGE); };
  const chooseMode = (m: ListMode) => { setMode(m); setWeights(m === "gap" ? { ...GAP_WEIGHTS } : startWeights(businessType)); setShown(PAGE); };

  const nearbyListings = focus ? listingsNear(listings, focus.lat, focus.lng, radius) : [];
  const report: ReportRequest | null = focus
    ? { locations: [...(pinned ? [pinned] : []), focus].map((s) => ({ lat: s.lat, lng: s.lng, khorooId: s.khorooId })), radius, businessType }
    : null;
  const fitOfAnalysis = (x: LocationAnalysis | null) => (x?.khoroo ? fitById.get(x.khoroo.id) ?? null : null);
  // Энэ бизнест хамаарах үзүүлэлтүүд (загвар хангалтгүй, ангилал алга бол харуулахгүй)
  const prioKeys = PRIORITY_KEYS.filter((k) => (k !== "low_competition" || bt?.sameCategoryKinds.length) && (k !== "similar" || (model?.usable && businessType !== "other")));
  const prioSummary = prioKeys.map((k) => `${PRIORITY_LABEL[k].replace(/ байх$/, "")}: ${WEIGHT_LABEL[weights[k]].toLowerCase()}`).join(" · ");

  // Санал хүсэлтэд хамт очих: юу харж байсан (яг координат биш)
  const feedbackContext = (): FeedbackContext => ({
    business: businessType ?? undefined,
    khoroo: focus?.khorooId ?? undefined,
    mode: businessType ? mode : undefined,
    view: !businessType ? "landing" : focus ? "detail" : "list",
    screen: typeof window !== "undefined" && window.innerWidth < 768 ? "phone" : "desktop",
  });
  const header = <Header onHome={home} onSources={() => setSourcesOpen(true)} onFeedback={() => setFeedbackOpen(true)} onWish={() => setWishOpen(true)} />;
  const feedbackDialog = <FeedbackDialog open={feedbackOpen} onClose={() => setFeedbackOpen(false)} context={feedbackOpen ? feedbackContext() : {}} />;
  const wishDialog = <WishDialog open={wishOpen} onClose={() => setWishOpen(false)} khoroos={khoroos} />;

  if (!businessType) {
    return (
      <div className="flex min-h-dvh flex-col">
        {header}
        <Landing onPick={chooseBusiness} onWish={() => setWishOpen(true)} />
        <SourcesDialog open={sourcesOpen} onClose={() => setSourcesOpen(false)} />
        {feedbackDialog}
        {wishDialog}
      </div>
    );
  }

  // Desktop: дэлгэцэнд яг багтана (хуудас бүхэлдээ гүйлгэгдэхгүй, зөвхөн зүүн самбар гүйлгэгдэнэ)
  return (
    <div className="flex min-h-dvh flex-col lg:h-dvh lg:overflow-hidden">
      {header}
      <div className="flex flex-1 flex-col lg:grid lg:grid-cols-[440px_minmax(0,1fr)] min-h-0">
        {/* Газрын зураг: mobile-д дээр, desktop-д баруун талд */}
        <section id="map-section" className={`relative order-1 lg:order-2 lg:h-full transition-[height] ${mapBig ? "h-[70vh]" : "h-[30vh] min-h-[220px]"} lg:min-h-[300px]`} aria-label="Улаанбаатарын газрын зураг">
          <KhorooMap
            khoroos={khoroos}
            // Эхэлж сонгосон (хадгалсан) газар үргэлж «А», хоёр дахь нь «Б» — шошго солигдохгүй (аудит 12-14)
            locations={pinned ? {
              A: { lat: pinned.lat, lng: pinned.lng, analysis: pinnedA },
              B: focus ? { lat: focus.lat, lng: focus.lng, analysis: focusA } : null,
            } : {
              A: focus ? { lat: focus.lat, lng: focus.lng, analysis: focusA } : null,
              B: null,
            }}
            active={pinned && focus ? "B" : "A"}
            radius={radius}
            sameKinds={bt?.sameCategoryKinds ?? []}
            focusPoi={focusPoi}
            onPick={pickPoint}
            locating={geo === "locating"}
            onLocate={locate}
            listings={listings}
            focusListing={focusListing}
            fitTotals={fitById}
            topPlaces={topPlaces}
            onSelectKhoroo={selectKhoroo}
            detail={!!focus}
          />
          <button type="button" onClick={() => setMapBig((b) => !b)} aria-expanded={mapBig}
            className="absolute top-2.5 left-14 z-[1000] rounded-full bg-white/95 px-3 py-1.5 text-xs font-extrabold shadow ring-1 ring-slate-300 lg:hidden">
            {mapBig ? "▲ Зургийг жижигрүүлэх" : "▼ Зургийг томруулах"}
          </button>
        </section>

        <aside id="sidebar" className="order-2 lg:order-1 bg-slate-50 lg:min-h-0 lg:overflow-y-auto lg:border-r lg:border-slate-200">
          {/* Бизнес ба «Юу чухал вэ?» — үргэлж дээр, хураасан */}
          <div className="sticky top-0 z-10 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur">
            <div className="flex items-center gap-2">
              {/* Эхний нүүр рүү буцах — лого дарахыг хүн бүр мэддэггүй (баг 12-16) */}
              <button type="button" onClick={home} aria-label="Эхний нүүр рүү буцах" title="Эхний нүүр рүү буцах"
                className="-ml-1.5 inline-flex h-10 shrink-0 items-center gap-0.5 rounded-xl pl-1 pr-1.5 text-sm font-bold text-sky-700 hover:bg-sky-50 active:bg-sky-100">
                <Icon name="back" className="h-5 w-5" strokeWidth={2.2} /><span className="hidden sm:inline">Эхлэл</span>
              </button>
              {bt && <span className="hidden sm:grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-orange-50 text-orange-600 ring-1 ring-orange-100" aria-hidden><Icon name={bt.icon} className="h-5 w-5" /></span>}
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-bold text-slate-500">Нээх бизнес</div>
                <select aria-label="Бизнесийн төрөл" value={businessType} onChange={(e) => chooseBusiness(e.target.value)}
                  className="-ml-1 w-full truncate rounded-lg bg-transparent px-1 py-0.5 text-[15px] font-black hover:bg-slate-100 sm:text-base">
                  {BUSINESS_TYPES.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
                </select>
              </div>
              <button type="button" onClick={() => setPrioOpen((o) => !o)} aria-expanded={prioOpen}
                aria-label="Юу чухал вэ?"
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold ring-1 transition ${prioOpen ? "bg-slate-900 text-white ring-slate-900 dark:text-[#0f172a]" : "bg-white ring-slate-300 hover:bg-slate-50"}`}>
                {/* Утсан дээр зөвхөн тэмдэг — бизнесийн урт нэр («Жижиглэн худалдаа») багтана */}
                <Icon name="sliders" className="h-4 w-4" /><span className="hidden sm:inline">Юу чухал вэ?</span>
              </button>
            </div>
            {/* Үнийн түвшин — хямд бол олон нийтийн, өндөр бол худалдан авах чадвар өндөр хороолол (lib/priceLevel.ts) */}
            <div className="mt-2 flex items-center gap-2">
              <span id="price-level-label" className="shrink-0 text-[11px] font-bold text-slate-500">Худалдан авах чадвар</span>
              <div role="radiogroup" aria-labelledby="price-level-label" className="grid flex-1 grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
                {PRICE_LEVELS.map((l) => (
                  <button key={l.id} type="button" role="radio" aria-checked={priceLevel === l.id} title={l.help}
                    onClick={() => { if (l.id !== priceLevel) track("price", { business: businessType, price_level: l.id }); setPriceLevel(l.id); }}
                    className={`rounded-lg py-1.5 text-xs font-extrabold transition ${priceLevel === l.id ? "bg-slate-900 text-white shadow-sm dark:text-[#0f172a]" : "text-slate-600 hover:bg-white"}`}>
                    {l.label}
                  </button>
                ))}
              </div>
            </div>
            {prioOpen && <p className="mt-1 text-[11px] text-slate-500">{PRICE_LEVELS.find((x) => x.id === priceLevel)!.help}.</p>}
            {/* Бүтэн харуулна (таслагдаж байсан, 12-16); дарвал «Юу чухал вэ?» нээгдэнэ */}
            {!prioOpen && (
              <button type="button" onClick={() => setPrioOpen(true)}
                className="mt-1 block w-full text-left text-[11px] leading-snug text-slate-500 hover:text-slate-700">
                {prioSummary}
              </button>
            )}
            {prioOpen && (
              <div className="mt-3 animate-fade-in">
                <WeightControls weights={weights} onChange={(k, w) => setWeights((x) => ({ ...x, [k]: w }))}
                  keys={prioKeys} />
                <p className="mt-2 text-[11px] text-slate-500">Оноо, жагсаалт, газрын зургийн өнгө шууд өөрчлөгдөнө.</p>
                <button type="button" onClick={() => setPrioOpen(false)} className="mt-2 w-full rounded-xl bg-slate-900 py-2 text-sm font-bold text-white dark:text-[#0f172a]">Болсон</button>
              </div>
            )}
          </div>

          {focus ? (
            <PlaceDetail
              analysis={focusA}
              loading={!cur("focus")}
              error={cur("focus")?.error ?? null}
              via={focus.via}
              accuracy={focus.accuracy ?? null}
              fit={fitOfAnalysis(focusA)}
              facts={focusA?.khoroo ? factsById.get(focusA.khoroo.id) ?? null : null}
              businessType={businessType}
              radius={radius}
              onRadius={setRadius}
              listingType={listingType}
              nearbyListings={nearbyListings}
              onFocusListing={setFocusListing}
              onBack={() => { setFocus(null); scrollTop(); }}
              onChooseKhoroo={(id) => setFocus((s) => (s ? { ...s, khorooId: id } : s))}
              onFocusPoi={(id) => { setFocusPoi(id); if (window.matchMedia("(max-width: 1023px)").matches) document.getElementById("map-section")?.scrollIntoView({ behavior: "smooth" }); }}
              onPin={pin}
              pinned={pinned ? { name: pinnedA?.khoroo?.name ?? "Хадгалсан газар", analysis: pinnedA, fit: fitOfAnalysis(pinnedA) } : null}
              onUnpin={() => setPinned(null)}
              report={report}
              onMethod={() => setMethodOpen(true)}
              thresholds={thresholds}
              mode={mode}
              priceLevel={priceLevel}
            />
          ) : (
            <PlaceList
              places={ranked}
              businessType={businessType}
              khorooOptions={khoroos}
              onSelect={selectKhoroo}
              onLocate={locate}
              locating={geo === "locating"}
              geoMessage={geo !== "idle" && geo !== "ok" && geo !== "locating" ? GEO_MESSAGE[geo] : null}
              pinnedName={pinned ? pinnedA?.khoroo?.name ?? "Хадгалсан газар" : null}
              onUnpin={() => setPinned(null)}
              shown={shown}
              onShowMore={() => setShown((n) => n + PAGE)}
              onMethod={() => setMethodOpen(true)}
              thresholds={thresholds}
              mode={mode}
              onMode={modeAvailable(bt?.sameCategoryKinds) ? chooseMode : null}
            />
          )}
          <footer className="px-4 pb-6 pt-2 text-center text-[11px] text-slate-500">
            © 2026 Сонор · ҮСХ (CC BY 4.0) · WorldPop (CC BY 4.0) · © OpenStreetMap contributors · unegui.mn (холбоос) ·{" "}
            <button type="button" onClick={() => setSourcesOpen(true)} className="inline-block py-2 underline">Мэдээлэл хаанаас вэ?</button>
          </footer>
        </aside>
      </div>
      <SourcesDialog open={sourcesOpen} onClose={() => setSourcesOpen(false)} />
      {feedbackDialog}
      {wishDialog}
      <MethodDialog open={methodOpen} onClose={() => setMethodOpen(false)} model={model} zones={facts?.zones ?? null} business={bt?.label ?? null}
        weights={effWeights} keys={[...prioKeys, "spending", "value_market"]} />
    </div>
  );
}
