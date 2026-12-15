"use client";

// Цайвар / бараан горим. Сонголт хийгээгүй бол утас, компьютерын системийн тохиргоог дагана.
// Анхны будалт: app/layout.tsx-ийн <head> скрипт (анивчихгүй). Газрын зургийн өнгө аль ч горимд ижил.
import { useEffect, useSyncExternalStore } from "react";
import { Icon } from "./Icon";

export const THEME_KEY = "sonor.theme";

function subscribe(cb: () => void) {
  const mo = new MutationObserver(cb);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => mo.disconnect();
}
const isDark = () => document.documentElement.classList.contains("dark");

export default function ThemeToggle() {
  const dark = useSyncExternalStore(subscribe, isDark, () => false);
  // Хэрэглэгч өөрөө сонгоогүй бол системийн өөрчлөлтийг дагана
  useEffect(() => {
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const on = () => { if (!localStorage.getItem(THEME_KEY)) document.documentElement.classList.toggle("dark", mq.matches); };
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  const toggle = () => {
    const next = !isDark();
    document.documentElement.classList.toggle("dark", next);
    try { localStorage.setItem(THEME_KEY, next ? "dark" : "light"); } catch { /* хувийн горимд хадгалахгүй байж болно */ }
  };
  const label = dark ? "Цайвар горим" : "Бараан горим";
  return (
    <button type="button" onClick={toggle} aria-label={label} title={label}
      className="grid h-[30px] w-[30px] place-items-center rounded-full text-slate-600 ring-1 ring-slate-300 hover:bg-slate-50 dark:text-amber-300">
      <Icon name={dark ? "sun" : "moon"} className="h-4 w-4" />
    </button>
  );
}
