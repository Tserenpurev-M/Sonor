// 2026-12-19: багийн админ (FEEDBACK_TEAM_PASSWORD) — бүх админы үйлдэл; УСТГАХ зөвхөн үндсэн админ (Tsepu).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { canAdmin, createSession, ownerDenied, sessionRole, SESSION_MS, verifySession } from "../lib/adminAuth.ts";
import { createFeedbackLimits, handleAdminDelete, handleAdminList, handleAdminUpdate, handleLogin, handleWhoAmI } from "../lib/feedbackService.ts";
import { handleAdminDeleteSurvey, handleAdminDeleteWish, handleAdminFeature, handleAdminSurvey, handleAdminWishes } from "../lib/surveyService.ts";
import { handleAiStatus, handleAiToggle } from "../lib/aiAdminService.ts";
import { handleAnalytics } from "../lib/eventsService.ts";
import type { FeedbackRow } from "../lib/feedback.ts";
import type { SurveyRow } from "../lib/survey.ts";
import type { WishRow } from "../lib/wish.ts";
import { supabaseFeedbackStore, type FeedbackStore } from "../lib/server/feedbackStore.ts";
import { supabaseSurveyStore, type SurveyStore } from "../lib/server/surveyStore.ts";
import type { OpsStore } from "../lib/server/opsStore.ts";
import type { EventStore } from "../lib/server/eventStore.ts";

const PW = "correct-horse-battery";
const TPW = "team-admin-password-42";

function stores() {
  const fb = [{ id: 1, kind: "bug", message: "test", status: "new" }, { id: 2, kind: "idea", message: "санаа", status: "new" }] as unknown as FeedbackRow[];
  const sv = [{ id: 1, consent: true, featured: false }, { id: 2, consent: false, featured: false }] as unknown as SurveyRow[];
  const ws = [{ id: 1, category: "coffee" }, { id: 2, category: "bank" }] as unknown as WishRow[];
  const drop = <T extends { id: number }>(a: T[], id: number) => { const i = a.findIndex((x) => x.id === id); if (i < 0) return false; a.splice(i, 1); return true; };
  const feedback: FeedbackStore = {
    async insert() {}, async list() { return fb; },
    async setStatus(id, status) { const r = fb.find((x) => x.id === id); if (!r) return null; r.status = status; return r; },
    async remove(id) { return drop(fb, id); },
  };
  const survey: SurveyStore = {
    async insertSurvey() {}, async listSurveys() { return sv; }, async listFeatured() { return []; },
    async getSurvey(id) { return sv.find((x) => x.id === id) ?? null; }, async setEdit() { return null; },
    async setFeatured(id, featured) { const r = sv.find((x) => x.id === id && x.consent); if (!r) return null; r.featured = featured; return r; },
    async insertWish() {}, async listWishes() { return ws; },
    async deleteSurvey(id) { return drop(sv, id); }, async deleteWish(id) { return drop(ws, id); },
  };
  let ai = true;
  const ops: OpsStore = { async getAiEnabled() { return ai; }, async setAiEnabled(e) { ai = e; }, async insertLog() {}, async listLog() { return []; } };
  const events: EventStore = { async insert() {}, async list() { return []; } };
  return { fb, sv, ws, feedback, survey, ops, events, ai: () => ai };
}

test("team session: own key and prefix; never accepted as the owner; old owner sessions keep working", () => {
  const t0 = 1_800_000_000_000;
  const owner = createSession(PW, t0);
  const team = createSession(TPW, t0, "team");
  assert.match(team, /^team\.\d+\./);
  assert.doesNotMatch(owner, /^team\./, "owner token format unchanged → sessions from before this release stay valid");
  assert.equal(sessionRole(owner, PW, TPW, t0 + 1), "owner");
  assert.equal(sessionRole(team, PW, TPW, t0 + 1), "team");
  assert.ok(verifySession(owner, PW, t0 + 1));
  assert.ok(!verifySession(team, PW, t0 + 1) && !verifySession(team, TPW, t0 + 1), "team token is not an owner session");
  assert.ok(canAdmin(team, PW, TPW, t0 + 1) && canAdmin(owner, PW, TPW, t0 + 1));
  assert.equal(sessionRole(team, PW, TPW, t0 + SESSION_MS + 1), null, "expired");
  assert.equal(sessionRole(team, PW, "changed-team-password", t0 + 1), null, "team password changed → team sessions out");
  assert.equal(sessionRole(owner, PW, "changed-team-password", t0 + 1), "owner", "…owner stays in");
  assert.equal(sessionRole(team, PW, undefined, t0 + 1), null, "team login off until FEEDBACK_TEAM_PASSWORD is set");
  // хувиргах оролдлогууд
  assert.equal(sessionRole(team.slice("team.".length), PW, TPW, t0 + 1), null, "stripping the prefix does not make an owner token");
  assert.equal(sessionRole(createSession(PW, t0, "team"), PW, TPW, t0 + 1), null, "owner password signing a team token is not a team token");
  assert.equal(sessionRole(createSession(TPW, t0), PW, TPW, t0 + 1), null, "team password cannot sign an owner token");
  assert.equal(sessionRole(`team.${team}`, PW, TPW, t0 + 1), null);
});

