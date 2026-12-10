// WORLDPOP 2025 (100 м) — сонгосон цэгийн радиус доторх хүн амын ТООЦОО.
// Хиймэл дагуул, барилгын байршлаас загвараар хуваарилсан (Загварчилсан). Тооллого биш.
// data/worldpop_ub.json ← pipeline/worldpop.py. Хүн амтай нүднүүд мөр бүрээр шахагдсан:
//   row_ptr[r]..row_ptr[r+1] — r мөрийн нүднүүд; cols = баганын индекс; pop10 = хүн × 10.

import { haversineMeters } from "./geo.ts";

export interface WorldPopRaw {
  meta: {
    source: string; url: string; doi: string; license: string; citation: string; year: number;
    validation: {
      note: string;
      ub_total_worldpop: number; ub_total_nso: number;
      districts: { district: string; nso: number; worldpop: number; ratio: number }[];
      [k: string]: unknown;
    };
  };
  x0: number; y0: number; px: number; width: number; height: number;
  row_ptr: number[];
  cols_b64: string;
  pop10_b64: string;
}

export interface WorldPopGrid {
  x0: number; y0: number; px: number; width: number; height: number;
  rowPtr: number[];
  cols: Uint16Array;
  pop10: Uint16Array;
}

function u16(b64: string): Uint16Array {
  const buf = Buffer.from(b64, "base64");
  // Buffer нь pool-оос сондгой offset-оор ирж болно → хуулж зэрэгцүүлнэ (little-endian)
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  return new Uint16Array(ab);
}

export function decodeWorldPop(raw: WorldPopRaw): WorldPopGrid {
  return {
    x0: raw.x0, y0: raw.y0, px: raw.px, width: raw.width, height: raw.height,
    rowPtr: raw.row_ptr, cols: u16(raw.cols_b64), pop10: u16(raw.pop10_b64),
  };
}

/** Нүдний төв нь тойрог дотор орсон нүднүүдийн нийлбэр (бүхэл хүн). Цэг сүлжээнээс гадна бол null. */
export function radiusPopulation(g: WorldPopGrid, lat: number, lng: number, radius: number): number | null {
  const col = (lng - g.x0) / g.px;
  const row = (g.y0 - lat) / g.px;
  if (col < 0 || row < 0 || col >= g.width || row >= g.height) return null;
  const dRow = Math.ceil(radius / (111_195 * g.px)) + 1;
  const dCol = Math.ceil(radius / (111_195 * Math.cos((lat * Math.PI) / 180) * g.px)) + 1;
  const r0 = Math.max(0, Math.floor(row) - dRow), r1 = Math.min(g.height - 1, Math.floor(row) + dRow);
  const c0 = Math.floor(col) - dCol, c1 = Math.floor(col) + dCol;
  let sum = 0;
  for (let r = r0; r <= r1; r++) {
    const cy = g.y0 - (r + 0.5) * g.px;
    for (let i = g.rowPtr[r]; i < g.rowPtr[r + 1]; i++) {
      const c = g.cols[i];
      if (c < c0) continue;
      if (c > c1) break;
      if (haversineMeters(lat, lng, cy, g.x0 + (c + 0.5) * g.px) <= radius) sum += g.pop10[i];
    }
  }
  return Math.round(sum / 10);
}
