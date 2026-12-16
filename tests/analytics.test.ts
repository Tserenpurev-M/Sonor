// Админы нэргүй хэрэглээний статистик (Tsepu 12-16, хувилбар A).
import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanEvent, isBot, summarizeEvents, type EventRow } from "../lib/analytics.ts";
import { createEventLimiter, handleAnalytics, handleEvents } from "../lib/eventsService.ts";
import { supabaseEventStore, type EventStore } from "../lib/server/eventStore.ts";
import { createSession } from "../lib/adminAuth.ts";

const S = "0123456789abcdef";

test("cleanEvent: зөвхөн зөвшөөрсөн талбар, хувийн мэдээлэл үлдэхгүй", () => {
  const e = cleanEvent({ session: S, event: "place_open", khoroo: "SBD-11", via: "map", business: "restaurant", price_level: "high",
    lat: 47.9, lng: 106.9, name: "Бат", email: "x@y.mn" });
  assert.deepEqual(e, { session: S, event: "place_open", business: "restaurant", price_level: "high", khoroo: "SBD-11", via: "map", ref: null, device: null });
  assert.equal(cleanEvent({ session: "short", event: "visit" }), null);
  assert.equal(cleanEvent({ session: S, event: "hack" }), null);
  assert.equal(cleanEvent(null), null);
  // Буруу утгыг хаяна (хүснэгтийн check-д унахгүй)
  const bad = cleanEvent({ session: S, event: "business", business: "x".repeat(40), khoroo: "drop table", price_level: "luxury", via: "x" })!;
  assert.equal(bad.business, null); assert.equal(bad.khoroo, null); assert.equal(bad.price_level, null); assert.equal(bad.via, null);
});

test("cleanEvent: ирсэн сайтаас зөвхөн домэйн, өөрийн сайтыг тоолохгүй", () => {
  const v = (ref: unknown) => cleanEvent({ session: S, event: "visit", ref, device: "mobile" }, "sonor-ai.vercel.app")!.ref;
  assert.equal(v("https://l.facebook.com/l.php?u=secret&h=token"), "l.facebook.com");
  assert.equal(v("https://www.google.com/search?q=кофе"), "google.com");
  assert.equal(v("https://sonor-ai.vercel.app/admin"), null);
  assert.equal(v("javascript:alert(1)"), null);
  assert.equal(v(""), null);
  assert.equal(cleanEvent({ session: S, event: "visit", device: "tablet" })!.device, null);
});

test("isBot: мэдэгдэж буй бот, хоосон user-agent", () => {
  assert.ok(isBot("Mozilla/5.0 (compatible; Googlebot/2.1)"));
  assert.ok(isBot("facebookexternalhit/1.1"));
  assert.ok(isBot(null));
  assert.ok(!isBot("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1"));
});

const NOW = Date.parse("2026-12-16T10:00:00Z");
const row = (session: string, event: EventRow["event"], extra: Partial<EventRow> = {}, hoursAgo = 1): EventRow => ({
  session, event, business: null, price_level: null, khoroo: null, via: null, ref: null, device: null,
  created_at: new Date(NOW - hoursAgo * 3_600_000).toISOString(), ...extra,
});

test("summarizeEvents: хандалт, алхмууд, сонирхол", () => {
  const a = "a".repeat(16), b = "b".repeat(16), c = "c".repeat(16);
  const rows: EventRow[] = [
    row(a, "visit", { ref: "l.facebook.com", device: "mobile" }),
    row(a, "business", { business: "restaurant", price_level: "mid" }),
    row(a, "place_open", { khoroo: "SBD-11", via: "list", business: "restaurant", price_level: "high" }),
    row(a, "place_open", { khoroo: "SBD-11", via: "map", business: "restaurant", price_level: "high" }),
    row(a, "ai_report", { business: "restaurant" }),
    row(b, "visit", { device: "desktop" }, 30),
    row(b, "business", { business: "coffee", price_level: "mid" }, 30),
    row(b, "place_open", { khoroo: "KHUD-11", via: "list", business: "coffee", price_level: "low" }, 30),
    row(b, "rent_click", { business: "coffee" }, 30),
    row(c, "visit", { device: "mobile" }, 2),
  ];
  const s = summarizeEvents(rows, 7, NOW, { "SBD-11": "Сүхбаатар, 11-р хороо" });
  assert.equal(s.visits, 3);
  assert.equal(s.events, 10);
  assert.deepEqual(s.funnel, { visited: 3, business: 2, place_open: 2, ai_report: 1, rent_click: 1 });
  assert.deepEqual(s.businesses, [{ id: "coffee", label: "Кофе шоп", n: 1 }, { id: "restaurant", label: "Ресторан", n: 1 }]);
  assert.deepEqual(s.khoroos[0], { id: "SBD-11", name: "Сүхбаатар, 11-р хороо", n: 2 });
  assert.deepEqual(s.price_levels, { low: 1, mid: 0, high: 2 });
  assert.deepEqual(s.referrers, [{ ref: "Шууд / тодорхойгүй", n: 2 }, { ref: "l.facebook.com", n: 1 }]);
  assert.deepEqual(s.devices, { mobile: 2, desktop: 1 });
  // Өдөр бүр (Улаанбаатарын цагаар), хоосон өдөр 0
  assert.equal(s.by_day.length, 7);
  assert.deepEqual(s.by_day.at(-1), { date: "2026-12-16", visits: 2 });
  assert.deepEqual(s.by_day.at(-2), { date: "2026-12-15", visits: 1 });
  assert.equal(s.by_day[0].visits, 0);
});

