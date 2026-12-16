// H. AI policy (хичээл #16): зогсоох товч (kill switch), аудит лог, өгөгдлийн мэдэгдэл, CI шалгалт
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { CENTER_POINT, ctx } from "./helpers.ts";
import { createAiSwitch, envAiDisabled, summarizeLog, type AiLogEntry, type AiLogRow } from "../lib/aiOps.ts";
import { createReportLimits, handleReport } from "../lib/reportService.ts";
import { handleAiStatus, handleAiToggle } from "../lib/aiAdminService.ts";
import { createSession } from "../lib/adminAuth.ts";
import { supabaseOpsStore, type OpsStore } from "../lib/server/opsStore.ts";
import type { MessagesClient } from "../lib/aiReport.ts";
import type { ReportResponse } from "../lib/report.ts";

const body = { locations: [CENTER_POINT], radius: 1000, businessType: "coffee" };
const GOOD = {
  VERIFIED_FACTS: ["ҮСХ-ны 2025 оны хүн ам."], CONDITIONAL_INFORMATION: ["OSM нөхцөлтэй."],
  UNAVAILABLE_DATA: ["Түрээс байхгүй."], METHODOLOGICAL_LIMITATIONS: ["Шулуун зай."],
};
function countingClient(calls: { n: number }): MessagesClient {
  return { beta: { messages: { create: async () => { calls.n++; return { stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify(GOOD) }] }; } } } };
}
const on = async () => ({ enabled: true });
const off = async () => ({ enabled: false, source: "admin" as const });

// ── Зогсоох товч ─────────────────────────────────────────────────────────────

test("kill switch: AI_REPORTS_ENABLED=false|0|off|no turns AI off; empty or other values keep it on (default ON)", () => {
  for (const v of ["false", "FALSE", " 0 ", "off", "no"]) assert.equal(envAiDisabled({ AI_REPORTS_ENABLED: v }), true, v);
  for (const v of [undefined, "", "true", "1", "yes"]) assert.equal(envAiDisabled({ AI_REPORTS_ENABLED: v }), false, String(v));
});

test("kill switch: env beats admin; admin false turns off; unknown/failed store fails open; value cached for ttl", async () => {
  assert.deepEqual(await createAiSwitch({ read: async () => true, env: { AI_REPORTS_ENABLED: "false" } })(), { enabled: false, source: "env" });
  assert.deepEqual(await createAiSwitch({ read: async () => false, env: {} })(), { enabled: false, source: "admin" });
  assert.deepEqual(await createAiSwitch({ read: async () => null, env: {} })(), { enabled: true });
  assert.deepEqual(await createAiSwitch({ read: null, env: {} })(), { enabled: true });
  assert.deepEqual(await createAiSwitch({ read: async () => { throw new Error("down"); }, env: {} })(), { enabled: true });

  let t = 0, reads = 0, value = true;
  const sw = createAiSwitch({ read: async () => { reads++; return value; }, ttlMs: 15_000, now: () => t, env: {} });
  await sw(); await sw();
  assert.equal(reads, 1, "second call within ttl uses the cached value");
  value = false; t = 15_000;
  assert.deepEqual(await sw(), { enabled: false, source: "admin" }, "admin change applies after ttl");
  assert.equal(reads, 2);
});

test("kill switch: when off, Claude is NOT called, the non-AI summary is shown, and cached AI answers are withheld", async () => {
  const calls = { n: 0 };
  const cache = new Map<string, ReportResponse>();
  const base = { ctx, ip: "7.7.7.7", apiKey: "test", client: countingClient(calls), limits: createReportLimits(), cache };
  assert.equal((await handleReport(body, { ...base, aiSwitch: on })).body.status, "ai_generated");
  assert.equal(calls.n, 1);
  const r = await handleReport(body, { ...base, aiSwitch: off });
  assert.equal(r.status, 200);
  assert.equal(r.body.status, "ai_unavailable");
  assert.equal(r.body.ai_report, null, "cached AI answer is not served while off");
  assert.ok(r.body.data_summary, "data summary still shown");
  assert.match(r.body.reason ?? "", /унтраасан/);
  assert.equal(calls.n, 1, "Claude not called while off");
  assert.equal(r.log?.status, "ai_disabled");
  const back = await handleReport(body, { ...base, aiSwitch: on });
  assert.equal(back.body.status, "ai_generated", "turning back on restores the Claude explanation");
});

