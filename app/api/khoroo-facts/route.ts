// GET /api/khoroo-facts?business=<id> → 204 хорооны баримт, 204 хороотой харьцуулсан хувь, загварын үнэлгээ.
// Оноог клиент хэрэглэгчийн сонгосон жингээр бодно (lib/fit.ts) — сервер жин, дүгнэлт оноохгүй.
import { getContext, getLiving, getModel } from "@/lib/server/context";
import { buildKhorooFacts, modelSummary } from "@/lib/khorooFacts";
import { getBusinessType } from "@/lib/businessTypes";

const cache = new Map<string, unknown>();

export async function GET(req: Request) {
  const b = new URL(req.url).searchParams.get("business");
  const key = getBusinessType(b)?.id ?? "";
  if (!cache.has(key)) {
    const m = getModel();
    cache.set(key, {
      business: key || null,
      facts: buildKhorooFacts(getContext(), m, key || null, getLiving()),
      model: modelSummary(m, key || null),
      zones: m.zones,
      method: m.meta.method,
      silhouette: m.meta.kmeans_silhouette,
    });
  }
  return Response.json(cache.get(key));
}
