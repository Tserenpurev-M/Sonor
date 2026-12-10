// 2026-12-10 PO шалгалт: эхний 10 хорооны 6 нь Баянголын төвд хэдэн зуун метрт оршдог тул хотын түвшинд
// дугаартай тэмдгүүд давхцаж, 4, 5, 7 харагдахгүй байв. Тэмдгийг дэлгэцийн пикселээр холдуулна.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spreadPins } from "../lib/spreadPins.ts";

const minGap = (ps: { x: number; y: number }[]) => {
  let m = Infinity;
  for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) m = Math.min(m, Math.hypot(ps[i].x - ps[j].x, ps[i].y - ps[j].y));
  return m;
};

test("overlapping pins (even identical points) end up at least the pin size apart", () => {
  const pts = [{ x: 100, y: 100 }, { x: 104, y: 101 }, { x: 100, y: 100 }, { x: 110, y: 98 }, { x: 96, y: 105 }, { x: 102, y: 108 }, { x: 300, y: 300 }];
  const out = spreadPins(pts, 30);
  assert.equal(out.length, pts.length);
  assert.ok(minGap(out) >= 29.5, `min gap ${minGap(out)}`);
});

test("pins that do not overlap stay exactly where they are", () => {
  const pts = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 0, y: 100 }];
  assert.deepEqual(spreadPins(pts, 30), pts);
});

test("spread stays close to the true spot (a small fan, not scattered across the map)", () => {
  const pts = Array.from({ length: 10 }, (_, i) => ({ x: 500 + (i % 3) * 4, y: 400 + Math.floor(i / 3) * 4 }));
  const out = spreadPins(pts, 30);
  for (let i = 0; i < pts.length; i++) assert.ok(Math.hypot(out[i].x - pts[i].x, out[i].y - pts[i].y) < 90, `pin ${i}`);
  assert.deepEqual(spreadPins(pts, 30), out, "deterministic");
});
