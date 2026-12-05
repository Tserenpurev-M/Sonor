"use client";

import { useEffect, useMemo, useRef } from "react";
import { GeoJSON, MapContainer, Marker, TileLayer, useMap } from "react-leaflet";
import type { Feature, FeatureCollection } from "geojson";
import { divIcon, type GeoJSON as LGeoJSON, type Layer, type Path, type PathOptions } from "leaflet";
import type { ScoredKhoroo } from "@/lib/scoring";
import { TIER_COLOR } from "@/lib/format";
import { VERDICT } from "@/lib/explain";

interface Props {
  scored: ScoredKhoroo[];
  selected: string | null;
  hovered: string | null;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
}

const UB_CENTER: [number, number] = [47.918, 106.917];
const UB_ZOOM = 12;
const LOW_COVERAGE = 0.6; // жингийн 60%-иас бага нь мэдээлэлтэй бол саарал

function styleFor(s: ScoredKhoroo | undefined, selected: boolean, hovered: boolean): PathOptions {
  if (!s) return { color: "#94a3b8", weight: 1, fillOpacity: 0.1 };
  const lowData = s.coverage < LOW_COVERAGE;
  return {
    color: selected ? "#0f172a" : hovered ? "#0f172a" : lowData ? "#64748b" : "#ffffff",
    weight: selected ? 3 : hovered ? 2.5 : 1,
    dashArray: lowData && !selected && !hovered ? "4 4" : undefined,
    fillColor: lowData ? "#94a3b8" : TIER_COLOR[s.tier],
    fillOpacity: selected ? 0.8 : hovered ? 0.75 : lowData ? 0.25 : 0.5,
  };
}

function FlyTo({ target }: { target: ScoredKhoroo | null }) {
  const map = useMap();
  useEffect(() => {
    if (target) map.flyTo([target.khoroo.lat, target.khoroo.lng], Math.max(map.getZoom(), 13), { duration: 0.8 });
  }, [target, map]);
  return null;
}

function ResetView() {
  const map = useMap();
  return (
    <button
      onClick={() => map.flyTo(UB_CENTER, UB_ZOOM, { duration: 0.8 })}
      className="absolute right-3 top-3 z-[1000] rounded-lg bg-white px-3 py-1.5 text-xs font-bold shadow ring-1 ring-slate-200 transition hover:bg-slate-50 active:scale-95"
    >
      ⤢ Бүх хот
    </button>
  );
}

const pinIcon = (rank: number, active: boolean) =>
  divIcon({ className: "", html: `<div class="rank-pin${active ? " is-active" : ""}">${rank}</div>`, iconSize: [24, 24], iconAnchor: [12, 12] });

export default function KhorooMap({ scored, selected, hovered, onSelect, onHover }: Props) {
  const layerRef = useRef<LGeoJSON | null>(null);
  const byId = useMemo(() => new Map(scored.map((s) => [s.khoroo.id, s])), [scored]);
  const top10 = scored.slice(0, 10);

  const fc = useMemo<FeatureCollection>(() => ({
    type: "FeatureCollection",
    features: scored.map((s) => ({
      type: "Feature",
      properties: { id: s.khoroo.id },
      geometry: s.khoroo.geometry as Feature["geometry"],
    })),
  }), [scored]);

  // Оноо/сонголт/hover өөрчлөгдөхөд давхаргыг дахин үүсгэхгүйгээр өнгийг шинэчилнэ
  useEffect(() => {
    layerRef.current?.eachLayer((l) => {
      const id = (l as Layer & { feature: Feature }).feature.properties?.id as string;
      const s = byId.get(id);
      const path = l as unknown as Path;
      path.setStyle(styleFor(s, id === selected, id === hovered));
      if (id === selected || id === hovered) path.bringToFront();
      l.setTooltipContent(tooltip(s, scored.length));
    });
  }, [byId, selected, hovered, scored.length]);

  return (
    <div className="relative h-full w-full">
      <MapContainer center={UB_CENTER} zoom={UB_ZOOM} minZoom={9} className="h-full w-full" scrollWheelZoom>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> хувь нэмэрлэгчид'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <GeoJSON
          ref={layerRef}
          data={fc}
          style={(f) => styleFor(byId.get(f?.properties?.id), f?.properties?.id === selected, false)}
          onEachFeature={(f, layer) => {
            const id = f.properties.id as string;
            layer.bindTooltip(tooltip(byId.get(id), scored.length), { sticky: true, className: "khoroo-tip", direction: "top", offset: [0, -8] });
            layer.on({ click: () => onSelect(id), mouseover: () => onHover(id), mouseout: () => onHover(null) });
          }}
        />
        {top10.map((s) => (
          <Marker
            key={s.khoroo.id}
            position={[s.khoroo.lat, s.khoroo.lng]}
            icon={pinIcon(s.rank, s.khoroo.id === hovered || s.khoroo.id === selected)}
            title={`${s.rank}. ${s.khoroo.name}`}
            eventHandlers={{ click: () => onSelect(s.khoroo.id), mouseover: () => onHover(s.khoroo.id), mouseout: () => onHover(null) }}
          />
        ))}
        <FlyTo target={selected ? byId.get(selected) ?? null : null} />
        <ResetView />
      </MapContainer>
      <Legend />
    </div>
  );
}

function tooltip(s: ScoredKhoroo | undefined, total: number) {
  if (!s) return "";
  const v = VERDICT[s.tier];
  const warn = s.coverage < LOW_COVERAGE ? `<div style="color:#b45309">Мэдээлэл хангалтгүй</div>` : "";
  return `<div style="font-weight:800">${s.khoroo.name}</div>
    <div><b style="color:${TIER_COLOR[s.tier]}">${Math.round(s.score)} оноо · ${v.word}</b></div>
    <div style="color:#64748b">Хотын ${total} хорооноос ${s.rank}-р байр</div>${warn}
    <div style="color:#94a3b8;margin-top:2px">Дарж дэлгэрэнгүйг үзнэ</div>`;
}

function Legend() {
  const item = (c: string, t: string, dashed = false) => (
    <span className="flex items-center gap-1.5">
      <span className="inline-block h-3 w-3 rounded-sm" style={{ background: c, outline: dashed ? "1px dashed #475569" : undefined }} />
      {t}
    </span>
  );
  return (
    <div className="absolute bottom-3 left-3 z-[1000] max-w-[calc(100%-1.5rem)] rounded-xl bg-white/95 px-3 py-2 text-xs shadow ring-1 ring-slate-200">
      <div className="mb-1 font-extrabold text-slate-700">Таны бизнест хэр тохирох вэ?</div>
      <div className="flex flex-wrap gap-x-3 gap-y-1 font-semibold">
        {item(TIER_COLOR.high, VERDICT.high.word)}
        {item(TIER_COLOR.mid, VERDICT.mid.word)}
        {item(TIER_COLOR.low, VERDICT.low.word)}
        {item("#cbd5e1", "Мэдээлэл хангалтгүй", true)}
        <span className="flex items-center gap-1.5"><span className="rank-pin" style={{ width: 16, height: 16, fontSize: 9, borderWidth: 1 }}>1</span>Шилдэг 10</span>
      </div>
    </div>
  );
}
