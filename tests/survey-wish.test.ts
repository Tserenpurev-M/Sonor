// 2026-12-19: хэрэглээний дараах асуумж, хүслийн жагсаалт, нүүрний сэтгэгдэл, өрсөлдөгчийн цэг
import { test } from "node:test";
import assert from "node:assert/strict";
import { hoursLabel, parseSurvey, summarizeSurvey, toTestimonial, type SurveyInput, type SurveyRow } from "../lib/survey.ts";
import { parseWish, summarizeWishes, wishesCsv, type WishInput, type WishRow } from "../lib/wish.ts";
import { createSurveyLimits, handleAdminFeature, handleAdminSurvey, handleSurvey, handleTestimonials, handleWish } from "../lib/surveyService.ts";
import { createSession } from "../lib/adminAuth.ts";
import { keepSame } from "../lib/analysis.ts";
import type { SurveyStore } from "../lib/server/surveyStore.ts";

const ok = { segment: "sme", before: "1_2d", after: "10_30m", productivity: 9, usefulness: 8, reuse: "sure" };

function mem() {
  const surveys: SurveyRow[] = [], wishes: WishRow[] = [];
  const store: SurveyStore = {
    async insertSurvey(r: SurveyInput) { surveys.push({ ...r, id: surveys.length + 1, created_at: new Date().toISOString(), featured: false }); },
    async listSurveys() { return surveys; },
    async setFeatured(id, featured) { const r = surveys.find((x) => x.id === id && x.consent); if (!r) return null; r.featured = featured; return r; },
    async listFeatured() { return surveys.filter((r) => r.featured && r.consent && r.comment); },
    async getSurvey(id) { return surveys.find((x) => x.id === id) ?? null; },
    async setEdit(id, edit) { const r = surveys.find((x) => x.id === id && x.consent); if (!r) return null; Object.assign(r, edit); return r; },
    async insertWish(r: WishInput) { wishes.push({ ...r, id: wishes.length + 1, created_at: new Date().toISOString() }); },
    async listWishes() { return wishes; },
    async deleteSurvey(id) { const i = surveys.findIndex((x) => x.id === id); if (i < 0) return false; surveys.splice(i, 1); return true; },
    async deleteWish(id) { const i = wishes.findIndex((x) => x.id === id); if (i < 0) return false; wishes.splice(i, 1); return true; },
  };
  return { surveys, wishes, store };
}

test("survey: questions 3 and 4 are 1–10 integers; choices must be known ids", () => {
  assert.ok(parseSurvey(ok).ok);
  for (const bad of [{ productivity: 0 }, { productivity: 11 }, { usefulness: 7.5 }, { usefulness: "8" }, { before: "forever" }, { segment: "gov" }])
    assert.deepEqual(parseSurvey({ ...ok, ...bad }), { ok: false, error: "missing" });
});

test("survey: name/role kept only with consent AND a comment; email/phone masked", () => {
  const no = parseSurvey({ ...ok, comment: "Гоё", consent: false, display_name: "Бат", display_role: "Эзэн" });
  assert.ok(no.ok && "value" in no);
  assert.equal(no.value.display_name, null);
  assert.equal(no.value.display_role, null);
  const noComment = parseSurvey({ ...ok, consent: true, display_name: "Бат" });
  assert.ok(noComment.ok && "value" in noComment);
  assert.equal(noComment.value.consent, false);
  assert.equal(noComment.value.display_name, null);
  const yes = parseSurvey({ ...ok, comment: "Маш хэрэгтэй, 99112233 руу залгаарай", consent: true, display_name: "  Б. Анар ", display_role: "Кофе шопын эзэн", methods: ["visit", "visit", "hack"] });
  assert.ok(yes.ok && "value" in yes);
  assert.equal(yes.value.display_name, "Б. Анар");
  assert.match(yes.value.comment!, /\[нуусан\]/);
  assert.deepEqual(yes.value.methods, ["visit"]);
});

test("survey summary: medians, speed-up, 1–10 stats and segment counts", () => {
  const rows = [
    { segment: "sme", methods: ["visit"], before: "1_2d", after: "10_30m", productivity: 9, usefulness: 10, reuse: "sure" },
    { segment: "sme", methods: ["visit", "ads"], before: "3_5h", after: "30_60m", productivity: 7, usefulness: 8, reuse: "likely" },
    { segment: "large", methods: [], before: "3_7d", after: "1_2h", productivity: 10, usefulness: 9, reuse: "unsure" },
  ] as Parameters<typeof summarizeSurvey>[0];
  const s = summarizeSurvey(rows);
  assert.equal(s.n, 3);
  assert.deepEqual(s.segments, { sme: 2, large: 1 });
  assert.equal(s.time.before_median, 12);
  assert.equal(s.time.after_median, 0.75);
  assert.equal(s.time.faster_x, 16);
  assert.equal(s.time.faster_share, 100);
  assert.equal(s.scale.productivity.mean, 8.7);
  assert.equal(s.scale.productivity.high_share, 67);
  assert.equal(s.scale.usefulness.dist[9], 1);
  assert.equal(s.reuse_top2, 67);
  assert.equal(s.methods.find((m) => m.id === "visit")!.n, 2);
  assert.equal(hoursLabel(0.75), "45 мин");
  assert.equal(hoursLabel(12), "12 цаг");
  const empty = summarizeSurvey([]);
  assert.equal(empty.time.before_median, null);
  assert.equal(empty.reuse_top2, null);
});

