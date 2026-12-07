// Сервер талын өгөгдлийн контекст — модуль ачаалахад нэг удаа үүсгэнэ (~30 мс).
// 7,407 POI цэг клиент рүү бүхэлдээ илгээгдэхгүй: /api/location зөвхөн радиус доторхыг буцаана.
import khorooRaw from "@/data/khoroo.json";
import boundariesRaw from "@/data/khoroo_boundaries.json";
import poiRaw from "@/data/poi_points.json";
import { createContext, type AnalysisContext } from "@/lib/analysis";
import type { BoundaryCollection, RawKhorooData, RawPoi } from "@/lib/types";

let ctx: AnalysisContext | null = null;

export function getContext(): AnalysisContext {
  ctx ??= createContext(
    khorooRaw as unknown as RawKhorooData,
    boundariesRaw as unknown as BoundaryCollection,
    poiRaw as unknown as RawPoi[],
  );
  return ctx;
}
