// /api/feedback ба /api/admin/* -ийн логик (route-оос салгасан — тестлэхэд хялбар).
import { isKind, isStatus, parseFeedback } from "./feedback.ts";
import { createRateLimiter, type RateLimiter } from "./rateLimit.ts";
import { createSession, passwordMatches, verifySession } from "./adminAuth.ts";
import type { FeedbackStore } from "./server/feedbackStore.ts";

export interface Result { status: number; body: Record<string, unknown>; headers?: Record<string, string> }

export interface FeedbackLimits { perIp: RateLimiter; global: RateLimiter; login: RateLimiter }

/** 5 санал / 10 мин / IP; нийт 300 / өдөр (instance тус бүр); админ нэвтрэх: 5 буруу оролдлого / 15 мин / IP. */
export function createFeedbackLimits(now?: () => number): FeedbackLimits {
  return {
    perIp: createRateLimiter({ max: 5, windowMs: 600_000, now }),
    global: createRateLimiter({ max: 300, windowMs: 86_400_000, now, maxKeys: 1 }),
    login: createRateLimiter({ max: 5, windowMs: 900_000, now }),
  };
}

const limited = (retry: number): Result => ({
  status: 429, body: { error: "rate_limited", retry_after_s: retry }, headers: { "retry-after": String(retry) },
});

export async function handleFeedback(raw: unknown, o: { ip: string; store: FeedbackStore | null; limits: FeedbackLimits }): Promise<Result> {
  if (!o.store) return { status: 503, body: { error: "unavailable" } };
  const parsed = parseFeedback(raw);
  if (!parsed.ok) return { status: 400, body: { error: parsed.error } };
  const ip = o.limits.perIp.check(o.ip);
  if (!ip.ok) return limited(ip.retryAfterSec);
  if ("bot" in parsed) return { status: 200, body: { ok: true } };
  const all = o.limits.global.check("all");
  if (!all.ok) return limited(all.retryAfterSec);
  try {
    await o.store.insert(parsed.value);
  } catch {
    return { status: 502, body: { error: "store_failed" } };
  }
  return { status: 200, body: { ok: true } };
}

export function handleLogin(raw: unknown, o: { ip: string; password: string | undefined; limits: FeedbackLimits; now?: number }): Result & { token?: string } {
  if (!o.password) return { status: 503, body: { error: "admin_not_configured" } };
  // Зөвхөн БУРУУ оролдлогыг тоолно (зөв нууц үгтэй багийн гишүүд олон удаа нэвтэрч болно)
  const r = o.limits.login.peek(o.ip);
  if (!r.ok) return limited(r.retryAfterSec);
  const given = (raw as { password?: unknown } | null)?.password;
  if (!passwordMatches(given, o.password)) {
    o.limits.login.check(o.ip);
    return { status: 401, body: { error: "wrong_password" } };
  }
  return { status: 200, body: { ok: true }, token: createSession(o.password, o.now) };
}

export async function handleAdminList(q: URLSearchParams, o: { session: string | null; password: string | undefined; store: FeedbackStore | null }): Promise<Result> {
  if (!verifySession(o.session, o.password)) return { status: 401, body: { error: "unauthorized" } };
  if (!o.store) return { status: 503, body: { error: "unavailable" } };
  const kind = q.get("kind"), status = q.get("status");
  try {
    const rows = await o.store.list({ kind: isKind(kind) ? kind : undefined, status: isStatus(status) ? status : undefined });
    return { status: 200, body: { rows } };
  } catch {
    return { status: 502, body: { error: "store_failed" } };
  }
}

export async function handleAdminUpdate(raw: unknown, o: { session: string | null; password: string | undefined; store: FeedbackStore | null }): Promise<Result> {
  if (!verifySession(o.session, o.password)) return { status: 401, body: { error: "unauthorized" } };
  if (!o.store) return { status: 503, body: { error: "unavailable" } };
  const b = raw as { id?: unknown; status?: unknown } | null;
  const id = Number(b?.id);
  if (!Number.isSafeInteger(id) || id < 1 || !isStatus(b?.status)) return { status: 400, body: { error: "invalid" } };
  try {
    const row = await o.store.setStatus(id, b.status);
    return row ? { status: 200, body: { row } } : { status: 404, body: { error: "not_found" } };
  } catch {
    return { status: 502, body: { error: "store_failed" } };
  }
}
