// AI тайлбарын хяналт: зогсоох товч (kill switch) ба аудит лог.
// AI policy (AI Academy Asia, хичээл #16): «Шууд зогсооно», «Бүх үйлдлийн логийг хадгална».
//
// Зогсоох хоёр түвшин:
//   1) AI_REPORTS_ENABLED=false (Vercel env) — хатуу унтраалга, redeploy хийсний дараа үйлчилнэ.
//   2) /admin дээрх товч (Supabase app_settings) — redeploy хийхгүйгээр ~15 секундэд үйлчилнэ.
// Унтраасан үед Claude дуудагдахгүй, cache-д байгаа AI хариу ч харагдахгүй — хэрэглэгч «AI биш»
// өгөгдлийн хураангуйг харна. Анхдагчаар АСААЛТТАЙ.
//
// Лог: хувийн мэдээлэл, IP, координат, AI-ийн бичсэн текст ХАДГАЛАХГҮЙ — зөвхөн төлөв ба тоо.
import type { ReportResponse, ReportStatus } from "./report.ts";

export const AI_SWITCH_KEY = "ai_reports_enabled";

const OFF = new Set(["false", "0", "off", "no"]);

/** AI_REPORTS_ENABLED=false|0|off|no бол хатуу унтарсан. Хоосон/бусад утга = асаалттай. */
export function envAiDisabled(env: Record<string, string | undefined> = typeof process !== "undefined" ? process.env : {}): boolean {
  const v = env.AI_REPORTS_ENABLED;
  return typeof v === "string" && OFF.has(v.trim().toLowerCase());
}

export type AiSwitchSource = "env" | "admin";
export interface AiSwitchState { enabled: boolean; source?: AiSwitchSource }

/**
 * Зогсоох товчны төлөв уншигч. env хамгийн түрүүнд; дараа нь /admin-ы утга (ttlMs хугацаанд санах ойд).
 * Сан тохируулаагүй эсвэл алдаа гарвал АСААЛТТАЙ гэж үзнэ (хатуу унтраалга env хэвээр ажиллана).
 */
export function createAiSwitch(o: {
  read: (() => Promise<boolean | null>) | null; ttlMs?: number; now?: () => number; env?: Record<string, string | undefined>;
}): () => Promise<AiSwitchState> {
  const ttl = o.ttlMs ?? 15_000, now = o.now ?? Date.now;
  let cached: { at: number; value: boolean | null } | null = null;
  return async () => {
    if (envAiDisabled(o.env)) return { enabled: false, source: "env" };
    if (!o.read) return { enabled: true };
    if (!cached || now() - cached.at >= ttl) {
      let value: boolean | null = null;
      try { value = await o.read(); } catch { value = cached?.value ?? null; }
      cached = { at: now(), value };
    }
    return cached.value === false ? { enabled: false, source: "admin" } : { enabled: true };
  };
}

export const AI_OFF_REASON ="AI тайлбарыг багийнхан түр унтраасан байна. Доорх нь өгөгдлөөс шууд бүрдүүлсэн хураангуй.";

// ── Аудит лог ────────────────────────────────────────────────────────────────

export const LOG_STATUSES = ["ai_generated", "ai_unavailable", "ai_rate_limited", "ai_error", "ai_rejected", "ai_disabled"] as const;
export type LogStatus = (typeof LOG_STATUSES)[number];

export interface AiLogRow {
  status: LogStatus;
  model: string | null;
  business_type: string | null;
  location_count: number;
  radius_m: number;
  warning_count: number;
  /** Серверийн бичсэн шалтгаан (хэрэглэгчийн текст биш), 300 тэмдэгт хүртэл. */
  reason: string | null;
  cached: boolean;
  duration_ms: number;
}

export interface AiLogEntry extends AiLogRow { id: number; created_at: string }

export function buildLogRow(r: ReportResponse, meta: {
  businessType: string | null; locationCount: number; radius: number; cached: boolean; durationMs: number; disabled?: boolean;
}): AiLogRow {
  return {
    status: meta.disabled ? "ai_disabled" : r.status,
    model: r.model,
    business_type: meta.businessType,
    location_count: meta.locationCount,
    radius_m: Math.round(meta.radius),
    warning_count: r.warnings.length,
    reason: r.reason ? r.reason.slice(0, 300) : null,
    cached: meta.cached,
    duration_ms: Math.max(0, Math.round(meta.durationMs)),
  };
}

export interface AiStats {
  days: number;
  total: number;
  by_status: Record<LogStatus, number>;
  cached: number;
  with_warnings: number;
  avg_ai_ms: number | null;
}

/** Сүүлийн N хоногийн тоо. Админы самбар ба Demo Day-ийн KPI-д. */
export function summarizeLog(rows: Pick<AiLogEntry, "status" | "cached" | "warning_count" | "duration_ms">[], days: number): AiStats {
  const by_status = Object.fromEntries(LOG_STATUSES.map((s) => [s, 0])) as Record<LogStatus, number>;
  let cached = 0, withWarnings = 0, aiMs = 0, aiN = 0;
  for (const r of rows) {
    if (r.status in by_status) by_status[r.status]++;
    if (r.cached) cached++;
    if (r.warning_count > 0) withWarnings++;
    if (r.status === "ai_generated" && !r.cached) { aiMs += r.duration_ms; aiN++; }
  }
  return { days, total: rows.length, by_status, cached, with_warnings: withWarnings, avg_ai_ms: aiN ? Math.round(aiMs / aiN) : null };
}

export const isLogStatus = (s: unknown): s is LogStatus => typeof s === "string" && (LOG_STATUSES as readonly string[]).includes(s);
export type { ReportStatus };
