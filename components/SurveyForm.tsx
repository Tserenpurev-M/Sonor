"use client";

// /asuulga — «Байршил тодорхойлох сайтын хэрэглээний дараах асуумж». Асуултын үг Tsepu-гийнх (өөрчлөхгүй).
// 3, 4-р асуулт 1–10 оноо (Tsepu 12-19). Нэр, албан тушаал зөвхөн «нүүр хуудсанд харуулахыг зөвшөөрнө» үед.
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import pin from "@/public/brand/sonor-pin.png";
import wordmark from "@/public/brand/sonor-wordmark.png";
import wordmarkLight from "@/public/brand/sonor-wordmark-light.png";
import { BUSINESS_TYPES } from "@/lib/businessTypes";
import {
  COMMENT_MAX, METHODS, NAME_MAX, QUESTION_ORDER, ROLE_MAX, SCALE_MAX, SEGMENTS,
  type Method, type Segment,
} from "@/lib/survey";
import ThemeToggle from "./ThemeToggle";
import { Icon } from "./Icon";

type Answers = Partial<Record<"before" | "after" | "reuse", string> & Record<"productivity" | "usefulness", number>>;
type Phase = "edit" | "sending" | "sent";

const ERROR_TEXT: Record<string, string> = {
  missing: "Тэмдэглэгдсэн бүх асуултад хариулна уу.",
  too_long: "Бичвэр хэт урт байна.",
  rate_limited: "Та саяхан асуумж бөглөсөн байна. Хэсэг хүлээгээд дахин оролдоно уу.",
  unavailable: "Асуумж хүлээн авах хэсэг түр ажиллахгүй байна. Дараа дахин оролдоно уу.",
};

const card = "rounded-3xl bg-white p-4 ring-1 ring-slate-200 md:p-5";
const pill = (on: boolean) =>
  `flex cursor-pointer items-center gap-2 rounded-2xl px-3.5 py-3 text-sm font-bold ring-1 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-sky-500 ${on ? "bg-[#0369a1] text-white ring-[#0369a1]" : "bg-white text-slate-700 ring-slate-300 hover:bg-slate-50"}`;

function Num({ n }: { n: number | string }) {
  return <span className="mr-2 inline-grid h-7 w-7 shrink-0 place-items-center rounded-full bg-orange-100 text-sm font-black text-orange-700 align-middle">{n}</span>;
}

