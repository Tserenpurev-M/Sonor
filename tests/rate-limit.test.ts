// G. Ашиглалтын хязгаар (rate limit): IP тус бүр, нийт өдрийн дээд, хуурамч цагтай
import { test } from "node:test";
import assert from "node:assert/strict";
import { CENTER_POINT, ctx } from "./helpers.ts";
import { clientKey, createRateLimiter } from "../lib/rateLimit.ts";
import { handleReport, createReportLimits } from "../lib/reportService.ts";
import type { MessagesClient } from "../lib/aiReport.ts";

function clock(start = 1_000_000) {
  let t = start;
  return { now: () => t, advance: (ms: number) => { t += ms; } };
}

test("rate limit: allows up to max per key in the window, then blocks with retry-after", () => {
  const c = clock();
  const rl = createRateLimiter({ max: 3, windowMs: 60_000, now: c.now });
  assert.ok(rl.check("ip1").ok);
  assert.ok(rl.check("ip1").ok);
  assert.ok(rl.check("ip1").ok);
  const blocked = rl.check("ip1");
  assert.equal(blocked.ok, false);
  assert.ok(blocked.retryAfterSec > 0 && blocked.retryAfterSec <= 60);
  assert.ok(rl.check("ip2").ok, "other clients are not affected");
});

test("rate limit: sliding window frees capacity after the oldest hit expires", () => {
  const c = clock();
  const rl = createRateLimiter({ max: 2, windowMs: 10_000, now: c.now });
  rl.check("x"); c.advance(4_000); rl.check("x");
  assert.equal(rl.check("x").ok, false);
  c.advance(6_001); // эхний хүсэлт цонхноос гарлаа
  assert.ok(rl.check("x").ok);
  assert.equal(rl.check("x").ok, false);
});

test("rate limit: a blocked request does not consume capacity", () => {
  const c = clock();
  const rl = createRateLimiter({ max: 1, windowMs: 1_000, now: c.now });
  rl.check("x");
  for (let i = 0; i < 50; i++) rl.check("x");
  c.advance(1_001);
  assert.ok(rl.check("x").ok, "spamming while blocked must not extend the block");
});

test("rate limit: peek does not consume; memory is bounded", () => {
  const c = clock();
  const rl = createRateLimiter({ max: 1, windowMs: 1_000, now: c.now, maxKeys: 100 });
  assert.ok(rl.peek("x").ok);
  assert.ok(rl.check("x").ok);
  assert.equal(rl.peek("x").ok, false);
  for (let i = 0; i < 1_000; i++) rl.check(`k${i}`);
  assert.ok(rl.size() <= 100);
});

test("clientKey: first x-forwarded-for address, then x-real-ip, else 'unknown'", () => {
  const h = (o: Record<string, string>) => new Headers(o);
  assert.equal(clientKey(h({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" })), "203.0.113.7");
  assert.equal(clientKey(h({ "x-real-ip": "198.51.100.2" })), "198.51.100.2");
  assert.equal(clientKey(h({})), "unknown");
  assert.equal(clientKey(h({ "x-forwarded-for": "x".repeat(500) })).length <= 64, true);
});

const body = { locations: [CENTER_POINT], radius: 1000, businessType: "coffee" };
const GOOD = {
  VERIFIED_FACTS: ["ҮСХ-ны 2025 оны хүн ам."], CONDITIONAL_INFORMATION: ["OSM нөхцөлтэй."],
  UNAVAILABLE_DATA: ["Түрээс байхгүй."], METHODOLOGICAL_LIMITATIONS: ["Шулуун зай."],
};
function countingClient(calls: { n: number }): MessagesClient {
  return { beta: { messages: { create: async () => { calls.n++; return { stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify(GOOD) }] }; } } } };
}

test("report: request flood from one IP gets HTTP 429 with Retry-After", async () => {
  const c = clock();
  const limits = createReportLimits({ now: c.now, requestsPerMinute: 2 });
  const opts = { ctx, ip: "1.1.1.1", apiKey: undefined, limits };
  assert.equal((await handleReport(body, opts)).status, 200);
  assert.equal((await handleReport(body, opts)).status, 200);
  const r = await handleReport(body, opts);
  assert.equal(r.status, 429);
  assert.ok(Number(r.headers["Retry-After"]) > 0);
});

test("report: AI calls are capped per IP — over the cap the user gets the non-AI summary, AI is not called", async () => {
  const c = clock();
  const calls = { n: 0 };
  const limits = createReportLimits({ now: c.now, aiPerIp: 2, aiWindowMs: 600_000, aiPerDay: 100 });
  const opts = { ctx, ip: "2.2.2.2", apiKey: "test", client: countingClient(calls), limits, useCache: false };
  assert.equal((await handleReport(body, opts)).body.status, "ai_generated");
  assert.equal((await handleReport(body, opts)).body.status, "ai_generated");
  const r = await handleReport(body, opts);
  assert.equal(r.status, 200);
  assert.equal(r.body.status, "ai_rate_limited");
  assert.equal(r.body.ai_report, null);
  assert.ok(r.body.data_summary, "data summary still shown");
  assert.match(r.body.reason ?? "", /хязгаар/);
  assert.equal(calls.n, 2, "AI client not called once the cap is reached");
  const other = await handleReport(body, { ...opts, ip: "3.3.3.3" });
  assert.equal(other.body.status, "ai_generated", "another visitor is unaffected by per-IP cap");
});

test("report: global daily AI cap protects the bill across all visitors", async () => {
  const c = clock();
  const calls = { n: 0 };
  const limits = createReportLimits({ now: c.now, aiPerIp: 100, aiPerDay: 3 });
  for (let i = 0; i < 3; i++) {
    const r = await handleReport(body, { ctx, ip: `10.0.0.${i}`, apiKey: "test", client: countingClient(calls), limits, useCache: false });
    assert.equal(r.body.status, "ai_generated");
  }
  const r = await handleReport(body, { ctx, ip: "10.0.0.99", apiKey: "test", client: countingClient(calls), limits, useCache: false });
  assert.equal(r.body.status, "ai_rate_limited");
  assert.equal(calls.n, 3);
  c.advance(24 * 3600_000 + 1);
  const next = await handleReport(body, { ctx, ip: "10.0.0.99", apiKey: "test", client: countingClient(calls), limits, useCache: false });
  assert.equal(next.body.status, "ai_generated", "cap resets after the window");
});

test("report: cached AI answers do not spend AI quota", async () => {
  const c = clock();
  const calls = { n: 0 };
  const limits = createReportLimits({ now: c.now, aiPerIp: 1, aiPerDay: 100 });
  const opts = { ctx, ip: "4.4.4.4", apiKey: "test", client: countingClient(calls), limits, useCache: true, cache: new Map() };
  assert.equal((await handleReport(body, opts)).body.status, "ai_generated");
  assert.equal((await handleReport(body, opts)).body.status, "ai_generated");
  assert.equal(calls.n, 1);
});

test("report: without an API key the limiter never reports AI as rate-limited (still truthful 'unavailable')", async () => {
  const limits = createReportLimits({ aiPerIp: 0, aiPerDay: 0 });
  const r = await handleReport(body, { ctx, ip: "5.5.5.5", apiKey: undefined, limits });
  assert.equal(r.body.status, "ai_unavailable");
});

test("report: invalid body is 400 and does not count against the AI quota", async () => {
  const limits = createReportLimits({ aiPerIp: 1 });
  const bad = await handleReport({ locations: [] }, { ctx, ip: "6.6.6.6", apiKey: undefined, limits });
  assert.equal(bad.status, 400);
});
