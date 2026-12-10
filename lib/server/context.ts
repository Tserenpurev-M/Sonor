// Сервер талын өгөгдлийн контекст — модуль ачаалахад нэг удаа үүсгэнэ (~30 мс).
// 7,407 POI цэг клиент рүү бүхэлдээ илгээгдэхгүй: /api/location зөвхөн радиус доторхыг буцаана.
import khorooRaw from "@/data/khoroo.json";
import boundariesRaw from "@/data/khoroo_boundaries.json";
import poiRaw from "@/data/poi_points.json";
import listingsRaw from "@/data/rent_listings.json";
import modelRaw from "@/data/khoroo_model.json";
import worldpopRaw from "@/data/worldpop_ub.json";
import ageRaw from "@/data/khoroo_age.json";
import { decodeWorldPop, type WorldPopRaw } from "@/lib/worldpop";
import type { AgeRaw } from "@/lib/age";
import type { KhorooModel } from "@/lib/khorooFacts";
import { createContext, type AnalysisContext } from "@/lib/analysis";
import type { BoundaryCollection, RawKhorooData, RawPoi } from "@/lib/types";
import type { RentListing } from "@/lib/listings";

let ctx: AnalysisContext | null = null;

export function getContext(): AnalysisContext {
  ctx ??= createContext(
    khorooRaw as unknown as RawKhorooData,
    boundariesRaw as unknown as BoundaryCollection,
    poiRaw as unknown as RawPoi[],
    { worldpop: decodeWorldPop(worldpopRaw as unknown as WorldPopRaw), age: ageRaw as unknown as AgeRaw },
  );
  return ctx;
}

/** unegui.mn түрээсийн зарууд (data/rent_listings.json ← pipeline/listings.py). */
export function getListings(): RentListing[] {
  return listingsRaw as unknown as RentListing[];
}

/** Хорооны статистик загвар (data/khoroo_model.json ← pipeline/model.py). */
export function getModel(): KhorooModel {
  return modelRaw as unknown as KhorooModel;
}