test("login: owner password → owner, team password → team; wrong tries still limited", () => {
  const limits = createFeedbackLimits();
  const o = handleLogin({ password: PW }, { ip: "a", password: PW, teamPassword: TPW, limits });
  const t = handleLogin({ password: TPW }, { ip: "a", password: PW, teamPassword: TPW, limits });
  assert.deepEqual([o.status, o.body.role, sessionRole(o.token, PW, TPW)], [200, "owner", "owner"]);
  assert.deepEqual([t.status, t.body.role, sessionRole(t.token, PW, TPW)], [200, "team", "team"]);
  assert.equal(handleLogin({ password: TPW }, { ip: "b", password: PW, teamPassword: undefined, limits }).status, 401);
  assert.equal(handleLogin({ password: "short-pass" }, { ip: "b", password: PW, teamPassword: "short-pass", limits }).status, 401, "team password under 12 chars refused");
  for (let i = 0; i < 5; i++) handleLogin({ password: "nope" }, { ip: "c", password: PW, teamPassword: TPW, limits });
  assert.equal(handleLogin({ password: TPW }, { ip: "c", password: PW, teamPassword: TPW, limits }).status, 429);
  assert.deepEqual(handleWhoAmI({ session: t.token!, password: PW, teamPassword: TPW }).body, { role: "team" });
  assert.deepEqual(handleWhoAmI({ session: o.token!, password: PW, teamPassword: TPW }).body, { role: "owner" });
  assert.equal(handleWhoAmI({ session: "forged", password: PW, teamPassword: TPW }).status, 401);
});

test("team admin can do every current admin action", async () => {
  const s = stores();
  const a = { session: createSession(TPW, Date.now(), "team"), password: PW, teamPassword: TPW };
  assert.equal((await handleAdminList(new URLSearchParams(), { ...a, store: s.feedback })).status, 200);
  assert.equal((await handleAdminUpdate({ id: 1, status: "done" }, { ...a, store: s.feedback })).status, 200);
  assert.equal((await handleAdminSurvey({ ...a, store: s.survey })).status, 200);
  assert.equal((await handleAdminFeature({ id: 1, featured: true }, { ...a, store: s.survey })).status, 200);
  assert.equal((await handleAdminWishes({ ...a, store: s.survey })).status, 200);
  assert.equal((await handleAiStatus({ ...a, store: s.ops, keyConfigured: true, env: {} })).status, 200);
  assert.equal((await handleAiToggle({ enabled: false }, { ...a, store: s.ops })).status, 200);
  assert.equal(s.ai(), false);
  assert.equal((await handleAnalytics({ ...a, store: s.events, days: 7 })).status, 200);
});

