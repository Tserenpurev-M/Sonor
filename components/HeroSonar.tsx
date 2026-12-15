"use client";

// Нүүр хуудасны «сонор» газрын зураг. Сүхбаатарын талбайгаас долгион тархаж, хүрсэн хороо бүр
// тухайн бизнесийн АНХНЫ шалгуураар бодсон бодит оноогоороо өнгөө авна (lib/generated/heroMap.json,
// npm run hero-map). Дараа нь Сонорын тэмдэг №1 хороон дээр бууна.
// Хөдөлгөөн багасгах тохиргоотой бол долгион, уналтгүй — шууд өнгөтэй, тэмдэг байрандаа.
import Image from "next/image";
import pin from "@/public/brand/sonor-pin.png";
import map from "@/lib/generated/heroMap.json";
import { fitColor } from "@/lib/fit";

export const HERO_TYPES = map.types as readonly string[];

/** Харагдах хэсэг: хотын төвийг томруулж, захын том хороог тайрна (5:3). */
const VIEW_X = 150, VIEW_W = 700, VIEW_Y = 40, VIEW_H = 420;
const SWEEP_S = 1.1; // долгион хамгийн алс хороонд хүрэх хугацаа
const MAX_D = Math.hypot(map.w, map.h) * 0.62;

export default function HeroSonar({ active, cycle, still }: { active: number; cycle: number; still: boolean }) {
  const [cx, cy] = map.center;
  const best = map.shapes[map.best[active]];
  const score = best.s[active];
  // %-ийн байрлал (тайрсан харагдах хэсэгт)
  const left = ((best.c[0] - VIEW_X) / VIEW_W) * 100;
  const top = ((best.c[1] - VIEW_Y) / VIEW_H) * 100;
  return (
    <div className="relative overflow-hidden rounded-3xl bg-slate-100 shadow-[0_20px_60px_-30px_rgba(15,23,42,0.35)] ring-1 ring-slate-200" aria-hidden>
      <svg viewBox={`${VIEW_X} ${VIEW_Y} ${VIEW_W} ${VIEW_H}`} className="block aspect-[5/3] w-full">
        <g key={`${active}-${cycle}`}>
          {map.shapes.map((s) => {
            const d = Math.hypot(s.c[0] - cx, s.c[1] - cy);
            return (
              <path key={s.id} d={s.d} stroke="#fff" strokeWidth={1.4} strokeLinejoin="round"
                className={still ? "" : "animate-khoroo-in"}
                style={{
                  fill: fitColor(s.s[active]),
                  ["--to" as string]: fitColor(s.s[active]),
                  animationDelay: still ? undefined : `${(Math.min(d, MAX_D) / MAX_D) * SWEEP_S}s`,
                  opacity: 0.88,
                }} />
            );
          })}
          <path d={best.d} fill="none" stroke="#ea580c" strokeWidth={4} strokeLinejoin="round"
            className={still ? "" : "animate-best-in"} />
          {!still && [0, 0.35, 0.7].map((delay) => (
            <circle key={delay} cx={cx} cy={cy} r={MAX_D} fill="none" stroke="#f97316" strokeWidth={3}
              className="animate-sonar origin-center [transform-box:fill-box]" style={{ animationDelay: `${delay}s` }} />
          ))}
        </g>
      </svg>
      <div key={`pin-${active}-${cycle}`} className="pointer-events-none absolute flex -translate-x-1/2 -translate-y-full flex-col items-center"
        style={{ left: `${left}%`, top: `${top}%` }}>
        <span className={`mb-1 whitespace-nowrap rounded-full bg-white px-2.5 py-1 text-[11px] font-extrabold text-slate-800 shadow-md ring-1 ring-slate-200 sm:text-xs ${still ? "" : "animate-chip-in"}`}>
          {best.name} <span className="text-emerald-700">{score}/100</span>
        </span>
        <span className={still ? "" : "animate-pin-drop"}>
          <Image src={pin} alt="" className="h-9 w-auto drop-shadow-md sm:h-12" />
        </span>
      </div>
      <p className="absolute bottom-2 left-3 rounded-full bg-white/85 px-2 py-0.5 text-[10px] text-slate-500 sm:text-[11px]">
        Хотын төв. Өнгө нь бодит оноо, анхны шалгуураар
      </p>
    </div>
  );
}
