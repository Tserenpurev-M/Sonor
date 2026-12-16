// /api/report-ийн логик (route-оос салгасан — тестлэхэд хялбар).
// Хоёр давхар хязгаар:
//   1) IP тус бүрийн хүсэлтийн урсгал (1 минутад) → хэтэрвэл HTTP 429.
//   2) AI дуудлага: IP тус бүр (10 минутад) + нийт өдөрт → хэтэрвэл AI-г ДУУДАХГҮЙ,
//      «AI биш» хураангуйг status "ai_rate_limited"-тэй буцаана (хэрэглэгч өгөгдлөө харсаар).
// Cache-ээс өгсөн AI хариу хязгаарыг зарцуулахгүй. API түлхүүргүй үед AI хязгаар огт хамаарахгүй.
// Зогсоох товч (lib/aiOps.ts) унтарсан бол Claude-ыг дуудахгүй, cache-ийн AI хариуг ч өгөхгүй.
// Тайлан бүрт хувийн мэдээлэлгүй лог мөр (`log`) буцаана — route нь хариу илгээсний дараа хадгална.
import { analyzeLocation, isRadius, validCoord, type AnalysisContext, type LocationQuery } from "./analysis.ts";
import { fallbackReport, generateReport, type MessagesClient } from "./aiReport.ts";
import { getBusinessType } from "./businessTypes.ts";
import { buildReportInput, type ReportResponse } from "./report.ts";
import { createRateLimiter, type RateLimiter } from "./rateLimit.ts";
import { AI_OFF_REASON, buildLogRow, type AiLogRow, type AiSwitchState } from "./aiOps.ts";

export interface ReportBody { locations: LocationQuery[]; radius: number; businessType: string | null }

export function parseReportBody(b: unknown): ReportBody | null {
  const o = b as { locations?: unknown; radius?: unknown; businessType?: unknown };
  if (!Array.isArray(o?.locations) || o.locations.length < 1 || o.locations.length > 2) return null;
  const radius = Number(o.radius);
  if (!isRadius(radius)) return null;
  const locations: LocationQuery[] = [];
  for (const x of o.locations as { lat?: unknown; lng?: unknown; khorooId?: unknown }[]) {
    const lat = Number(x?.lat), lng = Number(x?.lng);
    if (!validCoord(lat, lng)) return null;
    locations.push({ lat, lng, khorooId: typeof x.khorooId === "string" ? x.khorooId.slice(0, 32) : null });
  }
  const bt = typeof o.businessType === "string" && getBusinessType(o.businessType) ? o.businessType : null;
  return { locations, radius, businessType: bt };
}

export interface ReportLimits { requests: RateLimiter; aiPerIp: RateLimiter; aiGlobal: RateLimiter }

const envInt = (name: string, dflt: number) => {
  const v = Number(typeof process !== "undefined" ? process.env[name] : undefined);
  return Number.isFinite(v) && v >= 0 ? Math.floor(v) : dflt;
};

/** Анхдагч утгууд: 20 хүсэлт/мин/IP; AI 5 удаа/10 мин/IP; AI нийт 200/өдөр (instance тус бүр). */
export function createReportLimits(o: {
  now?: () => number; requestsPerMinute?: number; aiPerIp?: number; aiWindowMs?: number; aiPerDay?: number;
} = {}): ReportLimits {
  return {
    requests: createRateLimiter({ max: o.requestsPerMinute ?? envInt("REPORT_REQUESTS_PER_MINUTE", 20), windowMs: 60_000, now: o.now }),
    aiPerIp: createRateLimiter({ max: o.aiPerIp ?? envInt("REPORT_AI_PER_IP_10MIN", 5), windowMs: o.aiWindowMs ?? 600_000, now: o.now }),
    aiGlobal: createRateLimiter({ max: o.aiPerDay ?? envInt("REPORT_AI_PER_DAY", 200), windowMs: 86_400_000, now: o.now, maxKeys: 1 }),
  };
}

export interface HandleResult {
  status: number;
  headers: Record<string, string>;
  body: Partial<ReportResponse> & { error?: string; retry_after_s?: number };
  /** Аудит логийн мөр (зөвхөн тайлан гарсан үед; 400/429-д байхгүй). */
  log?: AiLogRow;
}

export async function handleReport(raw: unknown, o: {
  ctx: AnalysisContext;
  ip: string;
  apiKey: string | undefined;
  limits: ReportLimits;
  client?: MessagesClient;
  useCache?: boolean;
  cache?: Map<string, ReportResponse>;
  aiSwitch?: () => Promise<AiSwitchState>;
  now?: () => number;
}): Promise<HandleResult> {
  const now = o.now ?? Date.now;
  const started = now();
  const flood = o.limits.requests.check(o.ip);
  if (!flood.ok) {
    return {
      status: 429,
      headers: { "Retry-After": String(flood.retryAfterSec) },
      body: { error: `Хэт олон хүсэлт ирлээ. ${flood.retryAfterSec} секундын дараа дахин оролдоно уу.`, retry_after_s: flood.retryAfterSec },
    };
  }

  const body = parseReportBody(raw);
  if (!body) return { status: 400, headers: {}, body: { error: "Буруу хүсэлт" } };

  const analyses = body.locations.map((q) => analyzeLocation(o.ctx, q, body.radius, body.businessType, 5));
  const input = buildReportInput(analyses, body.businessType);

  const done = (out: ReportResponse, headers: Record<string, string> = {}, extra: { cached?: boolean; disabled?: boolean } = {}): HandleResult => ({
    status: 200, headers, body: out,
    log: buildLogRow(out, {
      businessType: body.businessType, locationCount: body.locations.length, radius: body.radius,
      cached: !!extra.cached, durationMs: now() - started, disabled: extra.disabled,
    }),
  });

  const aiConfigured = !!o.apiKey || !!o.client;
  if (aiConfigured && o.aiSwitch && !(await o.aiSwitch()).enabled) {
    return done(fallbackReport(input, "ai_unavailable", AI_OFF_REASON), {}, { disabled: true });
  }

  const key = JSON.stringify(input);
  if (aiConfigured && o.useCache !== false && o.cache) {
    const hit = o.cache.get(key);
    if (hit) return done(hit, {}, { cached: true });
  }

  if (aiConfigured) {
    const perIp = o.limits.aiPerIp.peek(o.ip);
    const global = o.limits.aiGlobal.peek("all");
    if (!perIp.ok || !global.ok) {
      const wait = !perIp.ok
        ? `${Math.ceil(perIp.retryAfterSec / 60)} минутын дараа дахин оролдоно уу`
        : "өнөөдрийн нийт хязгаар дүүрсэн, маргааш дахин оролдоно уу";
      return done(
        fallbackReport(input, "ai_rate_limited", `AI тайлбарын ашиглалтын хязгаарт хүрлээ (${wait}). Доорх нь өгөгдлөөс шууд бүрдүүлсэн хураангуй.`),
        { "Retry-After": String(!perIp.ok ? perIp.retryAfterSec : global.retryAfterSec) },
      );
    }
    o.limits.aiPerIp.check(o.ip);
    o.limits.aiGlobal.check("all");
  }

  const out = await generateReport(input, { apiKey: o.apiKey, client: o.client });
  if (out.status === "ai_generated" && o.useCache !== false && o.cache) o.cache.set(key, out);
  return done(out);
}
