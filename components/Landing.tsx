"use client";

// Эхлэх дэлгэц: ганц асуулт — «Ямар бизнес нээх гэж байна вэ?». Өөр юу ч харагдахгүй.
import { BUSINESS_TYPES } from "@/lib/businessTypes";
import { Snowfall, useFestive, useReducedMotion, useSnowPref } from "./Festive";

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

export default function Landing({ onPick }: { onPick: (id: string) => void }) {
  const festive = useFestive();
  const reduced = useReducedMotion();
  const [snowOn, toggleSnow] = useSnowPref();
  return (
    <main className="flex-1 overflow-y-auto bg-gradient-to-b from-sky-50 to-white">
      {festive && snowOn && !reduced && <Snowfall />}
      <div className="relative z-10 mx-auto max-w-4xl px-4 py-10 md:py-16 animate-fade-in">
        {festive && (
          <div className="mb-4 flex flex-wrap items-center justify-center gap-2 animate-fade-in">
            <span className="rounded-full bg-white px-3 py-1 text-xs font-extrabold text-rose-700 shadow-sm ring-1 ring-rose-200">
              🎄 Шинэ оны мэнд хүргэе!
            </span>
            {!reduced && (
              <button type="button" onClick={toggleSnow} aria-pressed={snowOn}
                className="rounded-full bg-white/80 px-3 py-1 text-xs font-bold text-slate-600 ring-1 ring-slate-300 hover:bg-white">
                ❄ {snowOn ? "Цас унтраах" : "Цас асаах"}
              </button>
            )}
          </div>
        )}
        <p className="text-center text-sm font-bold text-sky-700">Улаанбаатарт бизнес нээх газраа олоорой</p>
        <h1 className="mt-2 text-center text-3xl md:text-4xl font-black tracking-tight">Ямар бизнес нээх гэж байна вэ?</h1>
        <p className="mx-auto mt-3 max-w-xl text-center text-slate-600">
          Сонгоход таны бизнест тохирох газруудыг газрын зураг дээр гаргаж, тэнд байгаа түрээсийн зар руу хөтөлнө.
        </p>

        <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-5">
          {BUSINESS_TYPES.map((b) => (
            <button key={b.id} type="button" onClick={() => onPick(b.id)}
              className="group flex flex-col items-center rounded-2xl bg-white p-4 md:p-5 text-center shadow-sm ring-1 ring-slate-200 transition hover:-translate-y-0.5 hover:shadow-md hover:ring-sky-400 active:scale-[0.98] last:col-span-2 md:last:col-span-1">
              <span className="text-4xl transition group-hover:scale-110" aria-hidden>{b.icon}</span>
              <span className="mt-2 font-extrabold leading-tight">{b.label}</span>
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
        <p className="mt-6 text-center text-xs text-slate-500">
          Мэдээлэл: Үндэсний статистикийн хороо (2025), OpenStreetMap, unegui.mn. Оноо нь таны шалгуурын харьцуулалт — ашгийн баталгаа биш.
        </p>
      </div>
    </main>
  );
}