export default function SurveyForm() {
  const [segment, setSegment] = useState<Segment | null>(null);
  const [business, setBusiness] = useState<string | null>(null);
  const [methods, setMethods] = useState<Method[]>([]);
  const [ans, setAns] = useState<Answers>({});
  const [comment, setComment] = useState("");
  const [consent, setConsent] = useState(false);
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [website, setWebsite] = useState("");
  const [phase, setPhase] = useState<Phase>("edit");
  const [error, setError] = useState<string | null>(null);

  const required = 1 + QUESTION_ORDER.length;
  const done = (segment ? 1 : 0) + QUESTION_ORDER.filter((q) => ans[q.key] != null).length;
  const canSend = phase === "edit" && done === required && [...comment.trim()].length <= COMMENT_MAX;

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSend) { setError(ERROR_TEXT.missing); return; }
    setPhase("sending");
    setError(null);
    try {
      const r = await fetch("/api/survey", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({
          segment, business, methods, ...ans, comment: comment.trim() || null,
          consent: consent && !!comment.trim(), display_name: consent ? name : null, display_role: consent ? role : null, website,
        }),
      });
      if (r.ok) { setPhase("sent"); window.scrollTo({ top: 0 }); return; }
      const body = await r.json().catch(() => ({}));
      setError(ERROR_TEXT[body?.error] ?? "Илгээж чадсангүй. Интернэтээ шалгаад дахин оролдоно уу.");
    } catch {
      setError("Илгээж чадсангүй. Интернэтээ шалгаад дахин оролдоно уу.");
    }
    setPhase("edit");
  };

  return (
    <div className="min-h-dvh bg-gradient-to-b from-sky-50 to-white">
      <header className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-3 py-2.5 md:px-5">
        <Link href="/" className="flex items-center gap-2" aria-label="Сонор — нүүр хуудас">
          <Image src={pin} alt="" priority className="h-9 w-auto" />
          <Image src={wordmark} alt="Сонор" priority className="block h-[18px] w-auto dark:hidden" />
          <Image src={wordmarkLight} alt="Сонор" priority className="hidden h-[18px] w-auto dark:block" />
        </Link>
        <ThemeToggle />
      </header>

      <main className="mx-auto max-w-2xl px-4 py-6 md:py-10">
        {phase === "sent" ? (
          <div className={`${card} text-center animate-pop`}>
            <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-orange-50 text-orange-600 ring-1 ring-orange-100" aria-hidden><Icon name="heart" className="h-8 w-8" /></span>
            <h1 className="mt-3 text-2xl font-black">Баярлалаа!</h1>
            <p className="mt-1 text-slate-600">Таны хариулт Сонорын багт хүрлээ. Энэ нь сайтыг илүү хэрэгтэй болгоход тусална.</p>
            <Link href="/" className="mt-5 inline-block w-full rounded-2xl bg-sky-600 py-3 font-black text-white hover:bg-sky-700 dark:hover:bg-sky-500">Сонор руу буцах</Link>
          </div>
        ) : (
          <form onSubmit={send} className="space-y-4" noValidate>
            <div className="px-1">
              <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-orange-600">2 минутын асуумж</p>
              <h1 className="mt-1 text-2xl font-black leading-tight md:text-3xl">Байршил тодорхойлох сайтын хэрэглээний дараах асуумж</h1>
              <p className="mt-2 text-sm text-slate-600">Сонорыг ашиглахаас өмнө ба дараа байршил судлахад хэр цаг зарцуулснаа хуваалцаарай. <span className="text-orange-700">*</span> тэмдэгтэй нь заавал.</p>
            </div>

            <div className="sticky top-0 z-10 -mx-1 rounded-2xl bg-white/90 px-3 py-2 ring-1 ring-slate-200 backdrop-blur" aria-live="polite">
              <div className="flex items-center justify-between text-xs font-bold text-slate-600"><span>Хариулсан</span><span className="tabular-nums">{done}/{required}</span></div>
              <div className="mt-1 h-1.5 rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-[#f7a034] to-[#e2533a] transition-all" style={{ width: `${(done / required) * 100}%` }} /></div>
            </div>

            <fieldset className={card}>
              <legend className="sr-only">Та аль нь вэ?</legend>
              <p className="font-extrabold"><Num n="•" />Та аль нь вэ? <span className="text-orange-700">*</span></p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {SEGMENTS.map((s) => (
                  <label key={s.id} className={pill(segment === s.id)}>
                    <input type="radio" name="segment" className="sr-only" checked={segment === s.id} onChange={() => setSegment(s.id)} />
                    <Icon name={s.id === "sme" ? "retail" : "office"} className="h-5 w-5" />{s.label}
                  </label>
                ))}
              </div>
              <p className="mt-4 text-sm font-bold text-slate-700">Ямар чиглэлийн бизнес вэ? <span className="font-normal text-slate-500">(заавал биш)</span></p>
              <div className="mt-2 flex flex-wrap gap-2">
                {BUSINESS_TYPES.map((b) => (
                  <button key={b.id} type="button" aria-pressed={business === b.id} onClick={() => setBusiness(business === b.id ? null : b.id)}
                    className={`rounded-full px-3 py-1.5 text-xs font-bold ring-1 ${business === b.id ? "bg-orange-500 text-white ring-orange-500" : "bg-white text-slate-700 ring-slate-300 hover:bg-slate-50"}`}>{b.label}</button>
                ))}
              </div>
            </fieldset>

            <fieldset className={card}>
              <legend className="sr-only">Өмнө нь байршлын мэдээллийг хэрхэн цуглуулдаг байсан бэ?</legend>
              <p className="font-extrabold"><Num n="•" />Өмнө нь байршлын мэдээллийг хэрхэн цуглуулдаг байсан бэ? <span className="font-normal text-slate-500 text-sm">(олныг сонгож болно)</span></p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {METHODS.map((m) => {
                  const on = methods.includes(m.id);
                  return (
                    <label key={m.id} className={pill(on)}>
                      <input type="checkbox" className="sr-only" checked={on} onChange={() => setMethods(on ? methods.filter((x) => x !== m.id) : [...methods, m.id])} />
                      <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-md ring-1 ${on ? "bg-white text-[#0369a1] ring-white" : "ring-slate-400"}`} aria-hidden>{on ? "✓" : ""}</span>
                      <span className="leading-snug">{m.label}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {QUESTION_ORDER.map((q) => (
              <fieldset key={q.key} className={card}>
                <legend className="sr-only">{q.n}. {q.text}</legend>
                <p className="font-extrabold leading-snug"><Num n={q.n} />{q.text} <span className="text-orange-700">*</span></p>
                {"options" in q ? (
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {q.options.map((o) => (
                      <label key={o.id} className={pill(ans[q.key] === o.id)}>
                        <input type="radio" name={q.key} className="sr-only" checked={ans[q.key] === o.id} onChange={() => setAns({ ...ans, [q.key]: o.id })} />
                        {(q.key === "before" || q.key === "after") && <Icon name="clock" className="h-4 w-4 shrink-0 opacity-70" />}{o.label}
                      </label>
                    ))}
                  </div>
                ) : (
                  <div className="mt-3">
                    <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10" role="radiogroup" aria-label={`${q.n}-р асуулт, 1–${SCALE_MAX} оноо`}>
                      {Array.from({ length: SCALE_MAX }, (_, i) => i + 1).map((v) => {
                        const on = ans[q.key] === v;
                        return (
                          <label key={v} className={`grid h-11 cursor-pointer place-items-center rounded-xl text-base font-black tabular-nums ring-1 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-sky-500 ${on ? "bg-gradient-to-br from-[#f7a034] to-[#e2533a] text-white ring-transparent scale-105" : "bg-white text-slate-700 ring-slate-300 hover:bg-orange-50"}`}>
                            <input type="radio" name={q.key} className="sr-only" checked={on} onChange={() => setAns({ ...ans, [q.key]: v })} aria-label={`${v} оноо`} />
                            {v}
                          </label>
                        );
                      })}
                    </div>
                    <div className="mt-1.5 flex justify-between text-[11px] font-semibold text-slate-500"><span>1 — {q.low}</span><span>{SCALE_MAX} — {q.high}</span></div>
                  </div>
                )}
              </fieldset>
            ))}

            <div className={card}>
              <label htmlFor="survey-comment" className="font-extrabold"><Num n="•" />Сонорын талаарх таны сэтгэгдэл <span className="font-normal text-slate-500 text-sm">(заавал биш)</span></label>
              <textarea id="survey-comment" value={comment} onChange={(e) => setComment(e.target.value)} rows={4} maxLength={COMMENT_MAX + 50}
                placeholder="Жишээ нь: юу хамгийн хэрэгтэй байсан, юуг сайжруулбал зүгээр вэ?"
                className="mt-3 w-full resize-y rounded-2xl border border-slate-300 p-3 text-base outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-200" />
              <div className="mt-1 text-right text-xs text-slate-500"><span className={[...comment.trim()].length > COMMENT_MAX ? "font-bold text-red-600" : ""}>{[...comment.trim()].length}/{COMMENT_MAX}</span></div>

              <label className={`mt-2 flex items-start gap-2.5 rounded-2xl p-3 text-sm ring-1 ${comment.trim() ? "cursor-pointer bg-orange-50/60 ring-orange-200" : "cursor-not-allowed bg-slate-50 text-slate-400 ring-slate-200"}`}>
                <input type="checkbox" disabled={!comment.trim()} checked={consent && !!comment.trim()} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-4 w-4 accent-orange-600" />
                <span><b>Сэтгэгдлийг маань Сонорын нүүр хуудсанд харуулахыг зөвшөөрч байна.</b> <span className="block text-xs text-slate-500">Баг шалгаж байж нийтэлнэ. Хүссэн үедээ хасуулж болно.</span></span>
              </label>
              {consent && comment.trim() && (
                <div className="mt-3 grid gap-2 sm:grid-cols-2 animate-fade-in">
                  <label className="text-sm font-bold">Нэр <span className="font-normal text-slate-500">(заавал биш)</span>
                    <input value={name} onChange={(e) => setName(e.target.value)} maxLength={NAME_MAX} placeholder="Жишээ: Б. Анар" autoComplete="name"
                      className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-base font-normal outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-200" />
                  </label>
                  <label className="text-sm font-bold">Албан тушаал, байгууллага <span className="font-normal text-slate-500">(заавал биш)</span>
                    <input value={role} onChange={(e) => setRole(e.target.value)} maxLength={ROLE_MAX} placeholder="Жишээ: Кофе шопын эзэн"
                      className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 text-base font-normal outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-200" />
                  </label>
                </div>
              )}
            </div>

            <input type="text" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />

            <p className="px-1 text-xs text-slate-500">Имэйл, утас, IP, байршил хадгалахгүй. Нэр зөвхөн та нүүр хуудсанд харуулахыг зөвшөөрсөн үед хадгалагдана.</p>
            {error && <p role="alert" className="rounded-2xl bg-red-50 p-3 text-sm font-bold text-red-700">{error}</p>}
            <button type="submit" disabled={phase === "sending"} className={`w-full rounded-2xl py-3.5 text-lg font-black text-white transition ${canSend ? "bg-sky-600 hover:bg-sky-700 dark:hover:bg-sky-500" : "bg-slate-300"}`}>
              {phase === "sending" ? "Илгээж байна…" : done === required ? "Илгээх" : `Илгээх (${required - done} асуулт үлдсэн)`}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
