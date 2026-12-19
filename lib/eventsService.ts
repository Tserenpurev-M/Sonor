// /api/events (сайтаас ирэх нэргүй үйлдэл) ба /api/admin/analytics (админы хураангуй)-ийн логик.
import { canAdmin } from "./adminAuth.ts";
import { cleanEvent, isBot, summarizeEvents, type SiteEvent } from "./analytics.ts";
import type { Result } from "./feedbackService.ts";
import { createRateLimiter, type RateLimiter } from "./rateLimit.ts";
import type { EventStore } from "./server/eventStore.ts";

export const MAX_BATCH = 20;
/** IP-ээр минутад 60 хүсэлт — IP-г зөвхөн санах ойд тоолоход ашиглана, хадгалахгүй. */
export const createEventLimiter = (now?: () => number) => createRateLimiter({ max: 60, windowMs: 60_000, now });

const accepted = (): Result => ({ status: 202, body: { ok: true } });

/** Хадгалах мөрүүдийг буцаана; route нь хариу өгсний дараа (after) хадгална — хэрэглэгч хүлээхгүй. */
export async function handleEvents(raw: unknown, o: { ip: string; ua: string | null; ownHost: string; store: EventStore | null; limiter: RateLimiter }): Promise<{ result: Result; rows: SiteEvent[] }> {
  const list = (raw as { events?: unknown } | null)?.events;
  if (!Array.isArray(list) || list.length === 0 || list.length > MAX_BATCH) return { result: { status: 400, body: { error: "bad_request" } }, rows: [] };
  const lim = o.limiter.check(o.ip);
  if (!lim.ok) return { result: { status: 429, body: { error: "rate_limited" }, headers: { "retry-after": String(lim.retryAfterSec) } }, rows: [] };
  if (isBot(o.ua) || !o.store) return { result: accepted(), rows: [] };
  const rows = list.map((e) => cleanEvent(e, o.ownHost)).filter((e): e is SiteEvent => e != null);
  return { result: accepted(), rows };
}

export async function handleAnalytics(o: { session: string | null; password: string | undefined; teamPassword?: string; store: EventStore | null; days: number; now?: number; names?: Record<string, string> }): Promise<Result> {
  if (!canAdmin(o.session, o.password, o.teamPassword)) return { status: 401, body: { error: "unauthorized" } };
  if (!o.store) return { status: 503, body: { error: "unavailable" } };
  const days = o.days === 30 ? 30 : 7;
  const now = o.now ?? Date.now();
  try {
    // Өдрийн эхнээс (UB) биш, яг days×24 цаг — by_day-ийн эхний өдөр хэсэгчилсэн байж болно
    const rows = await o.store.list(new Date(now - days * 86_400_000).toISOString());
    return { status: 200, body: { ...summarizeEvents(rows, days, now, o.names) } };
  } catch {
    return { status: 502, body: { error: "store_failed" } };
  }
}
