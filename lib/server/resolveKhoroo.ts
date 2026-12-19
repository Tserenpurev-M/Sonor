// Хүслийн жагсаалт: GPS цэг → хорооны код. Цэгийг хадгалахгүй, зөвхөн код буцаана.
import { assignPoint, validCoord } from "@/lib/analysis";
import { haversineMeters } from "@/lib/geo";
import { getContext } from "./context";

/** Ганц хороонд орвол тэр; хилийн давхцалд эхний нэр дэвшигч; хилээс гадуур бол 3 км доторх хамгийн ойр хорооны төв. */
export function resolveKhoroo(lat: number, lng: number): string | null {
  if (!validCoord(lat, lng)) return null;
  const ctx = getContext();
  const a = assignPoint(ctx.boundaryIndex, lat, lng);
  if (a.analysis_khoroo_id) return a.analysis_khoroo_id;
  if (a.candidate_khoroo_ids.length) return a.candidate_khoroo_ids[0];
  let best: { id: string; d: number } | null = null;
  for (const k of ctx.khoroos) {
    const d = haversineMeters(lat, lng, k.lat, k.lng);
    if (!best || d < best.d) best = { id: k.id, d };
  }
  return best && best.d <= 3000 ? best.id : null;
}

export const knownKhoroo = (id: string) => getContext().khorooById.has(id);
