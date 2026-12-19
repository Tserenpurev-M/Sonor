// 2026-12-15: хэрэглэгчийн санал хүсэлт (нэргүй) + админ хуудас
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { HIDDEN, khorooLabel, maskPersonal, parseFeedback, type FeedbackInput, type FeedbackRow } from "../lib/feedback.ts";
import { createSession, passwordMatches, readCookie, sessionCookie, SESSION_MS, verifySession } from "../lib/adminAuth.ts";
import { createFeedbackLimits, handleAdminList, handleAdminUpdate, handleFeedback, handleLogin } from "../lib/feedbackService.ts";
import { supabaseFeedbackStore, type FeedbackStore } from "../lib/server/feedbackStore.ts";

const PW = "correct-horse-battery";

function memoryStore(fail = false) {
  const rows: FeedbackRow[] = [];
  const store: FeedbackStore = {
    async insert(r: FeedbackInput) {
      if (fail) throw new Error("down");
      rows.push({ ...r, id: rows.length + 1, created_at: new Date().toISOString(), status: "new", resolved_at: null });
    },
    async list({ kind, status }) { return rows.filter((r) => (!kind || r.kind === kind) && (!status || r.status === status)); },
    async setStatus(id, status) {
      const r = rows.find((x) => x.id === id);
      if (!r) return null;
      r.status = status;
      r.resolved_at = status === "done" ? new Date().toISOString() : null;
      return r;
    },
    async remove(id) { const i = rows.findIndex((x) => x.id === id); if (i < 0) return false; rows.splice(i, 1); return true; },
  };
  return { rows, store };
}

test("parse: accepts the three kinds, trims, keeps only allow-listed context (no coordinates)", () => {
  const r = parseFeedback({
    kind: "bug", message: "  Газрын зураг ачаалахгүй байна \n\n\n\n ",
    context: { business: "coffee", khoroo: "BZD-11", mode: "gap", view: "detail", screen: "phone", lat: 47.9, lng: 106.9, ip: "1.2.3.4", extra: "x" },
  });
  assert.ok(r.ok && "value" in r);
  assert.equal(r.value.message, "Газрын зураг ачаалахгүй байна");
  assert.deepEqual(r.value.context, { business: "coffee", khoroo: "BZD-11", mode: "gap", view: "detail", screen: "phone" });
});

test("parse: rejects unknown kind, too short, too long; drops invalid context values", () => {
  assert.deepEqual(parseFeedback({ kind: "spam", message: "сайн байна уу" }), { ok: false, error: "invalid_kind" });
  assert.deepEqual(parseFeedback({ kind: "idea", message: " а " }), { ok: false, error: "too_short" });
  assert.deepEqual(parseFeedback({ kind: "idea", message: "ө".repeat(1001) }), { ok: false, error: "too_long" });
  assert.ok(parseFeedback({ kind: "idea", message: "ө".repeat(1000) }).ok, "1000 Cyrillic characters are allowed");
  assert.deepEqual(parseFeedback(null), { ok: false, error: "invalid" });
  const r = parseFeedback({ kind: "idea", message: "Сайн санаа", context: { business: "<script>", khoroo: "DROP TABLE", mode: "x" } });
  assert.ok(r.ok && "value" in r);
  assert.deepEqual(r.value.context, {});
});

test("parse: e-mails and Mongolian phone numbers are hidden before saving", () => {
  assert.equal(maskPersonal("Над руу bat.bold@gmail.com эсвэл 9911-2233 руу залгаарай"), `Над руу ${HIDDEN} эсвэл ${HIDDEN} руу залгаарай`);
  assert.equal(maskPersonal("+976 88112233"), HIDDEN);
  assert.equal(maskPersonal("88 11 22 33 биш"), "88 11 22 33 биш", "spaced pairs are not 4+4 — left as is");
  assert.equal(maskPersonal("2025 онд 1 км дотор 120 кафе"), "2025 онд 1 км дотор 120 кафе", "ordinary numbers stay");
  assert.equal(maskPersonal("2025-2026 оны тоо"), "2025-2026 оны тоо", "year ranges are not phone numbers");
  const r = parseFeedback({ kind: "idea", message: "утас 99112233" });
  assert.ok(r.ok && "value" in r);
  assert.equal(r.value.message, `утас ${HIDDEN}`);
});

