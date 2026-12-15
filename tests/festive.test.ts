// 2026-12-15: Шинэ жилийн чимэглэлийн хугацаа, цасны тоо
import { test } from "node:test";
import assert from "node:assert/strict";
import { FLAKE_KINDS, isFestive, pickKind, snowCount } from "../lib/festive.ts";

test("festive window is 12/15 – 1/10 in Ulaanbaatar time", () => {
  assert.equal(isFestive(new Date("2026-12-15T00:00:00+08:00")), true);
  assert.equal(isFestive(new Date("2026-12-14T23:59:00+08:00")), false);
  assert.equal(isFestive(new Date("2026-12-26T10:00:00+08:00")), true); // Demo Day
  assert.equal(isFestive(new Date("2026-12-31T23:59:00+08:00")), true);
  assert.equal(isFestive(new Date("2027-01-01T00:00:00+08:00")), true);
  assert.equal(isFestive(new Date("2027-01-10T23:59:00+08:00")), true);
  assert.equal(isFestive(new Date("2027-01-11T00:00:00+08:00")), false);
  assert.equal(isFestive(new Date("2027-07-01T12:00:00+08:00")), false);
  // UTC-д 12/14 боловч UB-д аль хэдийн 12/15
  assert.equal(isFestive(new Date("2026-12-14T17:00:00Z")), true);
  // UTC-д 1/10 боловч UB-д 1/11 болсон
  assert.equal(isFestive(new Date("2027-01-10T17:00:00Z")), false);
});

test("snow count scales with screen and stays light", () => {
  assert.equal(snowCount(320, 568), 40);
  assert.equal(snowCount(390, 844), 40);
  assert.equal(snowCount(1280, 800), 73);
  assert.equal(snowCount(2560, 1440), 110);
});

test("depth layers: mostly small far flakes, few big near/crystal ones", () => {
  const n = 10_000, counts: Record<string, number> = {};
  for (let i = 0; i < n; i++) { const k = pickKind(i / n); counts[k] = (counts[k] ?? 0) + 1; }
  assert.ok(counts.far > counts.mid && counts.mid > counts.crystal && counts.crystal > counts.near);
  assert.equal(pickKind(0), "far");
  assert.equal(pickKind(0.999999), "sparkle");
  // ойр давхарга нь бүдэг (контентыг хаахгүй), салхинд илүү хөдөлнө (parallax)
  assert.ok(FLAKE_KINDS.near.alpha[1] <= 0.3 && FLAKE_KINDS.near.wind > FLAKE_KINDS.far.wind);
});

