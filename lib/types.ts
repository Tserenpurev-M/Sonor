// Өгөгдлийн төрлүүд. Эх файлууд:
//   data/khoroo.json            — pipeline/build.py (хорооны хүн ам, өрх, дэлгэцийн хялбаршуулсан хил)
//   data/poi_points.json        — pipeline/out/poi_points.json-ийн байт хуулбар (7,407 OSM цэг)
//   data/khoroo_boundaries.json — pipeline/out/khoroo_boundaries.geojson-ийн байт хуулбар (албан бус хил)

export type PoiKind =
  | "cafe" | "restaurant" | "grocery" | "salon" | "university" | "school"
  | "mall" | "hospital" | "office" | "bus_stop" | "tourism";

/** Батлагдсан 11 ангилал (mvp_data_contract.md §3). Шинэ ангилал нэмэхгүй. */
export const POI_KINDS: readonly PoiKind[] = [
  "bus_stop", "cafe", "grocery", "hospital", "mall", "office", "restaurant", "salon", "school", "tourism", "university",
];

export type Geometry = { type: "Polygon" | "MultiPolygon"; coordinates: unknown };

/** data/khoroo.json-ийн мөр. Хуучин оноо тооцоололд зориулсан талбарууд (foot_traffic, rent,
 *  data_quality, poi) файлд үлдсэн ч апп ашиглахгүй — lib/khoroo.ts зөвхөн доорхыг уншина. */
export interface RawKhoroo {
  id: string;
  district: string;
  khoroo: string;
  khoroo_number: number;
  name: string;
  lat: number;
  lng: number;
  area_km2: number;
  population: number | null;
  households: number | null;
  geometry: Geometry;
  [legacy: string]: unknown;
}

export interface RawKhorooData {
  meta: { built: string; count: number; sources: Record<string, unknown> };
  khoroos: RawKhoroo[];
}

/** Апп-д ашиглах хорооны бичлэг. `id` нь локал түлхүүр, албан ёсны код БИШ. */
export interface Khoroo {
  id: string;
  district: string;
  khoroo: string;
  name: string;
  lat: number;
  lng: number;
  population: number | null;
  households: number | null;
  /** Албан бус хилийн талбай (км²) — буудлын нягтыг тооцоход. */
  area_km2: number | null;
  geometry: Geometry;
}

/** pipeline/out/poi_points.json-ийн мөр. */
export interface RawPoi {
  kind: PoiKind;
  lat: number;
  lng: number;
  name: string;
  osm: string;        // "n123", "w123", "r123"
  khoroo_id: string;  // хуучин ганц оноолт (legacy) — шинэ шинжилгээнд итгэхгүй
}

export interface BoundaryFeature {
  type: "Feature";
  properties: { id: string; district: string; khoroo: string; [k: string]: unknown };
  geometry: Geometry;
}

export interface BoundaryCollection {
  type: "FeatureCollection";
  features: BoundaryFeature[];
}
