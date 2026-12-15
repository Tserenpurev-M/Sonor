// Нүүр хуудасны «сонор» газрын зураг: хотын төвийн хорооны хил (хялбаршуулсан SVG зам) +
// бизнес бүрийн АНХНЫ шалгуураар бодсон бодит оноо (Explorer-ийн тооцоолол яг адил).
// Ажиллуулах: npm run hero-map  →  lib/generated/heroMap.json
import { writeFileSync } from "node:fs";
import { ctx, rawBoundaries } from "../tests/helpers.ts";
import { readJson } from "../tests/helpers.ts";
import { buildKhorooFacts, type KhorooModel } from "../lib/khorooFacts.ts";
import { computeFit, khorooFitValues, startWeights } from "../lib/fit.ts";

const TYPES = ["coffee", "restaurant", "retail", "office_service"] as const;
const CORE = new Set(["Баянзүрх", "Сонгинохайрхан", "Баянгол", "Хан-Уул", "Чингэлтэй", "Сүхбаатар"]);
// Харагдах хүрээ: хотын төв (захын том хороод зургаас гадагш тайрагдана)
const BOX = { w: 106.77, e: 107.06, s: 47.865, n: 47.965 };
const LAT0 = (BOX.s + BOX.n) / 2;
const KX = Math.cos((LAT0 * Math.PI) / 180);
const W = 1000;
const SCALE = W / ((BOX.e - BOX.w) * KX);
const H = Math.round((BOX.n - BOX.s) * SCALE);
const px = (lng: number, lat: number): [number, number] => [(lng - BOX.w) * KX * SCALE, (BOX.n - lat) * SCALE];

type Pt = [number, number];
function dp(pts: Pt[], tol: number): Pt[] {
  if (pts.length < 4) return pts;
  let max = 0, idx = 0;
  const [a, b] = [pts[0], pts[pts.length - 1]];
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + b[0] * a[1] - b[1] * a[0]) / len;
    if (d > max) { max = d; idx = i; }
  }
  return max > tol ? [...dp(pts.slice(0, idx + 1), tol).slice(0, -1), ...dp(pts.slice(idx), tol)] : [a, b];
}

const model = readJson<KhorooModel>("data/khoroo_model.json");
const totals: Record<string, Map<string, number | null>> = {};
for (const t of TYPES) {
  const w = startWeights(t);
  totals[t] = new Map(buildKhorooFacts(ctx, model, t).map((f) => [f.id, computeFit(khorooFitValues(f), w).total]));
}

const shapes: { id: string; name: string; d: string; c: [number, number]; s: (number | null)[] }[] = [];
for (const f of rawBoundaries.features as unknown as { properties: { id: string; district: string; khoroo: string; lat: number; lng: number }; geometry: { type: string; coordinates: number[][][][] | number[][][] } }[]) {
  const p = f.properties;
  if (!CORE.has(p.district)) continue;
  const polys = (f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates) as number[][][][];
  let d = "";
  for (const poly of polys) {
    // Хаалттай цагираг: эхний = сүүлийн цэг тул хоёр хагаст хувааж хялбаршуулна
    const all = poly[0].map(([lng, lat]) => px(lng, lat));
    const mid = Math.floor(all.length / 2);
    const ring = [...dp(all.slice(0, mid + 1), 1.1).slice(0, -1), ...dp(all.slice(mid), 1.1).slice(0, -1)];
    if (ring.length < 3) continue;
    d += "M" + ring.map(([x, y]) => `${Math.round(x)} ${Math.round(y)}`).join("L") + "Z";
  }
  const c = px(p.lng, p.lat);
  // хүрээнээс бүрэн гадуурх хороог алгасна
  if (c[0] < -150 || c[0] > W + 150 || c[1] < -150 || c[1] > H + 150) continue;
  shapes.push({ id: p.id, name: `${p.district}, ${p.khoroo}`, d, c: [Math.round(c[0]), Math.round(c[1])], s: TYPES.map((t) => totals[t].get(p.id) ?? null) });
}
const best = TYPES.map((_, i) => shapes.reduce((b, s, j) => ((s.s[i] ?? -1) > (shapes[b].s[i] ?? -1) ? j : b), 0));
// Сонарын эх цэг: Сүхбаатарын талбай
const center = px(106.9176, 47.9185).map(Math.round);
const out = { w: W, h: H, center, types: TYPES, shapes, best };
writeFileSync(new URL("../lib/generated/heroMap.json", import.meta.url), JSON.stringify(out));
console.log(`shapes ${shapes.length}, ${W}x${H}, best:`, best.map((b, i) => `${TYPES[i]}=${shapes[b].name} ${shapes[b].s[i]}`).join(" | "));