test("kill switch: does not change behaviour when no API key is configured", async () => {
  const r = await handleReport(body, { ctx, ip: "8.8.8.8", apiKey: undefined, limits: createReportLimits(), aiSwitch: off });
  assert.equal(r.body.status, "ai_unavailable");
  assert.equal(r.log?.status, "ai_unavailable");
});

// ── Аудит лог ────────────────────────────────────────────────────────────────

test("audit log: every produced report has a log row with status, counts and timing — never IP, coordinates or AI text", async () => {
  let t = 1000;
  const calls = { n: 0 };
  const cache = new Map<string, ReportResponse>();
  const o = { ctx, ip: "9.9.9.9", apiKey: "test", client: countingClient(calls), limits: createReportLimits(), cache, now: () => (t += 250) };
  const first = await handleReport(body, o);
  const row = first.log as AiLogRow;
  assert.deepEqual(Object.keys(row).sort(), ["business_type", "cached", "duration_ms", "location_count", "model", "radius_m", "reason", "status", "warning_count"]);
  assert.equal(row.status, "ai_generated");
  assert.equal(row.business_type, "coffee");
  assert.equal(row.location_count, 1);
  assert.equal(row.radius_m, 1000);
  assert.equal(row.cached, false);
  assert.ok(row.duration_ms > 0);
  const flat = JSON.stringify(row);
  assert.ok(!flat.includes("9.9.9.9") && !flat.includes(String(CENTER_POINT.lat)) && !flat.includes("ҮСХ-ны"), "no IP, coordinate or AI text");
  assert.equal((await handleReport(body, o)).log?.cached, true);
});

test("audit log: 400 and 429 responses produce no log row", async () => {
  const limits = createReportLimits({ requestsPerMinute: 1 });
  assert.equal((await handleReport({ locations: [] }, { ctx, ip: "a", apiKey: undefined, limits })).log, undefined);
  await handleReport(body, { ctx, ip: "b", apiKey: undefined, limits });
  const flood = await handleReport(body, { ctx, ip: "b", apiKey: undefined, limits });
  assert.equal(flood.status, 429);
  assert.equal(flood.log, undefined);
});

test("audit log: 7-day summary counts by status, cache, warnings and average Claude time", () => {
  const rows = [
    { status: "ai_generated", cached: false, warning_count: 0, duration_ms: 4000 },
    { status: "ai_generated", cached: false, warning_count: 1, duration_ms: 6000 },
    { status: "ai_generated", cached: true, warning_count: 0, duration_ms: 5 },
    { status: "ai_rejected", cached: false, warning_count: 0, duration_ms: 3000 },
    { status: "ai_disabled", cached: false, warning_count: 0, duration_ms: 2 },
  ] as Pick<AiLogEntry, "status" | "cached" | "warning_count" | "duration_ms">[];
  const s = summarizeLog(rows, 7);
  assert.equal(s.total, 5);
  assert.equal(s.by_status.ai_generated, 3);
  assert.equal(s.by_status.ai_rejected, 1);
  assert.equal(s.by_status.ai_disabled, 1);
  assert.equal(s.cached, 1);
  assert.equal(s.with_warnings, 1);
  assert.equal(s.avg_ai_ms, 5000, "only fresh Claude answers count toward the average");
  assert.equal(summarizeLog([], 7).avg_ai_ms, null);
});

// ── Админ ────────────────────────────────────────────────────────────────────

const PW = "correct-horse-battery";
function memStore(init: boolean | null = null): OpsStore & { enabled: boolean | null; rows: AiLogEntry[] } {
  return {
    enabled: init, rows: [],
    async getAiEnabled() { return this.enabled; },
    async setAiEnabled(v) { this.enabled = v; },
    async insertLog(r) { this.rows.unshift({ ...r, id: this.rows.length + 1, created_at: new Date().toISOString() }); },
    async listLog() { return this.rows; },
  };
}

