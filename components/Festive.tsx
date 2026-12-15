"use client";

// 2026-12-15: Шинэ жилийн чимэглэл (lib/festive.ts — хугацаа).
// Лого «Сонор» болсон (12-15) — Tsepu-гийн хүсэлтээр тэмдэг дээр шинэ жилийн малгай (SantaHat).
// Зарчим: ажилд саад болохгүй. Цас зөвхөн эхлэх дэлгэцэнд, газрын зураг/жагсаалт дээр хэзээ ч орохгүй;
// дарах товчийг хаахгүй (pointer-events: none); «хөдөлгөөн багасгах» тохиргоотой бол цас огт гарахгүй;
// хэрэглэгч унтраавал санана. Сервер дээр чимэглэлгүй зурж, клиент дээр огноогоор асна (hydration зөрөхгүй).

import { useEffect, useRef, useSyncExternalStore } from "react";
import { FLAKE_KINDS, SNOW_PREF_KEY, isFestive, pickKind, snowCount, type FlakeKind } from "@/lib/festive";

const noop = () => () => {};

/** Одоо баярын хугацаа мөн эсэх (сервер дээр үргэлж false) */
export function useFestive(): boolean {
  return useSyncExternalStore(noop, () => isFestive(new Date()), () => false);
}

function subscribeReducedMotion(cb: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribeReducedMotion, () => window.matchMedia("(prefers-reduced-motion: reduce)").matches, () => true);
}

const PREF_EVENT = "bairshil-snow-pref";
function readSnowOff(): boolean {
  try { return localStorage.getItem(SNOW_PREF_KEY) === "off"; } catch { return false; }
}
function subscribeSnowPref(cb: () => void) {
  window.addEventListener(PREF_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => { window.removeEventListener(PREF_EVENT, cb); window.removeEventListener("storage", cb); };
}
/** [цас асаалттай эсэх, солих] */
export function useSnowPref(): [boolean, () => void] {
  const off = useSyncExternalStore(subscribeSnowPref, readSnowOff, () => false);
  const toggle = () => {
    try {
      if (off) localStorage.removeItem(SNOW_PREF_KEY);
      else localStorage.setItem(SNOW_PREF_KEY, "off");
    } catch { /* хувийн горимд хадгалахгүй байж болно */ }
    window.dispatchEvent(new Event(PREF_EVENT));
  };
  return [!off, toggle];
}

// ── Цас v2 (12-15): гүний давхарга + зөөлөн ирмэгтэй sprite + салхины түлхэлт ──
// Өнгө нь CSS хувьсагчаас (--snow-*, app/globals.css) — .dark класс нэмэгдэхэд өөрөө солигдоно.

interface Flake {
  kind: FlakeKind; x: number; y: number; size: number; vy: number; alpha: number;
  phase: number; sway: number; swayW: number; angle: number; spin: number; tw: number; twSpeed: number;
}
const rand = (a: number, b: number) => a + Math.random() * (b - a);

function makeFlake(w: number, h: number, anywhere: boolean): Flake {
  const kind = pickKind(Math.random());
  const k = FLAKE_KINDS[kind];
  const size = rand(...k.size);
  return {
    kind, size,
    x: rand(0, w),
    y: anywhere ? rand(-20, h) : rand(-40, -10),
    vy: rand(...k.speed),
    alpha: rand(...k.alpha),
    phase: rand(0, Math.PI * 2),
    sway: rand(0.4, 1.1),
    swayW: rand(6, 18) * (0.5 + k.wind / 2),
    angle: rand(0, Math.PI * 2),
    spin: k.spin ? rand(-0.5, 0.5) : 0,
    tw: rand(0, Math.PI * 2),
    twSpeed: rand(2, 4.5),
  };
}

const SPRITE = 64;
function sprite(draw: (c: CanvasRenderingContext2D, r: number) => void): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = cv.height = SPRITE;
  const c = cv.getContext("2d");
  if (c) { c.translate(SPRITE / 2, SPRITE / 2); draw(c, SPRITE / 2); }
  return cv;
}
/** Зөөлөн ирмэгтэй бөөрөнхий ширхэг (core = хатуу төвийн хэмжээ) */
const softDot = (color: string, core: number) => sprite((c, r) => {
  const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, color); g.addColorStop(core, color); g.addColorStop(1, "rgb(255 255 255 / 0)");
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fill();
});
/** Мөчиртэй зургаан салаат болор (dendrite) */
const crystal = (edge: string, core: string, glow: string) => sprite((c, r) => {
  const L = r * 0.84;
  const arms = (width: number, color: string) => {
    c.strokeStyle = color; c.lineWidth = width; c.lineCap = "round"; c.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a);
      c.moveTo(0, 0); c.lineTo(ca * L, sa * L);
      for (const [at, len] of [[0.38, 0.3], [0.62, 0.22], [0.82, 0.12]]) {
        const bx = ca * L * at, by = sa * L * at;
        for (const side of [-1, 1]) {
          const b = a + (side * Math.PI) / 3;
          c.moveTo(bx, by); c.lineTo(bx + Math.cos(b) * L * len, by + Math.sin(b) * L * len);
        }
      }
    }
    c.stroke();
  };
  c.shadowColor = glow; c.shadowBlur = r * 0.2; arms(r * 0.12, edge);
  c.shadowBlur = 0; arms(r * 0.05, core);
  c.fillStyle = core; c.beginPath(); c.arc(0, 0, r * 0.1, 0, Math.PI * 2); c.fill();
});
/** Дөрвөн салаат гялбаа (шинэ жилийн гялтгануур) */
const sparkle = (color: string, glow: string) => sprite((c, r) => {
  const e = r * 0.13, R = r * 0.85;
  c.shadowColor = glow; c.shadowBlur = r * 0.35; c.fillStyle = color; c.beginPath();
  c.moveTo(0, -R); c.quadraticCurveTo(e, -e, R, 0); c.quadraticCurveTo(e, e, 0, R);
  c.quadraticCurveTo(-e, e, -R, 0); c.quadraticCurveTo(-e, -e, 0, -R); c.fill();
});

