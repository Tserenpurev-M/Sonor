"use client";

// Газрын зураг: төвийг сахисан хорооны хил (албан бус), сонгосон А/Б цэг, радиус, радиус доторх OSM цэгүүд.
// Оноо, эрэмбийн өнгө, «шилдэг 10» тэмдэг БАЙХГҮЙ.

import { useEffect, useMemo, useRef, useState } from "react";
import { Circle, CircleMarker, GeoJSON, MapContainer, Marker, Polyline, Popup, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";
import type { Feature, FeatureCollection } from "geojson";
import { divIcon, type CircleMarker as LCircleMarker, type GeoJSON as LGeoJSON, type Layer, type Marker as LMarker, type Path, type PathOptions } from "leaflet";
import type { LocationAnalysis, NearbyPoi } from "@/lib/analysis";
import type { Side } from "@/lib/compare";
import { spreadPins } from "@/lib/spreadPins";
import { POI_GROUP, POI_LABEL } from "@/lib/businessTypes";
import type { PoiKind } from "@/lib/types";
import { GROUP_COLOR, SAME_COLOR, SIDE_COLOR, dist } from "@/lib/format";
import { fitColor, fitTextColor, type Fit } from "@/lib/fit";
import { FitLegendBar } from "./fit-ui";
import { LISTING_TYPE_LABEL, listingHref, priceLabel, type ListingWithFacts } from "@/lib/listings";
import { Icon } from "./Icon";

export interface MapKhoroo { id: string; name: string; geometry: unknown }
export interface MapLocation { lat: number; lng: number; analysis: LocationAnalysis | null }

interface Props {
  khoroos: MapKhoroo[];
  locations: Record<Side, MapLocation | null>;
  active: Side;
  radius: number;
  sameKinds: string[];
  focusPoi: string | null;
  onPick: (lat: number, lng: number) => void;
  locating: boolean;
  onLocate: () => void;
  listings: ListingWithFacts[];
  focusListing: string | null;
  /** Хорооны оноо (хэрэглэгчийн жингээр) — газрын зургийг будна. */
  fitTotals: Map<string, Fit>;
  /** Жагсаалтын дугаартай газрууд (жагсаалт горимд). */
  topPlaces: { id: string; lat: number; lng: number; n: number }[];
  onSelectKhoroo: (id: string) => void;
  /** Нэг газрын дэлгэрэнгүй харж байгаа эсэх — ойр орчмын цэгүүдийг зөвхөн энэ үед харуулна. */
  detail: boolean;
}

const UB_CENTER: [number, number] = [47.918, 106.917];
const UB_ZOOM = 12;
const ZOOM_FOR: Record<number, number> = { 500: 15, 1000: 14, 2000: 13 };

function ClickToPick({ onPick }: { onPick: Props["onPick"] }) {
  useMapEvents({ click: (e) => onPick(e.latlng.lat, e.latlng.lng) });
  return null;
}

function FlyTo({ lat, lng, zoom }: { lat: number | null; lng: number | null; zoom: number }) {
  const map = useMap();
  useEffect(() => {
    if (lat != null && lng != null) map.flyTo([lat, lng], Math.max(map.getZoom(), zoom), { duration: 0.6 });
  }, [lat, lng, zoom, map]);
  return null;
}

/** Контейнерын өндөр өөрчлөгдөхөд (утсан дээр зураг томруулах/жижигрүүлэх) Leaflet-ийг дахин хэмжүүлнэ. */
function ResizeWatch() {
  const map = useMap();
  useEffect(() => {
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(map.getContainer());
    return () => ro.disconnect();
  }, [map]);
  return null;
}

function MapButtons({ locating, onLocate }: { locating: boolean; onLocate: () => void }) {
  const map = useMap();
  const btn = "rounded-lg bg-white px-3 py-1.5 text-xs font-bold shadow ring-1 ring-slate-200 transition hover:bg-slate-50 active:scale-95 disabled:opacity-60";
  return (
    <div className="absolute right-3 top-3 z-[1000] flex flex-col items-end gap-1.5">
      <button type="button" className={btn} onClick={(e) => { e.stopPropagation(); map.flyTo(UB_CENTER, UB_ZOOM, { duration: 0.6 }); }}>
        <Icon name="expand" className="h-3.5 w-3.5" /> Бүх хот
      </button>
      <button type="button" className={btn} disabled={locating} onClick={(e) => { e.stopPropagation(); onLocate(); }}>
        <Icon name="locate" className={`h-3.5 w-3.5 ${locating ? "animate-pulse" : ""}`} /> {locating ? "Хайж байна…" : "Миний байршил"}
      </button>
    </div>
  );
}

const sideIcon = (side: Side, active: boolean) =>
  divIcon({
    className: "",
    html: `<div class="side-pin${active ? " is-active" : ""}" style="background:${SIDE_COLOR[side]}">${side === "A" ? "А" : "Б"}</div>`,
    iconSize: [28, 28], iconAnchor: [14, 14],
  });

export default function KhorooMap({ khoroos, locations, active, radius, sameKinds, focusPoi, onPick, locating, onLocate, listings, focusListing, fitTotals, topPlaces, onSelectKhoroo, detail }: Props) {
  const layerRef = useRef<LGeoJSON | null>(null);
  // Tooltip нэг удаа холбогддог тул хамгийн сүүлийн оноог ref-ээс уншина
  const fitRef = useRef(fitTotals);
  useEffect(() => { fitRef.current = fitTotals; }, [fitTotals]);
  const cur = locations[active];
  const a = locations.A?.analysis, b = locations.B?.analysis;

  const fc = useMemo<FeatureCollection>(() => ({
    type: "FeatureCollection",
    features: khoroos.map((k) => ({ type: "Feature", properties: { id: k.id, name: k.name }, geometry: k.geometry as Feature["geometry"] })),
  }), [khoroos]);

  // Хорооны өнгө: сонгосон хороо (А цэнхэр, Б улбар шар), идэвхтэй цэгийн давхцалын нэр дэвшигч — тасархай шар
  const styleFor = useMemo(() => {
    const candidates = new Set(cur?.analysis?.khoroo_resolution.status === "ambiguous_boundary"
      ? cur.analysis.khoroo_resolution.candidates.map((c) => c.id) : []);
    return (id: string): PathOptions => {
      if (a?.khoroo?.id === id || b?.khoroo?.id === id) {
        const side: Side = a?.khoroo?.id === id ? "A" : "B";
        return { color: SIDE_COLOR[side], weight: 2.5, fillColor: SIDE_COLOR[side], fillOpacity: 0.12 };
      }
      if (candidates.has(id)) return { color: "#d97706", weight: 2.5, dashArray: "6 4", fillColor: "#f59e0b", fillOpacity: 0.15 };
      const f = fitTotals.get(id);
      if (f && f.total != null) return { color: "#ffffff", weight: 0.8, fillColor: fitColor(f.total), fillOpacity: detail ? 0.18 : 0.55 };
      return { color: "#64748b", weight: 0.7, fillColor: "#94a3b8", fillOpacity: 0.04 };
    };
  }, [a, b, cur, fitTotals, detail]);

  useEffect(() => {
    layerRef.current?.eachLayer((l) => {
      const id = (l as Layer & { feature: Feature }).feature.properties?.id as string;
      (l as unknown as Path).setStyle(styleFor(id));
    });
  }, [styleFor]);

  const records = detail ? cur?.analysis?.poi.records ?? [] : [];
  const same = new Set(sameKinds);

  return (
    <div className="relative h-full w-full">
      <MapContainer center={UB_CENTER} zoom={UB_ZOOM} minZoom={9} className="h-full w-full" scrollWheelZoom preferCanvas>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors (ODbL)'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <GeoJSON
          ref={layerRef}
          data={fc}
          style={(f) => styleFor(f?.properties?.id)}
          onEachFeature={(f, layer) => {
            layer.bindTooltip(
              () => {
                const t = fitRef.current.get(f.properties.id)?.total;
                return `<b>${escapeHtml(f.properties.name)}</b>${t != null ? `<div>Таны шалгуураар: <b>${t}/100</b></div>` : ""}<div style="color:#64748b">Албан бус хил · дарж байршил сонгоно</div>`;
              },
              { sticky: true, className: "khoroo-tip", direction: "top", offset: [0, -8] },
            );
          }}
        />
        {cur && <Circle center={[cur.lat, cur.lng]} radius={radius} pathOptions={{ color: SIDE_COLOR[active], weight: 1.5, fillOpacity: 0.05, dashArray: "4 4" }} interactive={false} />}
        {/* Ижил төрлийнхийг сүүлд зурж дээр нь гаргана */}
        {records.filter((p) => !same.has(p.category)).map((p) => <PoiDot key={p.record_id} p={p} same={false} focused={p.record_id === focusPoi} />)}
        {records.filter((p) => same.has(p.category)).map((p) => <PoiDot key={p.record_id} p={p} same focused={p.record_id === focusPoi} />)}
        {!detail && <TopPins places={topPlaces} fitTotals={fitTotals} onSelect={onSelectKhoroo} />}
        {listings.map((l) => <RentPin key={l.id} l={l} focused={l.id === focusListing} onPick={onPick} />)}
        {(["A", "B"] as const).map((s) => {
          const l = locations[s];
          return l ? <Marker key={s} position={[l.lat, l.lng]} icon={sideIcon(s, s === active)} interactive={false} zIndexOffset={1000} /> : null;
        })}
        <ResizeWatch />
        <ClickToPick onPick={onPick} />
        <FlyTo lat={cur?.lat ?? null} lng={cur?.lng ?? null} zoom={ZOOM_FOR[radius] ?? 14} />
        <MapButtons locating={locating} onLocate={onLocate} />
      </MapContainer>
      <Legend detail={detail} sameKinds={sameKinds as PoiKind[]} sameCount={records.filter((p) => same.has(p.category)).length} />
    </div>
  );
}

function PoiDot({ p, same, focused }: { p: NearbyPoi; same: boolean; focused: boolean }) {
  const ref = useRef<LCircleMarker | null>(null);
  useEffect(() => { if (focused) ref.current?.openPopup(); }, [focused]);
  const amb = p.location_assignment.status === "ambiguous_boundary";
  return (
    <CircleMarker
      ref={ref}
      center={[p.lat, p.lng]}
      radius={focused ? 9 : same ? 7 : 4}
      bubblingMouseEvents={false}
      pathOptions={{ color: same || focused ? "#0f172a" : "#ffffff", weight: same ? 2 : focused ? 1.5 : 1, fillColor: same ? SAME_COLOR : GROUP_COLOR[POI_GROUP[p.category]], fillOpacity: same ? 1 : 0.9 }}
    >
      {same && !focused && <Tooltip direction="top" offset={[0, -6]}>{p.name ?? "Нэргүй"} · {POI_LABEL[p.category]}</Tooltip>}
      <Popup>
        <div className="text-[13px] leading-snug">
          {same && <div className="mb-0.5 text-[11px] font-extrabold" style={{ color: "#c2410c" }}>Таны бизнестэй ижил төрөл</div>}
          <div className="font-extrabold">{p.name ?? <span className="italic text-slate-500">Нэргүй (OSM-д нэр бүртгэгдээгүй)</span>}</div>
          <div>{POI_LABEL[p.category]} · {dist(p.distance_m)} (шулуун зай)</div>
          <div className="mt-1 text-[11px] text-slate-500">
            {p.record_id}
            <br />
            {amb
              ? <span className="font-bold text-amber-700">Хорооны оноолт: хоёрдмол ({p.location_assignment.candidate_khoroo_ids.join(", ")}) — аль нэг хороонд оноогоогүй</span>
              : <>Хороо (албан бус хилээр): {p.location_assignment.analysis_khoroo_id}</>}
          </div>
        </div>
      </Popup>
      {focused && <Tooltip permanent direction="top" offset={[0, -8]}>{p.name ?? "Нэргүй"}</Tooltip>}
    </CircleMarker>
  );
}

/** Дугаартай тэмдгүүд: ойрхон хороодынх давхцахгүйгээр сэнс шиг дэлгэгдэж, бодит цэг рүүгээ зураасаар холбогдоно.
 *  Томруулах бүрт дахин тооцно — ойртуулахад тэмдэг жинхэнэ байрандаа буцна. */
function TopPins({ places, fitTotals, onSelect }: { places: Props["topPlaces"]; fitTotals: Props["fitTotals"]; onSelect: (id: string) => void }) {
  const map = useMap();
  const [zoom, setZoom] = useState(() => map.getZoom());
  useMapEvents({ zoomend: () => setZoom(map.getZoom()) });
  const shown = useMemo(() => {
    const px = places.map((t) => map.project([t.lat, t.lng], zoom));
    const out = spreadPins(px.map((q) => ({ x: q.x, y: q.y })), PIN_GAP);
    return places.map((t, i) => {
      const moved = out[i].x !== px[i].x || out[i].y !== px[i].y;
      const ll = moved ? map.unproject([out[i].x, out[i].y], zoom) : null;
      return { ...t, pos: ll ? ([ll.lat, ll.lng] as [number, number]) : ([t.lat, t.lng] as [number, number]), moved };
    });
  }, [places, zoom, map]);
  return (
    <>
      {shown.filter((t) => t.moved).map((t) => (
        <Polyline key={`l-${t.id}`} positions={[[t.lat, t.lng], t.pos]} pathOptions={{ color: "#0f172a", weight: 1.2, opacity: 0.6 }} interactive={false} />
      ))}
      {shown.filter((t) => t.moved).map((t) => (
        <CircleMarker key={`d-${t.id}`} center={[t.lat, t.lng]} radius={2.5} pathOptions={{ color: "#0f172a", weight: 1, fillColor: "#ffffff", fillOpacity: 1 }} interactive={false} />
      ))}
      {shown.map((t) => (
        <Marker key={t.id} position={t.pos} icon={numIcon(t.n, fitTotals.get(t.id)?.total ?? null)} zIndexOffset={800 - t.n}
          title={`${t.n}-р газар`} eventHandlers={{ click: () => onSelect(t.id) }} />
      ))}
    </>
  );
}

const PIN_GAP = 30; // тэмдгийн диаметр (26 px) + хүрээ

const numIcon = (n: number, total: number | null) =>
  divIcon({
    className: "",
    html: `<div class="num-pin" style="background:${fitColor(total)};color:${fitTextColor(total)}">${n}</div>`,
    iconSize: [26, 26], iconAnchor: [13, 13],
  });

const rentIcon = (approx: boolean, focused: boolean) =>
  divIcon({
    className: "",
    html: `<div class="rent-pin${approx ? " is-approx" : ""}${focused ? " is-focused" : ""}">₮</div>`,
    iconSize: [26, 26], iconAnchor: [13, 13], popupAnchor: [0, -12],
  });

function RentPin({ l, focused, onPick }: { l: ListingWithFacts; focused: boolean; onPick: Props["onPick"] }) {
  const ref = useRef<LMarker | null>(null);
  useEffect(() => { if (focused) ref.current?.openPopup(); }, [focused]);
  return (
    <Marker ref={ref} position={[l.lat, l.lng]} icon={rentIcon(l.location_precision === "area", focused)} zIndexOffset={500}>
      <Popup>
        <div className="text-[13px] leading-snug">
          <div className="text-[11px] font-bold text-amber-800">{LISTING_TYPE_LABEL[l.type]} · unegui.mn</div>
          <div className="font-extrabold">{l.title}</div>
          <div><b>{priceLabel(l.price_mnt)}</b>{l.area_m2 != null && <> · {l.area_m2} м²</>}</div>
          <div className="mt-1 text-[11px] text-slate-500">
            {l.location_precision === "area" ? "Ойролцоо байршил: " : ""}{l.location_note}
            <br /><span className="text-emerald-700">✓ Баг шалгасан: {l.seen_at}</span>
          </div>
          <div className="mt-2 flex gap-1.5">
            <a href={listingHref(l, l.facts.khoroo)} target="_blank" rel="noopener noreferrer"
              className="rounded-md bg-amber-600 px-2 py-1 text-[12px] font-extrabold !text-white">
              {l.link_kind === "ad" ? "unegui.mn дээр харах ↗" : "Орчмын зар unegui.mn ↗"}
            </a>
            <button type="button" onClick={() => onPick(l.lat, l.lng)} className="rounded-md bg-slate-100 px-2 py-1 text-[12px] font-bold">
              Энд шинжлэх
            </button>
          </div>
        </div>
      </Popup>
    </Marker>
  );
}

function Legend({ detail, sameKinds, sameCount }: { detail: boolean; sameKinds: PoiKind[]; sameCount: number }) {
  const dot = (c: string, t: string) => (
    <span className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: c }} />{t}</span>
  );
  return (
    <div className="absolute bottom-6 left-2 md:left-3 z-[1000] max-w-[calc(100%-1rem)] rounded-xl bg-white/95 px-3 py-2 text-[11px] font-semibold shadow ring-1 ring-slate-200">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-extrabold text-slate-700">Таны шалгуураар:</span>
        <FitLegendBar />
      </div>
      {detail && sameKinds.length > 0 && (
        <div className="mt-1 flex items-center gap-1.5 font-extrabold">
          <span className="inline-block h-3 w-3 rounded-full ring-2 ring-[#0f172a]" style={{ background: SAME_COLOR }} />
          <span>{sameKinds.map((k) => POI_LABEL[k]).join(", ")} — таныхтай ижил төрөл, тойрог дотор: {sameCount}</span>
        </div>
      )}
      {detail && (
        <div className="mt-1 hidden md:flex flex-wrap gap-x-3 gap-y-1">
          {dot(GROUP_COLOR.commerce, "Худалдаа, үйлчилгээ")}
          {dot(GROUP_COLOR.institution, "Сургууль, эмнэлэг, буудал")}
          {dot(GROUP_COLOR.mixed, "Оффис, зочид буудал")}
        </div>
      )}
      <div className="mt-0.5 hidden md:block text-[10px] font-normal text-slate-500">Хорооны хил албан бус · OpenStreetMap</div>
    </div>
  );
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
