// 204 хорооны баримт + 204 хороотой харьцуулсан хувь (сервер). Оноог клиент хэрэглэгчийн жингээр бодно.
import type { AnalysisContext } from "./analysis.ts";
import { getBusinessType } from "./businessTypes.ts";
import { percentileOf, type KhorooFacts } from "./fit.ts";

export function buildKhorooFacts(ctx: AnalysisContext, businessId: string | null): KhorooFacts[] {
  const kinds = getBusinessType(businessId)?.sameCategoryKinds ?? [];
  const same = new Map<string, number>(), bus = new Map<string, number>();
  for (const p of ctx.pois) {
    const id = p.location_assignment.analysis_khoroo_id; // давхцалтай цэгийг аль ч хороонд тоолохгүй
    if (!id) continue;
    if (kinds.includes(p.category)) same.set(id, (same.get(id) ?? 0) + 1);
    if (p.category === "bus_stop") bus.set(id, (bus.get(id) ?? 0) + 1);
  }
  const rows = ctx.khoroos.map((k) => {
    const s = kinds.length ? same.get(k.id) ?? 0 : null;
    const b = bus.get(k.id) ?? 0;
    return {
      id: k.id, name: k.name, district: k.district, households: k.households,
      same_category: s,
      same_per_1000hh: s != null && k.households ? Math.round((s / k.households) * 1000 * 100) / 100 : null,
      bus_stops: b,
      bus_per_km2: k.area_km2 ? Math.round((b / k.area_km2) * 100) / 100 : null,
    };
  });
  const vals = (f: (r: (typeof rows)[number]) => number | null) => rows.map(f).filter((x): x is number => x != null);
  const hh = vals((r) => r.households), comp = vals((r) => r.same_per_1000hh), busD = vals((r) => r.bus_per_km2);
  return rows.map((r) => ({
    ...r,
    pct: {
      households: r.households != null ? percentileOf(hh, r.households) : null,
      // цөөн байх тусам сайн → урвуу хувь
      low_competition: r.same_per_1000hh != null ? 100 - percentileOf(comp, r.same_per_1000hh) : null,
      bus_access: r.bus_per_km2 != null ? percentileOf(busD, r.bus_per_km2) : null,
    },
  }));
}
