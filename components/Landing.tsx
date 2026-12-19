"use client";

// Эхлэх дэлгэц: ганц асуулт — «Ямар бизнес нээх гэж байна вэ?». Өөр юу ч харагдахгүй.
import { BUSINESS_TYPES } from "@/lib/businessTypes";
import { useEffect, useState } from "react";
import { Snowfall, useFestive, useReducedMotion, useSnowPref } from "./Festive";
import HeroSonar, { HERO_TYPES } from "./HeroSonar";
import { Icon } from "./Icon";
import Testimonials from "./Testimonials";
import Link from "next/link";

/** Гарчгийн солигдох үг — HERO_TYPES-ийн дараалалтай ижил (coffee, restaurant, retail, office_service). */
const HERO_WORDS = ["Кофе шопоо", "Ресторанаа", "Дэлгүүрээ", "Салоноо"];
const CYCLE_MS = 4600;

const HINT: Record<string, string> = {
  coffee: "Кафе, кофе шоп",
  restaurant: "Ресторан, түргэн хоол",
  retail: "Дэлгүүр, мини маркет",
  office_service: "Оффис, салон, үйлчилгээ",
  other: "Өөр төрлийн бизнес",
};

const STEPS = [
  { n: 1, t: "Бизнесээ сонгоно", d: "Ямар бизнес нээхээ сонгоход л болно." },
  { n: 2, t: "Тохирох газруудыг харна", d: "204 хороог таны шалгуураар 0–100 оноогоор харьцуулна." },
  { n: 3, t: "Түрээсийн зар руу орно", d: "Сонгосон газрынхаа unegui.mn дээрх зарын хайлт руу хөтөлнө." },
];