test("summarizeEvents: хоосон үед алдаагүй", () => {
  const s = summarizeEvents([], 30, NOW);
  assert.equal(s.visits, 0);
  assert.equal(s.by_day.length, 30);
  assert.deepEqual(s.funnel, { visited: 0, business: 0, place_open: 0, ai_report: 0, rent_click: 0 });
});

const memStore = () => {
  const saved: unknown[] = [];
  const store: EventStore = { insert: async (r) => { saved.push(...r); }, list: async () => [] };
  return { saved, store };
};

test("handleEvents: багц шалгаж мөрүүдийг буцаана; бот, хэт олон, буруу хүсэлт", async () => {
  const { store } = memStore();
  const limiter = createEventLimiter();
  const ok = await handleEvents({ events: [{ session: S, event: "visit" }, { session: S, event: "nope" }] },
    { ip: "1.1.1.1", ua: "Mozilla/5.0 Safari", ownHost: "sonor-ai.vercel.app", store, limiter });
  assert.equal(ok.result.status, 202);
  assert.equal(ok.rows.length, 1);
  const bot = await handleEvents({ events: [{ session: S, event: "visit" }] }, { ip: "1.1.1.1", ua: "Googlebot", ownHost: "", store, limiter });
  assert.equal(bot.result.status, 202); assert.equal(bot.rows.length, 0);
  const bad = await handleEvents({ events: "x" }, { ip: "1.1.1.1", ua: "Mozilla", ownHost: "", store, limiter });
  assert.equal(bad.result.status, 400);
  const many = await handleEvents({ events: Array(21).fill({ session: S, event: "visit" }) }, { ip: "1.1.1.1", ua: "Mozilla", ownHost: "", store, limiter });
  assert.equal(many.result.status, 400);
  const none = await handleEvents({ events: [{ session: S, event: "visit" }] }, { ip: "1.1.1.1", ua: "Mozilla", ownHost: "", store: null, limiter });
  assert.equal(none.result.status, 202); assert.equal(none.rows.length, 0);
  let last;
  for (let i = 0; i < 61; i++) last = await handleEvents({ events: [{ session: S, event: "visit" }] }, { ip: "9.9.9.9", ua: "Mozilla", ownHost: "", store, limiter });
  assert.equal(last!.result.status, 429);
});

test("handleAnalytics: зөвхөн админ, 7/30 хоног", async () => {
  const { store } = memStore();
  const password = "test-only-pw";
  assert.equal((await handleAnalytics({ session: null, password, store, days: 7 })).status, 401);
  assert.equal((await handleAnalytics({ session: createSession(password), password, store: null, days: 7 })).status, 503);
  const r = await handleAnalytics({ session: createSession(password), password, store, days: 99, now: NOW });
  assert.equal(r.status, 200);
  assert.equal((r.body as { days: number }).days, 7);
  const r30 = await handleAnalytics({ session: createSession(password), password, store, days: 30, now: NOW });
  assert.equal((r30.body as { days: number }).days, 30);
});

test("eventStore.list: Supabase-ийн 1000 мөрийн хязгаарыг хуудаслан уншина", async () => {
  const calls: string[] = [];
  const fake = (async (url: string) => {
    calls.push(url);
    const offset = Number(new URL(url).searchParams.get("offset"));
    const n = offset < 2000 ? 1000 : 3;
    return new Response(JSON.stringify(Array.from({ length: n }, () => ({ session: S, event: "visit" }))), { status: 200 });
  }) as unknown as typeof fetch;
  const rows = await supabaseEventStore("https://x.supabase.co", "sb_secret_test", fake).list("2026-12-01T00:00:00Z");
  assert.equal(rows.length, 2003);
  assert.equal(calls.length, 3);
  assert.match(calls[0], /select=created_at%2Csession%2Cevent/);
});
