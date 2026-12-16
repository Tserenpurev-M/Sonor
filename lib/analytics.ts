// Нэргүй хэрэглээний статистик (/admin) — Tsepu 12-16. Хувийн мэдээлэл (нэр, IP, координат, cookie, user-agent) хадгалахгүй.
// session = табын sessionStorage-ийн санамсаргүй 16 hex; таб хаавал шинэ. Хүснэгт: supabase/migrations/20261216_site_events.sql
import { BUSINESS_TYPES, getBusinessType } from "./businessTypes.ts";
import type { PriceLevel } from "./priceLevel.ts";

export const EVENT_TYPES = ["visit", "business", "price", "place_open", "compare", "ai_report", "rent_click"] as const;
export type EventType = (typeof EVENT_TYPES)[number];
export type Via = "list" | "map" | "gps";
export type Device = "mobile" | "desktop";

export interface SiteEvent {
  session: string;
  event: EventType;
  business: string | null;
  price_level: PriceLevel | null;
  khoroo: string | null;
  via: Via | null;
  ref: string | null;
  device: Device | null;
}
export interface EventRow extends SiteEvent { created_at: string }

const oneOf = <T extends string>(v: unknown, list: readonly T[]): T | null => (list.includes(v as T) ? (v as T) : null);
const BUSINESS_IDS = BUSINESS_TYPES.map((b) => b.id);

/** Ирсэн сайтын домэйн л (зам, query-д нууц токен байж болно). Өөрийн сайт, буруу URL → null. */
function refHost(raw: unknown, ownHost: string): string | null {
  if (typeof raw !== "string" || !raw) return null;
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    const h = u.hostname.toLowerCase().replace(/^www\./, "");
    if (!h || h.length > 64 || h === ownHost.toLowerCase().replace(/^www\./, "")) return null;
    return h;
  } catch {
    return null;
  }
}

export function cleanEvent(raw: unknown, ownHost = ""): SiteEvent | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.session !== "string" || !/^[0-9a-f]{16}$/.test(o.session)) return null;
  const event = oneOf(o.event, EVENT_TYPES);
  if (!event) return null;
  return {
    session: o.session,
    event,
    business: oneOf(o.business, BUSINESS_IDS),
    price_level: oneOf(o.price_level, ["low", "mid", "high"] as const),
    khoroo: typeof o.khoroo === "string" && /^[A-Z]{1,5}-\d{2}$/.test(o.khoroo) ? o.khoroo : null,
    via: oneOf(o.via, ["list", "map", "gps"] as const),
    ref: event === "visit" ? refHost(o.ref, ownHost) : null,
    device: oneOf(o.device, ["mobile", "desktop"] as const),
  };
}

const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse|curl|wget|python|node-fetch|axios/i;
export const isBot = (ua: string | null | undefined) => !ua || BOT.test(ua);

export interface EventSummary {
  days: number;
  visits: number;
  events: number;
  by_day: { date: string; visits: number }[];
  funnel: { visited: number; business: number; place_open: number; ai_report: number; rent_click: number };
  businesses: { id: string; label: string; n: number }[];
  price_levels: Record<PriceLevel, number>;
  khoroos: { id: string; name: string; n: number }[];
  referrers: { ref: string; n: number }[];
  devices: Record<Device, number>;
}

const UB_OFFSET_MS = 8 * 3_600_000; // Улаанбаатар UTC+8, зуны цаггүй
const ubDate = (t: number) => new Date(t + UB_OFFSET_MS).toISOString().slice(0, 10);
const top = <K extends string>(m: Map<K, number>, n: number) => [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n);
const bump = <K>(m: Map<K, number>, k: K) => m.set(k, (m.get(k) ?? 0) + 1);
export const DIRECT_REF = "Шууд / тодорхойгүй";

export function summarizeEvents(rows: EventRow[], days: number, now: number, names: Record<string, string> = {}): EventSummary {
  const sessions = (e?: EventType) => new Set(rows.filter((r) => !e || r.event === e).map((r) => r.session)).size;
  const dayVisits = new Map<string, Set<string>>();
  const biz = new Map<string, number>(), kh = new Map<string, number>(), ref = new Map<string, number>();
  const price: Record<PriceLevel, number> = { low: 0, mid: 0, high: 0 };
  const devices: Record<Device, number> = { mobile: 0, desktop: 0 };
  for (const r of rows) {
    const d = ubDate(Date.parse(r.created_at));
    (dayVisits.get(d) ?? dayVisits.set(d, new Set()).get(d)!).add(r.session);
    if (r.event === "business" && r.business) bump(biz, r.business);
    if (r.event === "place_open") {
      if (r.khoroo) bump(kh, r.khoroo);
      if (r.price_level) price[r.price_level]++;
    }
    if (r.event === "visit") {
      bump(ref, r.ref ?? DIRECT_REF);
      if (r.device) devices[r.device]++;
    }
  }
  const by_day = Array.from({ length: days }, (_, i) => {
    const date = ubDate(now - (days - 1 - i) * 86_400_000);
    return { date, visits: dayVisits.get(date)?.size ?? 0 };
  });
  return {
    days,
    visits: sessions(),
    events: rows.length,
    by_day,
    funnel: { visited: sessions(), business: sessions("business"), place_open: sessions("place_open"), ai_report: sessions("ai_report"), rent_click: sessions("rent_click") },
    businesses: top(biz, 10).map(([id, n]) => ({ id, label: getBusinessType(id)?.label ?? id, n })),
    price_levels: price,
    khoroos: top(kh, 10).map(([id, n]) => ({ id, name: names[id] ?? id, n })),
    referrers: top(ref, 8).map(([r, n]) => ({ ref: r, n })),
    devices,
  };
}
