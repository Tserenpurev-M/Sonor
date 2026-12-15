"use client";

// 2026-12-15: Шинэ жилийн чимэглэл (lib/festive.ts — хугацаа).
// Зарчим: ажилд саад болохгүй. Цас зөвхөн эхлэх дэлгэцэнд, газрын зураг/жагсаалт дээр хэзээ ч орохгүй;
// дарах товчийг хаахгүй (pointer-events: none); «хөдөлгөөн багасгах» тохиргоотой бол цас огт гарахгүй;
// хэрэглэгч унтраавал санана. Сервер дээр чимэглэлгүй зурж, клиент дээр огноогоор асна (hydration зөрөхгүй).

import { useEffect, useRef, useSyncExternalStore } from "react";
import { SNOW_PREF_KEY, isFestive, snowCount } from "@/lib/festive";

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

interface Flake { x: number; y: number; r: number; vy: number; drift: number; phase: number; a: number; star: boolean; rot: number; vr: number }

function makeFlake(w: number, h: number, anywhere: boolean): Flake {
  const star = Math.random() < 0.16;
  const r = star ? 4 + Math.random() * 3.5 : 1.2 + Math.random() * 2.4;
  return {
    x: Math.random() * w,
    y: anywhere ? Math.random() * h : -10 - Math.random() * 40,
    r,
    vy: 18 + r * 7 + Math.random() * 14, // px/сек — том нь хурдан
    drift: 8 + Math.random() * 16,
    phase: Math.random() * Math.PI * 2,
    a: 0.28 + Math.random() * 0.4,
    star,
    rot: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 0.8,
  };
}

/** Бүтэн дэлгэцийн зөөлөн цас — эхлэх дэлгэцийн контентын АРД (бичвэр, картыг хаахгүй), товчлуурыг хаахгүй. Харилцах цонх (dialog) top layer тул дээр нь гарна. */
export function Snowfall() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let w = 0, h = 0, raf = 0, last = performance.now();
    const start = last;
    let flakes: Flake[] = [];
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = snowCount(w, h);
      if (flakes.length === 0) flakes = Array.from({ length: n }, () => makeFlake(w, h, true));
      else if (flakes.length < n) flakes.push(...Array.from({ length: n - flakes.length }, () => makeFlake(w, h, false)));
      else flakes.length = n;
    };
    resize();
    window.addEventListener("resize", resize);

    const frame = (t: number) => {
      const dt = Math.min((t - last) / 1000, 0.05); // таб буцаж ирэхэд үсрэхгүй
      last = t;
      ctx.clearRect(0, 0, w, h);
      ctx.globalAlpha = 1;
      const fade = Math.min((t - start) / 1500, 1); // эхэндээ зөөлөн гарч ирнэ
      for (const f of flakes) {
        f.y += f.vy * dt;
        f.phase += dt * 0.9;
        f.rot += f.vr * dt;
        const x = f.x + Math.sin(f.phase) * f.drift;
        if (f.y - f.r > h) Object.assign(f, makeFlake(w, h, false));
        ctx.globalAlpha = f.a * fade;
        if (f.star) {
          // зургаан салаат цасан ширхэг
          ctx.strokeStyle = "#60a5fa";
          ctx.lineWidth = 1.2;
          ctx.lineCap = "round";
          ctx.beginPath();
          for (let i = 0; i < 3; i++) {
            const ang = f.rot + (i * Math.PI) / 3;
            const dx = Math.cos(ang) * f.r, dy = Math.sin(ang) * f.r;
            ctx.moveTo(x - dx, f.y - dy);
            ctx.lineTo(x + dx, f.y + dy);
          }
          ctx.stroke();
        } else {
          ctx.fillStyle = "#93c5fd";
          ctx.beginPath();
          ctx.arc(x, f.y, f.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", resize); };
  }, []);
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-0 h-full w-full animate-fade-in" />;
}

/** Логоны булан дахь жижиг шинэ жилийн малгай */
export function SantaHat({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 22" aria-hidden className={`pointer-events-none ${className}`}>
      <path d="M3 16 C5 7 12 2 20 3 C23 3.5 25 6 24.5 9 L22 7.5 C19 6.5 16 9 16 16 Z" fill="#dc2626" />
      <path d="M8 6 C11 4 15 3.5 19 4.2" stroke="#fca5a5" strokeWidth="1.2" fill="none" strokeLinecap="round" opacity="0.7" />
      <rect x="1" y="14.5" width="17" height="5.5" rx="2.75" fill="#fff" stroke="#e2e8f0" strokeWidth="0.8" />
      <circle cx="24.5" cy="9.5" r="3" fill="#fff" stroke="#e2e8f0" strokeWidth="0.8" />
    </svg>
  );
}