export default function Landing({ onPick, onWish }: { onPick: (id: string) => void; onWish: () => void }) {
  const festive = useFestive();
  const reduced = useReducedMotion();
  const [snowOn, toggleSnow] = useSnowPref();
  const [active, setActive] = useState(0);
  const [cycle, setCycle] = useState(0);
  const [held, setHeld] = useState(false); // хэрэглэгч карт дээр байвал эргэлтийг зогсооно
  useEffect(() => {
    if (reduced || held) return;
    const t = setInterval(() => { setActive((a) => (a + 1) % HERO_TYPES.length); setCycle((c) => c + 1); }, CYCLE_MS);
    return () => clearInterval(t);
  }, [reduced, held]);
  const hold = (id: string) => {
    const i = HERO_TYPES.indexOf(id);
    if (i < 0) return;
    setHeld(true);
    if (i !== active) { setActive(i); setCycle((c) => c + 1); }
  };
  const word = HERO_WORDS[active];
  return (
    <main className="flex-1 overflow-y-auto bg-gradient-to-b from-sky-50 to-white">
      {festive && snowOn && !reduced && <Snowfall />}
      {festive && !reduced && (
        <button type="button" onClick={toggleSnow} aria-pressed={snowOn} title={snowOn ? "Цас унтраах" : "Цас асаах"}
          className="fixed bottom-4 left-4 z-20 inline-flex h-9 min-w-9 items-center justify-center gap-1 rounded-full bg-white/90 px-2.5 text-sm sm:h-auto sm:px-3 sm:py-1.5 sm:text-xs font-bold text-slate-600 shadow-md ring-1 ring-slate-300 backdrop-blur hover:bg-white animate-fade-in">
          <Icon name="snow" className="h-4 w-4 text-sky-500" /><span className="sr-only sm:not-sr-only">{snowOn ? "Цас унтраах" : "Цас асаах"}</span>
        </button>
      )}
      <div className="relative z-10 mx-auto max-w-6xl px-4 py-8 md:py-12 animate-fade-in">
        <div className="grid items-center gap-8 lg:grid-cols-[1fr_1.15fr] lg:gap-10">
        <div className="text-center lg:text-left">
        <h1 className="text-4xl font-black leading-[1.05] tracking-tight sm:text-5xl md:text-6xl">
          <span className="sr-only">Бизнесээ хаана нээх вэ?</span>
          <span aria-hidden key={`w-${active}-${cycle}`} className="block whitespace-nowrap pb-1">
            {Array.from(word).map((ch, i) => (
              <span key={i} className={`inline-block bg-gradient-to-br from-[#f7a034] to-[#e2533a] bg-clip-text text-transparent ${reduced ? "" : "animate-letter-up"}`}
                style={{ animationDelay: reduced ? undefined : `${i * 32}ms` }}>
                {ch === " " ? "\u00a0" : ch}
              </span>
            ))}
          </span>
          <span aria-hidden className="block">хаана нээх вэ?</span>
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-slate-600 md:text-lg lg:mx-0">
          Сонор Улаанбаатарын 204 хороог таны бизнесийн шалгуураар харьцуулж, тохирох газар болон тэнд байгаа түрээсийн зарыг олоход тусална.
        </p>

        </div>
        <div className="mx-auto w-full max-w-2xl">
          <HeroSonar active={active} cycle={cycle} still={reduced} />
        </div>
        </div>

        <div className="mx-auto max-w-4xl">
        <h2 className="mt-10 text-center text-lg font-extrabold">Бизнесээ сонгоод эхлээрэй</h2>
        <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-5" onMouseLeave={() => setHeld(false)}>
          {BUSINESS_TYPES.map((b) => (
            <button key={b.id} type="button" onClick={() => onPick(b.id)}
              onMouseEnter={() => hold(b.id)} onFocus={() => hold(b.id)} onBlur={() => setHeld(false)}
              className={`group flex flex-col items-center rounded-2xl bg-white p-4 md:p-5 text-center shadow-sm ring-1 ring-slate-200 transition hover:-translate-y-0.5 hover:shadow-md hover:ring-sky-400 active:scale-[0.98] last:col-span-2 md:last:col-span-1 ${HERO_TYPES[active] === b.id ? "ring-2 ring-orange-400 bg-orange-50/40" : ""}`}>
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-orange-50 text-orange-600 ring-1 ring-orange-100 transition group-hover:scale-105 group-hover:bg-orange-100" aria-hidden><Icon name={b.icon} className="h-7 w-7" strokeWidth={1.6} /></span>
              <span className="mt-3 font-extrabold leading-tight">{b.label}</span>
              <span className="mt-0.5 text-xs text-slate-500">{HINT[b.id]}</span>
            </button>
          ))}
        </div>

        <ol className="mt-12 grid gap-3 md:grid-cols-3">
          {STEPS.map((s) => (
            <li key={s.n} className="flex gap-3 rounded-2xl bg-white/70 p-4 ring-1 ring-slate-200">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-sky-600 text-sm font-black text-white">{s.n}</span>
              <span>
                <span className="block font-extrabold">{s.t}</span>
                <span className="block text-sm text-slate-600">{s.d}</span>
              </span>
            </li>
          ))}
        </ol>
        <Testimonials reduced={reduced} />

        <div className="mt-10 grid gap-3 md:grid-cols-2">
          <button type="button" onClick={onWish}
            className="group flex items-center gap-3 rounded-3xl bg-white p-4 text-left shadow-sm ring-1 ring-slate-200 transition hover:-translate-y-0.5 hover:shadow-md hover:ring-orange-300">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-orange-50 text-orange-600 ring-1 ring-orange-100" aria-hidden><Icon name="wish" className="h-6 w-6" /></span>
            <span className="min-w-0 flex-1">
              <span className="block font-extrabold">Танай хороонд юу дутагдаж байна?</span>
              <span className="block text-sm text-slate-600">Эмийн сан, цэцэрлэг, кофе шоп… Хүслээ үлдээгээрэй.</span>
            </span>
            <span className="text-xl text-orange-500 transition group-hover:translate-x-0.5" aria-hidden>→</span>
          </button>
          <Link href="/asuulga"
            className="group flex items-center gap-3 rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200 transition hover:-translate-y-0.5 hover:shadow-md hover:ring-sky-300">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-sky-50 text-sky-700 ring-1 ring-sky-100" aria-hidden><Icon name="clipboard" className="h-6 w-6" /></span>
            <span className="min-w-0 flex-1">
              <span className="block font-extrabold">Сонорыг ашигласан уу?</span>
              <span className="block text-sm text-slate-600">2 минутын асуумж бөглөөд сэтгэгдлээ хуваалцаарай.</span>
            </span>
            <span className="text-xl text-sky-600 transition group-hover:translate-x-0.5" aria-hidden>→</span>
          </Link>
        </div>

        <p className="mt-6 text-center text-xs text-slate-500">
          Мэдээлэл: Үндэсний статистикийн хороо (2025), OpenStreetMap, unegui.mn. Оноо нь таны шалгуурын харьцуулалт — ашгийн баталгаа биш.
        </p>
        <p className="mt-2 text-center text-xs text-slate-500">© 2026 Сонор</p>
        </div>
      </div>
    </main>
  );
}
