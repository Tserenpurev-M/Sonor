// data/khoroo.json-ийн бүтэц (pipeline/build.py гаргадаг)

export type PoiKind =
  | "cafe" | "restaurant" | "grocery" | "salon" | "university" | "school"
  | "mall" | "hospital" | "office" | "bus_stop" | "tourism";

export interface Khoroo {
  id: string;
  district: string;
  khoroo: string;
  khoroo_number: number;
  name: string;
  lat: number;
  lng: number;
  area_km2: number;
  poi: Partial<Record<PoiKind, number>>;
  population: number | null;
  households: number | null;
  pop_density: number | null;
  rent: { median_m2: number | null; count: number; level: "khoroo" | "district" | null };
  foot_traffic: { value: number; kind: "proxy" | "field"; proxy: number };
  data_quality: {
    fields: Record<"poi" | "population" | "rent" | "foot_traffic", number>;
    score: number;
    of: number;
    missing: string[];
    approx: string[];
  };
  geometry: { type: "Polygon" | "MultiPolygon"; coordinates: unknown };
}

export interface KhorooData {
  meta: {
    built: string;
    count: number;
    sources: Record<string, string | string[] | null>;
  };
  khoroos: Khoroo[];
}