test("parse: honeypot field → reported as ok but flagged as bot", () => {
  assert.deepEqual(parseFeedback({ kind: "idea", message: "buy now", website: "http://spam" }), { ok: true, bot: true });
});

test("submit: stores valid feedback; bots are answered ok but not stored", async () => {
  const { rows, store } = memoryStore();
  const limits = createFeedbackLimits();
  assert.equal((await handleFeedback({ kind: "idea", message: "Түрээсийн үнэ нэмээрэй" }, { ip: "a", store, limits })).status, 200);
  assert.equal((await handleFeedback({ kind: "idea", message: "spam", website: "x" }, { ip: "b", store, limits })).status, 200);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].message, "Түрээсийн үнэ нэмээрэй");
  assert.ok(!("ip" in rows[0]));
});

test("submit: truthful errors — not configured 503, invalid 400, store down 502, 6th in 10 min 429", async () => {
  const limits = createFeedbackLimits();
  assert.equal((await handleFeedback({ kind: "idea", message: "сайн" }, { ip: "a", store: null, limits })).status, 503);
  assert.equal((await handleFeedback({ kind: "idea", message: "" }, { ip: "a", store: memoryStore().store, limits })).status, 400);
  assert.equal((await handleFeedback({ kind: "idea", message: "сайн" }, { ip: "z", store: memoryStore(true).store, limits })).status, 502);
  const { store } = memoryStore();
  for (let i = 0; i < 5; i++) assert.equal((await handleFeedback({ kind: "idea", message: `санал ${i}` }, { ip: "c", store, limits })).status, 200);
  const blocked = await handleFeedback({ kind: "idea", message: "дахиад" }, { ip: "c", store, limits });
  assert.equal(blocked.status, 429);
  assert.ok(Number(blocked.headers?.["retry-after"]) > 0);
  assert.equal((await handleFeedback({ kind: "idea", message: "өөр хүн" }, { ip: "d", store, limits })).status, 200);
});

test("admin auth: password check, signed session that expires, tampering rejected", () => {
  assert.ok(passwordMatches(PW, PW));
  assert.ok(!passwordMatches("wrong", PW));
  assert.ok(!passwordMatches(PW, undefined));
  assert.ok(!passwordMatches("short", "short"), "passwords under 12 characters are refused");
  const t0 = 1_800_000_000_000;
  const tok = createSession(PW, t0);
  assert.ok(verifySession(tok, PW, t0 + 1000));
  assert.ok(!verifySession(tok, PW, t0 + SESSION_MS + 1), "expired");
  assert.ok(!verifySession(tok, "another-password-123", t0 + 1000), "password changed → old sessions invalid");
  const [exp, sig] = tok.split(".");
  assert.ok(!verifySession(`${Number(exp) + 999_999}.${sig}`, PW, t0), "extended expiry with old signature");
  assert.ok(!verifySession(`${exp}.x${sig.slice(1)}`, PW, t0));
  assert.ok(!verifySession(null, PW, t0));
  assert.ok(!sessionCookie(tok, true).includes(PW), "password never goes into the cookie");
  assert.match(sessionCookie(tok, true), /HttpOnly; SameSite=Strict; Max-Age=28800; Secure$/);
  assert.equal(readCookie(`a=1; bairshil_admin=${tok}; b=2`, "bairshil_admin"), tok);
});