test("delete: owner only — team gets 403 owner_only, guests 401, nothing removed; owner removes; bad id 400, missing 404", async () => {
  const s = stores();
  const team = { session: createSession(TPW, Date.now(), "team"), password: PW, teamPassword: TPW };
  const owner = { session: createSession(PW), password: PW, teamPassword: TPW };
  const guest = { session: null, password: PW, teamPassword: TPW };
  for (const r of [
    await handleAdminDeleteSurvey({ id: 1 }, { ...team, store: s.survey }),
    await handleAdminDeleteWish({ id: 1 }, { ...team, store: s.survey }),
    await handleAdminDelete({ id: 1 }, { ...team, store: s.feedback }),
  ]) assert.deepEqual([r.status, r.body.error], [403, "owner_only"]);
  assert.equal((await handleAdminDeleteSurvey({ id: 1 }, { ...guest, store: s.survey })).status, 401);
  assert.equal((await handleAdminDeleteWish({ id: 1 }, { ...guest, store: null })).status, 401, "auth checked before store availability");
  assert.equal((await handleAdminDelete({ id: 1 }, { ...team, store: null })).status, 403);
  assert.deepEqual([s.sv.length, s.ws.length, s.fb.length], [2, 2, 2], "nothing removed");

  assert.deepEqual((await handleAdminDeleteSurvey({ id: 1 }, { ...owner, store: s.survey })).body, { ok: true, id: 1 });
  assert.equal((await handleAdminDeleteWish({ id: 2 }, { ...owner, store: s.survey })).status, 200);
  assert.equal((await handleAdminDelete({ id: 1 }, { ...owner, store: s.feedback })).status, 200);
  assert.deepEqual([s.sv.map((r) => r.id), s.ws.map((r) => r.id), s.fb.map((r) => r.id)], [[2], [1], [2]]);
  assert.equal((await handleAdminDeleteSurvey({ id: 1 }, { ...owner, store: s.survey })).status, 404);
  for (const bad of [null, {}, { id: 0 }, { id: -3 }, { id: 1.5 }, { id: "1; drop table" }])
    assert.equal((await handleAdminDeleteWish(bad, { ...owner, store: s.survey })).status, 400);
  assert.equal((await handleAdminDelete({ id: 2 }, { ...owner, store: null })).status, 503);
  assert.equal(ownerDenied(owner.session, PW, TPW), null);
});

test("Supabase deletes: DELETE ?id=eq.N on the right table, returning rows → found/not found", async () => {
  const calls: { url: string; method?: string; prefer?: string }[] = [];
  let reply = "[{\"id\":7}]";
  const fake = (async (url: string, init: RequestInit) => {
    calls.push({ url, method: init.method, prefer: (init.headers as Record<string, string>).prefer });
    return new Response(reply, { status: 200 });
  }) as unknown as typeof fetch;
  const sv = supabaseSurveyStore("https://x.supabase.co/", "sb_secret_abc", fake);
  const fb = supabaseFeedbackStore("https://x.supabase.co", "sb_secret_abc", fake);
  assert.equal(await sv.deleteSurvey(7), true);
  assert.equal(await sv.deleteWish(7.9), true);
  reply = "[]";
  assert.equal(await fb.remove(3), false);
  assert.deepEqual(calls.map((c) => [c.method, c.url, c.prefer]), [
    ["DELETE", "https://x.supabase.co/rest/v1/survey_responses?id=eq.7", "return=representation"],
    ["DELETE", "https://x.supabase.co/rest/v1/wishes?id=eq.7", "return=representation"],
    ["DELETE", "https://x.supabase.co/rest/v1/feedback?id=eq.3", "return=representation"],
  ]);
});

test("routes pass FEEDBACK_TEAM_PASSWORD; DELETE routes exist; UI shows delete only to the owner", () => {
  for (const r of ["ai", "analytics", "feedback", "login", "survey", "wishes"])
    assert.match(readFileSync(`app/api/admin/${r}/route.ts`, "utf8"), /FEEDBACK_TEAM_PASSWORD/, r);
  for (const r of ["feedback", "survey", "wishes"])
    assert.match(readFileSync(`app/api/admin/${r}/route.ts`, "utf8"), /export async function DELETE/, r);
  const ui = readFileSync("components/AdminFeedback.tsx", "utf8");
  assert.match(ui, /canDelete=\{isOwner\}/);
  assert.match(ui, /\{isOwner && <ConfirmDelete/);
  assert.match(ui, /Үндсэн админ/);
  assert.match(readFileSync("components/AdminSurvey.tsx", "utf8"), /\{canDelete && <ConfirmDelete/);
  assert.match(readFileSync("components/AdminWishes.tsx", "utf8"), /\{canDelete && <ConfirmDelete/);
  const code = readFileSync("components/ConfirmDelete.tsx", "utf8").replace(/\/\/.*$/gm, "");
  assert.doesNotMatch(code, /(?<![\w.])(window\.)?(confirm|alert|prompt)\(/, "no browser dialogs");
});
