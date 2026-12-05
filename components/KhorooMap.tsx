"use client";

import { useEffect, useMemo, useRef } from "react";
import { GeoJSON, MapContainer, TileLayer, useMap } from "react-leaflet";
import type { Feature, FeatureCollection } from "geojson";
import type { GeoJSON as LGeoJSON, Layer, PathOptions } from "leaflet";
import type { ScoredKhoroo } from "@/lib/scoring";
import { TIER_COLOR } from "@/lib/format";

interface Props {
  scored: ScoredKhoroo[];
  selected: string | null;
  onSelect: (id: string) => void;
}

const UB_CENTER: [number, number] = [47.918, 106.917];
const LOW_COVERAGE = 0.6; // жингийн 60%-иас бага нь өгөгдөлтэй бол "өгөгдөл дутуу" гэж саарал

function styleFor(s: ScoredKhoroo | undefined, selected: boolean): PathOptions {
  if (!s) return { color: "#94a3b8", weight: 1, fillOpacity: 0.1 };
  const lowData = s.coverage < LOW_COVERAGE;
  return {
    color: selected ? "#0f172a" : lowData ? "#64748b" : "#ffffff",
    weight: selected ? 3 : 1,
    dashArray: lowData ? "4 4" : undefined,
    fillColor: lowData ? "#94a3b8" : TIER_COLOR[s.tier],
    fillOpacity: selected ? 0.75 : lowData ? 0.25 : 0.55,
  };
}

function FlyTo({ target }: { target: ScoredKhoroo | null }) {
  const map = useMap();
  useEffect(() => {
    if (target) map.flyTo([target.khoroo.lat, target.khoroo.lng], Math.max(map.getZoom(), 13), { duration: 0.6 });
  }, [target, map]);
  return null;
}

export default function KhorooMap({ scored, selected, onSelect }: Props) {
  const layerRef = useRef<LGeoJSON | null>(null);
  const byId = useMemo(() => new Map(scored.map((s) => [s.khoroo.id, s])), [scored]);

  const fc = useMemo<FeatureCollection>(() => ({
    type: "FeatureCollection",
    features: scored.map((s) => ({
      type: "Feature",
      properties: { id: s.khoroo.id },
      geometry: s.khoroo.geometry as Feature["geometry"],
    })),
  }), [scored]);

  // Оноо/сонголт өөрчлөгдөхөд давхаргыг дахин үүсгэхгүйгээр өнгийг шинэчилнэ
  useEffect(() => {
    layerRef.current?.eachLayer((l) => {
      const id = (l as Layer & { feature: Feature }).feature.properties?.id as string;
      const s = byId.get(id);
      (l as unknown as { setStyle: (o: PathOptions) => void }).setStyle(styleFor(s, id === selected));
      l.setTooltipContent(tooltip(s));
    });
  }, [byId, selected]);

  return (
    <div className="relative h-full w-full">
      <MapContainer center={UB_CENTER} zoom={12} minZoom={9} className="h-full w-full" scrollWheelZoom>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> хувь нэмэрлэгчид'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <GeoJSON
          ref={layerRef}
          data={fc}
          style={(f) => styleFor(byId.get(f?.properties?.id), f?.properties?.id === selected)}
          onEachFeature={(f, layer) => {
            const id = f.properties.id as string;
            layer.bindTooltip(tooltip(byId.get(id)), { sticky: true });
            layer.on("click", () => onSelect(id));
          }}
        />
        <FlyTo target={selected ? byId.get(selected) ?? null : null} />
      </MapContainer>
      <Legend />
    </div>
  );
}

function tooltip(s: ScoredKhoroo | undefined) {
  if (!s) return "";
  const warn = s.coverage < LOW_COVERAGE ? "<br><i>өгөгдөл дутуу</i>" : "";
  return `<b>${s.khoroo.name}</b><br>Оноо ${s.score} · #${s.rank}${warn}`;
}

function Legend() {
  const item = (c: string, t: string, dashed = false) => (
    <span className="flex items-center gap-1.5">
      <span className="inline-block h-3 w-3 rounded-sm" style={{ background: c, outline: dashed ? "1px dashed #475569" : undefined }} />
      {t}
    </span>
  );
  return (
    <div className="absolute bottom-3 left-3 z-[1000] flex flex-wrap gap-3 rounded-lg bg-white/95 px-3 py-2 text-xs font-semibold shadow ring-1 ring-slate-200">
      {item(TIER_COLOR.high, "Дээд 1/3")}
      {item(TIER_COLOR.mid, "Дунд")}
      {item(TIER_COLOR.low, "Доод 1/3")}
      {item("#cbd5e1", "Өгөгдөл дутуу", true)}
    </div>
  );
}
