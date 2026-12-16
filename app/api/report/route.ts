// POST /api/report  { locations: [{lat, lng, khorooId?}] (1–2), radius, businessType }
//   → ReportResponse (5 хэсэг). Сервер өгөгдлийг ДАХИН тооцно — клиентийн тоонд итгэхгүй.
// API түлхүүр байхгүй бол AI тайлан ЗОХИОХГҮЙ: status "ai_unavailable" + «AI биш» хураангуй.
// Ашиглалтын хязгаар: lib/reportService.ts (хүсэлтийн урсгал → 429; AI дуудлага → "ai_rate_limited").
// Зогсоох товч ба аудит лог: lib/aiOps.ts (AI_REPORTS_ENABLED env эсвэл /admin дээрх товч).
import { after } from "next/server";
import { createAiSwitch } from "@/lib/aiOps";
import { clientKey } from "@/lib/rateLimit";
import { createReportLimits, handleReport } from "@/lib/reportService";
import type { ReportResponse } from "@/lib/report";
import { getContext } from "@/lib/server/context";
import { opsStoreFromEnv } from "@/lib/server/opsStore";

const cache = new Map<string, ReportResponse>(); // ижил асуултыг дахин төлөхгүй (зөвхөн AI амжилттай хариу)
const limits = createReportLimits();
const ops = opsStoreFromEnv();
const aiSwitch = createAiSwitch({ read: ops ? () => ops.getAiEnabled() : null });

export async function POST(req: Request) {
  const raw = await req.json().catch(() => null);
  const r = await handleReport(raw, {
    ctx: getContext(),
    ip: clientKey(req.headers),
    apiKey: process.env.ANTHROPIC_API_KEY || undefined,
    limits,
    cache,
    aiSwitch,
  });
  const row = r.log;
  if (ops && row) {
    // Хариуг саатуулахгүй; лог бичиж чадаагүй ч хэрэглэгчид нөлөөлөхгүй
    after(() => ops.insertLog(row).catch((e) => console.error("[report-log]", e instanceof Error ? e.message : e)));
  }
  return Response.json(r.body, { status: r.status, headers: r.headers });
}
