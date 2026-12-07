// Газарзүйн туслах функцууд. Гадны сан хэрэглэхгүй.
// Координат: GeoJSON → [lng, lat] (EPSG:4326 гэж pipeline тайлбарласан; эх файлд CRS зарлаагүй).

import type { Geometry } from "./types.ts";

const EARTH_RADIUS_M = 6_371_008.8; // IUGG дундаж радиус

/** Хоёр цэгийн шулуун (great-circle) зай, метрээр — haversine. Явган/машины зам БИШ. */
export function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = Math.PI / 180;
  const dLat = (lat2 - lat1) * toRad;
  const dLng = (lng2 - lng1) * toRad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(a)));
}

type Ring = [number, number][];

function inRing(lng: number, lat: number, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if ((yi > lat) !== (yj > lat) && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function inPolygon(lng: number, lat: number, rings: Ring[]): boolean {
  if (!rings.length || !inRing(lng, lat, rings[0])) return false;
  for (let h = 1; h < rings.length; h++) if (inRing(lng, lat, rings[h])) return false; // нүх
  return true;
}

/** Цэг Polygon/MultiPolygon дотор байгаа эсэх (ray casting, нүхийг тооцно). */
export function pointInGeometry(lng: number, lat: number, g: Geometry): boolean {
  if (g.type === "Polygon") return inPolygon(lng, lat, g.coordinates as Ring[]);
  return (g.coordinates as Ring[][]).some((poly) => inPolygon(lng, lat, poly));
}

export type BBox = [minLng: number, minLat: number, maxLng: number, maxLat: number];

export function bboxOf(g: Geometry): BBox {
  const b: BBox = [Infinity, Infinity, -Infinity, -Infinity];
  const polys = g.type === "Polygon" ? [g.coordinates as Ring[]] : (g.coordinates as Ring[][]);
  for (const poly of polys) for (const [x, y] of poly[0]) {
    if (x < b[0]) b[0] = x;
    if (y < b[1]) b[1] = y;
    if (x > b[2]) b[2] = x;
    if (y > b[3]) b[3] = y;
  }
  return b;
}

export const inBBox = (lng: number, lat: number, b: BBox) => lng >= b[0] && lng <= b[2] && lat >= b[1] && lat <= b[3];