test("admin AI: status and toggle require a valid admin session", async () => {
  const store = memStore();
  assert.equal((await handleAiStatus({ session: null, password: PW, store, keyConfigured: true })).status, 401);
  assert.equal((await handleAiToggle({ enabled: false }, { session: "forged", password: PW, store })).status, 401);
  assert.equal(store.enabled, null, "unauthorized toggle changed nothing");
});

test("admin AI: toggle off → status shows not live; env off overrides; bad body is 400", async () => {
  const store = memStore();
  const session = createSession(PW);
  await store.insertLog({ status: "ai_generated", model: "m", business_type: "coffee", location_count: 1, radius_m: 1000, warning_count: 0, reason: null, cached: false, duration_ms: 4000 });
  let s = await handleAiStatus({ session, password: PW, store, keyConfigured: true, env: {} });
  assert.equal(s.body.live, true);
  assert.equal((s.body.stats as { total: number }).total, 1);
  assert.equal((await handleAiToggle({ enabled: "no" }, { session, password: PW, store })).status, 400);
  assert.equal((await handleAiToggle({ enabled: false }, { session, password: PW, store })).status, 200);
  s = await handleAiStatus({ session, password: PW, store, keyConfigured: true, env: {} });
  assert.equal(s.body.admin_enabled, false);
  assert.equal(s.body.live, false);
  await handleAiToggle({ enabled: true }, { session, password: PW, store });
  s = await handleAiStatus({ session, password: PW, store, keyConfigured: true, env: { AI_REPORTS_ENABLED: "false" } });
  assert.equal(s.body.env_disabled, true);
  assert.equal(s.body.live, false, "env hard switch wins over the admin button");
  assert.equal((await handleAiStatus({ session, password: PW, store: null, keyConfigured: true })).status, 503);
});

test("ops store: Supabase REST calls — switch upsert, log insert, 7-day list", async () => {
  const calls: { url: string; init: RequestInit }[] = [];
  const fake = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return new Response(url.includes("app_settings?key") ? JSON.stringify([{ value: false }]) : "[]", { status: 200 });
  }) as unknown as typeof fetch;
  const s = supabaseOpsStore("https://x.supabase.co/", "sb_secret_abc", fake);
  assert.equal(await s.getAiEnabled(), false);
  await s.setAiEnabled(true);
  await s.insertLog({ status: "ai_generated", model: null, business_type: null, location_count: 1, radius_m: 500, warning_count: 0, reason: null, cached: false, duration_ms: 1 });
  await s.listLog("2026-12-09T00:00:00.000Z");
  assert.equal(calls[0].url, "https://x.supabase.co/rest/v1/app_settings?key=eq.ai_reports_enabled&select=value");
  assert.match(calls[1].url, /app_settings\?on_conflict=key$/);
  assert.match((calls[1].init.headers as Record<string, string>).prefer, /resolution=merge-duplicates/);
  assert.deepEqual(JSON.parse(String(calls[1].init.body)).value, true);
  assert.equal(calls[2].url, "https://x.supabase.co/rest/v1/ai_report_log");
  assert.match(calls[3].url, /created_at=gte\.2026-12-09/);
  assert.equal((calls[0].init.headers as Record<string, string>).apikey, "sb_secret_abc");
});

// ── Өгөгдлийн мэдэгдэл ба CI ─────────────────────────────────────────────────

test("UI: the AI panel tells users what is sent to AI and that it is not used for training", () => {
  const panel = readFileSync("components/ReportPanel.tsx", "utf8");
  assert.match(panel, /Хувийн мэдээлэл илгээгдэхгүй/);
  assert.match(panel, /AI сургахад ашигладаггүй/);
});

test("CI: GitHub workflow runs tests, dependency audit and a secret scanner", () => {
  const p = ".github/workflows/security.yml";
  assert.ok(existsSync(p));
  const wf = readFileSync(p, "utf8");
  assert.match(wf, /npm test/);
  assert.match(wf, /npm audit/);
  assert.match(wf, /gitleaks/);
});