function readPalette() {
  const cs = getComputedStyle(document.documentElement);
  const v = (n: string, fb: string) => cs.getPropertyValue(n).trim() || fb;
  return {
    far: v("--snow-far", "#93b9e8"), mid: v("--snow-mid", "#a5c5ee"),
    near: v("--snow-near", "#bcd6f5"), crystal: v("--snow-crystal", "#7fb0ea"), crystalCore: v("--snow-crystal-core", "#ffffff"),
    crystalGlow: v("--snow-crystal-glow", "rgb(147 197 253 / 0.8)"), sparkle: v("--snow-sparkle", "#f3b630"), sparkleGlow: v("--snow-sparkle-glow", "rgb(251 191 36 / 0.6)"),
  };
}
function buildSprites(): Record<FlakeKind, HTMLCanvasElement> {
  const p = readPalette();
  return {
    far: softDot(p.far, 0.45),
    mid: softDot(p.mid, 0.55),
    near: softDot(p.near, 0.15),
    crystal: crystal(p.crystal, p.crystalCore, p.crystalGlow),
    sparkle: sparkle(p.sparkle, p.sparkleGlow),
  };
}

/** Бүтэн дэлгэцийн цас — эхлэх дэлгэцийн контентын АРД (бичвэр, картыг хаахгүй), товчлуурыг хаахгүй.
 *  Харилцах цонх (dialog) top layer тул дээр нь гарна. */
