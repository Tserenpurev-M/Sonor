"use client";
// Нэргүй хэрэглээний бүртгэл (/admin статистик) — lib/analytics.ts. Хувийн мэдээлэл илгээхгүй:
// координат биш хорооны код, ирсэн сайтын бүтэн URL-ийг сервер домэйн болгож тайрна. Алдаа гарвал чимээгүй алгасна.
import type { EventType } from "./analytics";

type Props = { business?: string | null; price_level?: string | null; khoroo?: string | null; via?: string | null };

const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/;
const queue: Record<string, unknown>[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;

function enabled(): boolean {
  if (typeof window === "undefined" || navigator.webdriver) return false;
  // Хөгжүүлэлтийн үед жинхэнэ сан руу бичихгүй (тест: localStorage.sonor_track = "1")
  return !LOCAL.test(location.hostname) || localStorage.getItem("sonor_track") === "1";
}

function sessionId(): string {
  let s = sessionStorage.getItem("sonor_sid");
  if (!s || !/^[0-9a-f]{16}$/.test(s)) {
    s = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");
    sessionStorage.setItem("sonor_sid", s);
  }
  return s;
}

function flush(beacon = false) {
  if (timer) { clearTimeout(timer); timer = null; }
  if (!queue.length) return;
  const body = JSON.stringify({ events: queue.splice(0, 20) });
  if (beacon && navigator.sendBeacon?.("/api/events", new Blob([body], { type: "application/json" }))) return;
  fetch("/api/events", { method: "POST", headers: { "content-type": "application/json" }, body, keepalive: true }).catch(() => {});
}

export function track(event: EventType, props: Props = {}) {
  try {
    if (!enabled()) return;
    queue.push({ session: sessionId(), event, ...props });
    if (queue.length >= 20) flush();
    else timer ??= setTimeout(() => flush(), 1500);
  } catch { /* статистик хэзээ ч сайтыг эвдэхгүй */ }
}

/** Табын анхны нээлтэд нэг удаа. */
export function trackVisit() {
  try {
    if (!enabled() || sessionStorage.getItem("sonor_visit")) return;
    sessionStorage.setItem("sonor_visit", "1");
    track("visit", {});
    queue[queue.length - 1].ref = document.referrer || null;
    queue[queue.length - 1].device = matchMedia("(max-width: 767px)").matches ? "mobile" : "desktop";
    addEventListener("pagehide", () => flush(true));
  } catch { /* алгасна */ }
}
