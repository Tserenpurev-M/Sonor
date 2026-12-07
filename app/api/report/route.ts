// POST /api/report  { locations: [{lat, lng, khorooId?}] (1–2), radius, businessType }
//   → ReportResponse (5 хэсэг). Сервер өгөгдлийг ДАХИН тооцно — клиентийн тоонд итгэхгүй.
// API түлхүүр байхгүй бол AI тайлан ЗОХИОХГҮЙ: status "ai_unavailable" + «AI биш» хураангуй.
// Ашиглалтын хязгаар: lib/reportService.ts (хүсэлтийн урсгал → 429; AI дуудлага → "ai_rate_limited").
import { clientKey } from "@/lib/rateLimit";
import { createReportLimits, handleReport } from "@/lib/reportService";
import type { ReportResponse } from "@/lib/report";
import { getContext } from "@/lib/server/context";

const cache = new Map<string, ReportResponse>(); // ижил асуултыг дахин төлөхгүй (зөвхөн AI амжилттай хариу)
const limits = createReportLimits();

export async function POST(req: Request) {
  const raw = await req.json().catch(() => null);
  const r = await handleReport(raw, {
    ctx: getContext(),
    ip: clientKey(req.headers),
    apiKey: process.env.ANTHROPIC_API_KEY || undefined,
    limits,
    cache,
  });
  return Response.json(r.body, { status: r.status, headers: r.headers });
}