export function Snowfall() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let w = 0, h = 0, raf = 0, last = 0, startAt = 0;
    const flakes: Flake[] = [];
    let sprites = buildSprites();
    // салхи: хэдэн секунд тутам зөөлөн түлхэлт, дараа нь намжина
    let wind = 0, windTarget = 0, nextGust = rand(3, 7);

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = snowCount(w, h);
      if (flakes.length > n) flakes.length = n;
      while (flakes.length < n) flakes.push(makeFlake(w, h, last === 0));
    };

    const frame = (t: number) => {
      if (!startAt) startAt = t;
      const dt = last ? Math.min((t - last) / 1000, 0.05) : 0; // таб буцаж ирэхэд үсрэхгүй
      last = t;
      nextGust -= dt;
      if (nextGust <= 0) { windTarget = Math.random() < 0.35 ? 0 : rand(-38, 38); nextGust = rand(4, 9); }
      wind += (windTarget - wind) * Math.min(1, dt * 0.6);
      const fade = Math.min((t - startAt) / 1800, 1);
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i], k = FLAKE_KINDS[f.kind];
        f.y += f.vy * dt;
        f.x += wind * k.wind * dt;
        f.phase += f.sway * dt;
        f.angle += f.spin * dt;
        f.tw += f.twSpeed * dt;
        if (f.y - f.size > h) { flakes[i] = makeFlake(w, h, false); continue; }
        if (f.x < -30) f.x += w + 60; else if (f.x > w + 30) f.x -= w + 60;
        let a = f.alpha * fade;
        if (k.twinkle) a *= 0.5 + 0.5 * Math.sin(f.tw);
        ctx.globalAlpha = Math.max(0, a);
        const x = f.x + Math.sin(f.phase) * f.swayW, half = f.size / 2;
        if (f.spin) {
          ctx.save(); ctx.translate(x, f.y); ctx.rotate(f.angle);
          ctx.drawImage(sprites[f.kind], -half, -half, f.size, f.size);
          ctx.restore();
        } else {
          ctx.drawImage(sprites[f.kind], x - half, f.y - half, f.size, f.size);
        }
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    };
    const play = () => { if (!raf && !document.hidden) { last = 0; raf = requestAnimationFrame(frame); } };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; };
    const onVis = () => (document.hidden ? stop() : play());
    // .dark класс солигдоход өнгөө шинэчилнэ (ирээдүйн dark mode)
    const themeObs = new MutationObserver(() => { sprites = buildSprites(); });
    themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });

    resize();
    play();
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVis);
    return () => { stop(); themeObs.disconnect(); window.removeEventListener("resize", resize); document.removeEventListener("visibilitychange", onVis); };
  }, []);
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-0 h-full w-full" />;
}

/** Шинэ жилийн малгай — Сонорын тэмдгийн оройд хазайж суух. Хүрээ нь тэмдгийн дугуй оройд тааруулж муруй. */
export function SantaHat({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 32" aria-hidden className={`pointer-events-none ${className}`}>
      <defs>
        <linearGradient id="hat-red" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ef4444" />
          <stop offset="1" stopColor="#b91c1c" />
        </linearGradient>
      </defs>
      <path d="M6 25 C7.5 13 15 4.5 26 5 C32 5.3 36 9.5 35.2 15 L31.5 12.8 C27.5 11 24.2 14.5 25.5 24 Z" fill="url(#hat-red)" />
      <path d="M11 13 C14 8.5 19 6.5 24 6.6" stroke="#fecaca" strokeWidth="1.4" fill="none" strokeLinecap="round" opacity="0.6" />
      <path d="M4.5 27 Q15.5 21.5 28.5 24.8" stroke="#e2e8f0" strokeWidth="7.4" fill="none" strokeLinecap="round" />
      <path d="M4.5 27 Q15.5 21.5 28.5 24.8" stroke="#fff" strokeWidth="6" fill="none" strokeLinecap="round" />
      <circle cx="35.2" cy="16" r="3.6" fill="#fff" stroke="#e2e8f0" strokeWidth="0.8" />
    </svg>
  );
}
