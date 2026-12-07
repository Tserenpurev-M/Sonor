// POST /api/report  { locations: [{lat, lng, khorooId?}] (1–2), radius, businessType }
//   → ReportResponse (5 хэсэг). Сервер өгөгдлийг ДАХИН тооцно — клиентийн тоонд итгэхгүй.
// API түлхүүр байхгүй бол AI тайлан ЗОХИОХГҮЙ: status "ai_unavailable" + «AI биш» хураангуй.
import { analyzeLocation, isRadius, validCoord, type LocationQuery } from "@/lib/analysis";
import { generateReport } from "@/lib/aiReport";
import { getBusinessType } from "@/lib/businessTypes";
import { buildReportInput, type ReportResponse } from "@/lib/report";
import { getContext } from "@/lib/server/context";

const cache = new Map<string, ReportResponse>(); // ижил асуултыг дахин төлөхгүй (зөвхөн AI амжилттай хариу)

function parse(b: unknown): { locations: LocationQuery[]; radius: number; businessType: string | null } | null {
  const o = b as { locations?: unknown; radius?: unknown; businessType?: unknown };
  if (!Array.isArray(o?.locations) || o.locations.length < 1 || o.locations.length > 2) return null;
  const radius = Number(o.radius);
  if (!isRadius(radius)) return null;
  const locations: LocationQuery[] = [];
  for (const x of o.locations as { lat?: unknown; lng?: unknown; khorooId?: unknown }[]) {
    const lat = Number(x?.lat), lng = Number(x?.lng);
    if (!validCoord(lat, lng)) return null;
    locations.push({ lat, lng, khorooId: typeof x.khorooId === "string" ? x.khorooId : null });
  }
  const bt = typeof o.businessType === "string" && getBusinessType(o.businessType) ? o.businessType : null;
  return { locations, radius, businessType: bt };
}

export async function POST(req: Request) {
  const body = parse(await req.json().catch(() => null));
  if (!body) return Response.json({ error: "Буруу хүсэлт" }, { status: 400 });
  const ctx = getContext();
  const analyses = body.locations.map((q) => analyzeLocation(ctx, q, body.radius, body.businessType, 5));
  const input = buildReportInput(analyses, body.businessType);

  const key = JSON.stringify(input);
  const hit = cache.get(key);
  if (hit) return Response.json(hit);

  const out = await generateReport(input, { apiKey: process.env.ANTHROPIC_API_KEY || undefined });
  if (out.status === "ai_generated") cache.set(key, out);
  return Response.json(out);
}
