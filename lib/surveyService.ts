// /api/survey, /api/wishes, /api/testimonials, /api/admin/survey|wishes — route-оос салгасан логик (тестлэхэд).
import { canAdmin, ownerDenied } from "./adminAuth.ts";
import { deleteById } from "./feedbackService.ts";
import { createRateLimiter, type RateLimiter } from "./rateLimit.ts";
import { parseSurvey, parseTestimonialEdit, summarizeSurvey, toTestimonial, type Testimonial } from "./survey.ts";
import { parseWish, summarizeWishes } from "./wish.ts";
import type { SurveyStore } from "./server/surveyStore.ts";
import type { Result } from "./feedbackService.ts";

export interface SurveyLimits { survey: RateLimiter; wish: RateLimiter; global: RateLimiter }

/** Асуумж 3 / цаг / IP; хүсэл 10 / цаг / IP; нийт 1000 / өдөр (instance тус бүр). */
export function createSurveyLimits(now?: () => number): SurveyLimits {
  return {
    survey: createRateLimiter({ max: 3, windowMs: 3_600_000, now }),
    wish: createRateLimiter({ max: 10, windowMs: 3_600_000, now }),
    global: createRateLimiter({ max: 1000, windowMs: 86_400_000, now, maxKeys: 1 }),
  };
}

const limited = (retry: number): Result => ({ status: 429, body: { error: "rate_limited", retry_after_s: retry }, headers: { "retry-after": String(retry) } });

export async function handleSurvey(raw: unknown, o: { ip: string; store: SurveyStore | null; limits: SurveyLimits }): Promise<Result> {
  if (!o.store) return { status: 503, body: { error: "unavailable" } };
  const p = parseSurvey(raw);
  if (!p.ok) return { status: 400, body: { error: p.error } };
  const r = o.limits.survey.check(o.ip);
  if (!r.ok) return limited(r.retryAfterSec);
  if ("bot" in p) return { status: 200, body: { ok: true } };
  const g = o.limits.global.check("all");
  if (!g.ok) return limited(g.retryAfterSec);
  try { await o.store.insertSurvey(p.value); } catch { return { status: 502, body: { error: "store_failed" } }; }
  return { status: 200, body: { ok: true } };
}

/** resolveKhoroo: координат → хорооны код (албан бус хилээр). Координатыг хадгалахгүй. */
export async function handleWish(raw: unknown, o: {
  ip: string; store: SurveyStore | null; limits: SurveyLimits;
  resolveKhoroo: (lat: number, lng: number) => string | null; knownKhoroo: (id: string) => boolean;
}): Promise<Result> {
  if (!o.store) return { status: 503, body: { error: "unavailable" } };
  const p = parseWish(raw);
  if (!p.ok) return { status: 400, body: { error: p.error } };
  const r = o.limits.wish.check(o.ip);
  if (!r.ok) return limited(r.retryAfterSec);
  if ("bot" in p) return { status: 200, body: { ok: true, khoroo: null } };
  const khoroo = "khoroo" in p.where ? (o.knownKhoroo(p.where.khoroo) ? p.where.khoroo : null) : o.resolveKhoroo(p.where.lat, p.where.lng);
  if (!khoroo) return { status: 400, body: { error: "no_place" } };
  const g = o.limits.global.check("all");
  if (!g.ok) return limited(g.retryAfterSec);
  try {
    await o.store.insertWish({ ...p.value, khoroo, how: "khoroo" in p.where ? "manual" : "gps" });
  } catch { return { status: 502, body: { error: "store_failed" } }; }
  return { status: 200, body: { ok: true, khoroo } };
}

export async function handleTestimonials(store: SurveyStore | null): Promise<Result> {
  if (!store) return { status: 200, body: { items: [] } };
  try {
    const items = (await store.listFeatured()).map(toTestimonial).filter((t): t is Testimonial => t != null);
    return { status: 200, body: { items } };
  } catch {
    return { status: 200, body: { items: [] } };
  }
}

type Auth = { session: string | null; password: string | undefined; teamPassword?: string; store: SurveyStore | null };
const guard = (o: Auth): Result | null =>
  !canAdmin(o.session, o.password, o.teamPassword) ? { status: 401, body: { error: "unauthorized" } } : !o.store ? { status: 503, body: { error: "unavailable" } } : null;

/** Тест хариулт устгах — зөвхөн үндсэн админ. */
export async function handleAdminDeleteSurvey(raw: unknown, o: Auth): Promise<Result> {
  if (!o.store) return ownerDenied(o.session, o.password, o.teamPassword) ?? { status: 503, body: { error: "unavailable" } };
  const store = o.store;
  return deleteById(raw, o, "survey", (id) => store.deleteSurvey(id));
}

/** Тест хүсэл устгах — зөвхөн үндсэн админ. */
export async function handleAdminDeleteWish(raw: unknown, o: Auth): Promise<Result> {
  if (!o.store) return ownerDenied(o.session, o.password, o.teamPassword) ?? { status: 503, body: { error: "unavailable" } };
  const store = o.store;
  return deleteById(raw, o, "wish", (id) => store.deleteWish(id));
}

export async function handleAdminSurvey(o: Auth): Promise<Result> {
  const bad = guard(o);
  if (bad) return bad;
  try {
    const rows = await o.store!.listSurveys();
    return { status: 200, body: { rows, summary: summarizeSurvey(rows) } };
  } catch { return { status: 502, body: { error: "store_failed" } }; }
}

export async function handleAdminFeature(raw: unknown, o: Auth): Promise<Result> {
  const bad = guard(o);
  if (bad) return bad;
  const b = raw as { id?: unknown; featured?: unknown } | null;
  const id = Number(b?.id);
  if (!Number.isSafeInteger(id) || id < 1 || typeof b?.featured !== "boolean") return { status: 400, body: { error: "invalid" } };
  try {
    const row = await o.store!.setFeatured(id, b.featured);
    return row ? { status: 200, body: { row } } : { status: 404, body: { error: "not_found_or_no_consent" } };
  } catch { return { status: 502, body: { error: "store_failed" } }; }
}

/** Нүүрний сэтгэгдлийн бичвэр засах — зөвхөн үндсэн админ (Tsepu 12-21). Эх бичвэр хадгалагдана. */
export async function handleAdminEditSurvey(raw: unknown, o: Auth): Promise<Result> {
  const denied = ownerDenied(o.session, o.password, o.teamPassword);
  if (denied) return denied;
  if (!o.store) return { status: 503, body: { error: "unavailable" } };
  const id = Number((raw as { id?: unknown } | null)?.id);
  if (!Number.isSafeInteger(id) || id < 1) return { status: 400, body: { error: "invalid" } };
  try {
    const row = await o.store.getSurvey(id);
    if (!row) return { status: 404, body: { error: "not_found" } };
    const p = parseTestimonialEdit(raw, row);
    if (!p.ok) return { status: p.error === "no_original" ? 409 : 400, body: { error: p.error } };
    const saved = await o.store.setEdit(id, p.value);
    if (!saved) return { status: 404, body: { error: "not_found_or_no_consent" } };
    console.info(`[admin-edit] owner edited survey #${id}`);
    return { status: 200, body: { row: saved } };
  } catch { return { status: 502, body: { error: "store_failed" } }; }
}

export async function handleAdminWishes(o: Auth): Promise<Result> {
  const bad = guard(o);
  if (bad) return bad;
  try {
    const rows = await o.store!.listWishes();
    return { status: 200, body: { rows, summary: summarizeWishes(rows) } };
  } catch { return { status: 502, body: { error: "store_failed" } }; }
}