test("testimonials: only consented + featured rows with a comment reach the landing page", async () => {
  const { store, surveys } = mem();
  const limits = createSurveyLimits();
  await handleSurvey({ ...ok, comment: "Цаг их хэмнэлээ", consent: true, display_name: "Анар" }, { ip: "a", store, limits });
  await handleSurvey({ ...ok, comment: "Нууц сэтгэгдэл", consent: false }, { ip: "b", store, limits });
  assert.equal(surveys.length, 2);
  assert.deepEqual((await handleTestimonials(store)).body, { items: [] });
  const pw = "correct-horse-battery";
  const auth = { session: createSession(pw), password: pw, store };
  assert.equal((await handleAdminFeature({ id: 2, featured: true }, auth)).status, 404); // зөвшөөрөөгүй
  assert.equal((await handleAdminFeature({ id: 1, featured: true }, auth)).status, 200);
  const items = (await handleTestimonials(store)).body.items as { comment: string; name: string }[];
  assert.equal(items.length, 1);
  assert.equal(items[0].name, "Анар");
  assert.equal(toTestimonial({ ...surveys[1], featured: true }), null);
  assert.equal((await handleAdminSurvey({ session: null, password: pw, store })).status, 401);
  assert.equal(((await handleAdminSurvey(auth)).body.summary as { n: number }).n, 2);
  assert.equal((await handleTestimonials(null)).status, 200);
});

test("survey: rate limit 3/hour/IP; honeypot is accepted but not stored", async () => {
  const { store, surveys } = mem();
  const limits = createSurveyLimits();
  for (let i = 0; i < 3; i++) assert.equal((await handleSurvey(ok, { ip: "x", store, limits })).status, 200);
  assert.equal((await handleSurvey(ok, { ip: "x", store, limits })).status, 429);
  assert.equal((await handleSurvey({ ...ok, website: "spam" }, { ip: "y", store, limits })).status, 200);
  assert.equal(surveys.length, 3);
  assert.equal((await handleSurvey(ok, { ip: "z", store: null, limits })).status, 503);
});

test("wish: GPS point becomes a khoroo code only — coordinates are never stored", async () => {
  const { store, wishes } = mem();
  const r = await handleWish({ category: "pharmacy", note: "24 цагийн", lat: 47.91, lng: 106.92 }, {
    ip: "a", store, limits: createSurveyLimits(), resolveKhoroo: () => "BZD-11", knownKhoroo: () => true,
  });
  assert.equal(r.status, 200);
  assert.equal(r.body.khoroo, "BZD-11");
  assert.deepEqual(Object.keys(wishes[0]).sort(), ["category", "created_at", "how", "id", "khoroo", "note", "other_text"]);
  assert.equal(wishes[0].how, "gps");
  assert.ok(!JSON.stringify(wishes).includes("47.91"));
});

test("wish: manual khoroo, unknown place, other needs text, validation", async () => {
  const { store, wishes } = mem();
  const o = { ip: "a", store, limits: createSurveyLimits(), resolveKhoroo: () => null, knownKhoroo: (id: string) => id === "SBD-07" };
  assert.equal((await handleWish({ category: "kids", khoroo: "SBD-07" }, o)).status, 200);
  assert.equal(wishes[0].how, "manual");
  assert.deepEqual((await handleWish({ category: "kids", khoroo: "SBD-99" }, o)).body, { error: "no_place" });
  assert.deepEqual((await handleWish({ category: "kids", lat: 1, lng: 1 }, o)).body, { error: "no_place" });
  assert.deepEqual(parseWish({ category: "other", khoroo: "SBD-07" }), { ok: false, error: "missing" });
  assert.deepEqual(parseWish({ category: "spa", khoroo: "SBD-07" }), { ok: false, error: "missing" });
  assert.deepEqual(parseWish({ category: "kids" }), { ok: false, error: "no_place" });
  const other = parseWish({ category: "other", other_text: "Ном ус", khoroo: "SBD-07", lat: 47, lng: 106 });
  assert.ok(other.ok && "value" in other && "khoroo" in other.where);
});

test("wish summary: khoroo × service ranking and aggregate-only CSV", () => {
  const rows = [
    { category: "pharmacy", other_text: null, khoroo: "BZD-11", how: "gps" },
    { category: "pharmacy", other_text: null, khoroo: "BZD-11", how: "manual" },
    { category: "coffee", other_text: null, khoroo: "BZD-11", how: "gps" },
    { category: "other", other_text: "Номын сан", khoroo: "SBD-07", how: "gps" },
  ] as Parameters<typeof summarizeWishes>[0];
  const s = summarizeWishes(rows);
  assert.equal(s.n, 4);
  assert.equal(s.gps_share, 75);
  assert.deepEqual(s.pairs[0], { khoroo: "BZD-11", category: "pharmacy", label: "Эмийн сан", n: 2, khoroo_label: "Баянзүрх 11-р хороо" });
  assert.equal(s.khoroos[0].top, "Эмийн сан");
  const csv = wishesCsv(s);
  assert.match(csv.split("\n")[1], /^Баянзүрх 11-р хороо,BZD-11,Эмийн сан,2$/);
  assert.ok(csv.includes("Бусад: Номын сан"));
});

test("map records: all same-type places survive the 400-record cap", () => {
  const near = Array.from({ length: 10 }, (_, i) => ({ record_id: `r${i}`, category: i >= 7 ? "cafe" : "office" })) as unknown as Parameters<typeof keepSame>[0];
  const kept = keepSame(near, ["cafe"], 3);
  assert.deepEqual(kept.map((p) => p.record_id), ["r0", "r1", "r2", "r7", "r8", "r9"]);
  assert.equal(keepSame(near, [], 3).length, 3);
});