test("admin: login rate-limited after 5 wrong tries; list/update require the session", async () => {
  const limits = createFeedbackLimits();
  assert.equal(handleLogin({ password: PW }, { ip: "x", password: undefined, limits }).status, 503);
  for (let i = 0; i < 5; i++) assert.equal(handleLogin({ password: "nope" }, { ip: "x", password: PW, limits }).status, 401);
  assert.equal(handleLogin({ password: PW }, { ip: "x", password: PW, limits }).status, 429);
  for (let i = 0; i < 8; i++) assert.equal(handleLogin({ password: PW }, { ip: "w", password: PW, limits }).status, 200, "correct logins are not counted");
  const ok = handleLogin({ password: PW }, { ip: "y", password: PW, limits });
  assert.equal(ok.status, 200);
  assert.ok(ok.token);

  const { store } = memoryStore();
  await handleFeedback({ kind: "bug", message: "алдаа гарлаа" }, { ip: "u", store, limits });
  await handleFeedback({ kind: "idea", message: "санаа байна" }, { ip: "u", store, limits });

  assert.equal((await handleAdminList(new URLSearchParams(), { session: null, password: PW, store })).status, 401);
  assert.equal((await handleAdminUpdate({ id: 1, status: "done" }, { session: "bad", password: PW, store })).status, 401);

  const auth = { session: ok.token!, password: PW, store };
  const all = await handleAdminList(new URLSearchParams(), auth);
  assert.equal((all.body.rows as FeedbackRow[]).length, 2);
  const bugs = await handleAdminList(new URLSearchParams("kind=bug"), auth);
  assert.deepEqual((bugs.body.rows as FeedbackRow[]).map((r) => r.kind), ["bug"]);

  const done = await handleAdminUpdate({ id: 1, status: "done" }, auth);
  assert.equal(done.status, 200);
  assert.equal((done.body.row as FeedbackRow).status, "done");
  assert.ok((done.body.row as FeedbackRow).resolved_at);
  assert.equal((await handleAdminUpdate({ id: 99, status: "done" }, auth)).status, 404);
  assert.equal((await handleAdminUpdate({ id: 1, status: "deleted" }, auth)).status, 400);
  assert.equal((await handleAdminUpdate({ id: "1; drop", status: "done" }, auth)).status, 400);
});

test("supabase store: right URL, headers and body; new sb_secret keys go only in apikey", async () => {
  const calls: { url: string; init: RequestInit }[] = [];
  const fake = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return new Response(init.method === "POST" ? null : "[]", { status: init.method === "POST" ? 201 : 200 });
  }) as unknown as typeof fetch;
  const s = supabaseFeedbackStore("https://x.supabase.co/", "sb_secret_abc", fake);
  await s.insert({ kind: "idea", message: "сайн", context: {} });
  await s.list({ kind: "bug", status: "new" });
  await s.setStatus(7, "done").catch(() => null);
  assert.equal(calls[0].url, "https://x.supabase.co/rest/v1/feedback");
  const h0 = calls[0].init.headers as Record<string, string>;
  assert.equal(h0.apikey, "sb_secret_abc");
  assert.ok(!("authorization" in h0));
  assert.equal(h0.prefer, "return=minimal");
  assert.match(calls[1].url, /kind=eq\.bug/);
  assert.match(calls[1].url, /status=eq\.new/);
  assert.match(calls[1].url, /order=created_at\.desc/);
  assert.match(calls[2].url, /\?id=eq\.7$/);
  assert.equal(JSON.parse(String(calls[2].init.body)).status, "done");
  const legacy = supabaseFeedbackStore("https://x.supabase.co", "eyJhbGciOi.legacy", fake);
  await legacy.insert({ kind: "idea", message: "сайн", context: {} });
  assert.equal((calls[3].init.headers as Record<string, string>).authorization, "Bearer eyJhbGciOi.legacy");
});

test("admin labels: khoroo id → plain district name", () => {
  assert.equal(khorooLabel("BZD-11"), "Баянзүрх 11-р хороо");
  assert.equal(khorooLabel("SKHD-03"), "Сонгинохайрхан 3-р хороо");
  assert.equal(khorooLabel(undefined), null);
});

test("UI: feedback dialog warns about personal data and sends no coordinates", () => {
  const dlg = readFileSync("components/FeedbackDialog.tsx", "utf8");
  assert.match(dlg, /хувийн мэдээллээ бүү бичээрэй/);
  assert.match(dlg, /Таны яг байршил очихгүй/);
  const ex = readFileSync("components/Explorer.tsx", "utf8");
  const ctxFn = ex.slice(ex.indexOf("const feedbackContext"), ex.indexOf("const header ="));
  assert.ok(ctxFn.length > 0);
  assert.doesNotMatch(ctxFn, /\blat\b|\blng\b|accuracy/);
});

test("admin page is not indexed by search engines", () => {
  assert.match(readFileSync("app/admin/page.tsx", "utf8"), /robots:\s*\{\s*index:\s*false/);
});
