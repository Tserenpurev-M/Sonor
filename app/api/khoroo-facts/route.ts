// GET /api/khoroo-facts?business=<id> → 204 хорооны баримт + 204 хороотой харьцуулсан хувь.
// Оноог клиент хэрэглэгчийн сонгосон жингээр бодно (lib/fit.ts) — сервер жин, дүгнэлт оноохгүй.
import { getContext } from "@/lib/server/context";
import { buildKhorooFacts } from "@/lib/khorooFacts";
import { getBusinessType } from "@/lib/businessTypes";
import type { KhorooFacts } from "@/lib/fit";

const cache = new Map<string, KhorooFacts[]>();

export async function GET(req: Request) {
  const b = new URL(req.url).searchParams.get("business");
  const key = getBusinessType(b)?.id ?? "";
  if (!cache.has(key)) cache.set(key, buildKhorooFacts(getContext(), key || null));
  return Response.json({ business: key || null, facts: cache.get(key) });
}
