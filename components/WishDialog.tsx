"use client";

// «Хүсэл үлдээх» (Tsepu 12-19): «Манай хороонд ийм үйлчилгээ дутуу байна».
// Олон алхам хийлгэхгүйн тулд: үйлчилгээ сонгох → «Байршлаар илгээх» (браузер зөвшөөрөл асууна) — хоёр товшилт.
// Зөвшөөрөхгүй бол хороогоо гараар сонгоно. Сервер зөвхөн хорооны кодыг хадгална, координатыг хаяна.
import { useEffect, useMemo, useRef, useState } from "react";
import { locateOnce, GEO_MESSAGE, type GeoStatus } from "@/lib/geolocate";
import { NOTE_MAX, OTHER_MAX, WISH_CATEGORIES, wishLabel, type WishCategory } from "@/lib/wish";
import { Icon } from "./Icon";

export interface WishKhoroo { id: string; name: string; district: string; khoroo: string }
type Phase = "edit" | "locating" | "sending" | "sent";

const ERROR_TEXT: Record<string, string> = {
  rate_limited: "Та саяхан олон хүсэл илгээсэн байна. Хэсэг хүлээгээд дахин оролдоно уу.",
  unavailable: "Хүсэл хүлээн авах хэсэг түр ажиллахгүй байна. Дараа дахин оролдоно уу.",
  no_place: "Таны байршлыг Улаанбаатарын хороотой тааруулж чадсангүй. Хороогоо доороос сонгоно уу.",
  missing: "Үйлчилгээгээ сонгоно уу (Бусад бол нэрийг нь бичнэ үү).",
  too_long: "Бичвэр хэт урт байна.",
};
const FALLBACK = "Илгээж чадсангүй. Интернэтээ шалгаад дахин оролдоно уу.";

export default function WishDialog({ open, onClose, khoroos }: { open: boolean; onClose: () => void; khoroos: WishKhoroo[] }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [category, setCategory] = useState<WishCategory | null>(null);
  const [other, setOther] = useState("");
  const [note, setNote] = useState("");
  const [manual, setManual] = useState(false);
  const [district, setDistrict] = useState("");
  const [khoroo, setKhoroo] = useState("");
  const [website, setWebsite] = useState("");
  const [phase, setPhase] = useState<Phase>("edit");
  const [error, setError] = useState<string | null>(null);
  const [sentKhoroo, setSentKhoroo] = useState<string | null>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const districts = useMemo(() => [...new Set(khoroos.map((k) => k.district))], [khoroos]);
  const inDistrict = useMemo(() => khoroos.filter((k) => k.district === district)
    .sort((a, b) => parseInt(a.khoroo) - parseInt(b.khoroo)), [khoroos, district]);

  const reset = () => { setCategory(null); setOther(""); setNote(""); setManual(false); setDistrict(""); setKhoroo(""); setPhase("edit"); setSentKhoroo(null); };
  const close = () => { onClose(); if (phase === "sent") reset(); setError(null); };

  const ready = category != null && (category !== "other" || other.trim().length > 0);

  const post = async (where: { lat: number; lng: number } | { khoroo: string }) => {
    setPhase("sending");
    try {
      const r = await fetch("/api/wishes", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ category, other_text: category === "other" ? other : null, note: note.trim() || null, website, ...where }),
      });
      const body = await r.json().catch(() => ({}));
      if (r.ok) { setSentKhoroo(body.khoroo ?? null); setPhase("sent"); return; }
      if (body?.error === "no_place") setManual(true);
      setError(ERROR_TEXT[body?.error] ?? FALLBACK);
    } catch {
      setError(FALLBACK);
    }
    setPhase("edit");
  };

  const sendWithGps = async () => {
    if (!ready) { setError(ERROR_TEXT.missing); return; }
    setError(null);
    setPhase("locating");
    try {
      const fix = await locateOnce();
      await post({ lat: fix.lat, lng: fix.lng });
    } catch (s) {
      const status = (typeof s === "string" ? s : "unavailable") as Exclude<GeoStatus, "idle" | "ok">;
      setManual(true);
      setError(status === "denied"
        ? "Байршлын зөвшөөрөл өгөөгүй тул хороогоо доороос сонгоно уу."
        : `${GEO_MESSAGE[status] ?? GEO_MESSAGE.unavailable}`.replace("Газрын зураг дээр дарж сонгоно уу.", "Хороогоо доороос сонгоно уу.").replace("газрын зураг дээр дарж сонгоно уу.", "хороогоо доороос сонгоно уу."));
      setPhase("edit");
    }
  };

  const sendManual = async () => {
    if (!ready) { setError(ERROR_TEXT.missing); return; }
    if (!khoroo) { setError("Хороогоо сонгоно уу."); return; }
    setError(null);
    await post({ khoroo });
  };

  const label = (id: string | null) => khoroos.find((k) => k.id === id)?.name ?? id;
  const busy = phase === "locating" || phase === "sending";

  return (
    <dialog ref={ref} onClose={close} onClick={(e) => { if (e.target === ref.current) close(); }}
      className="m-auto bg-white w-[min(96vw,560px)] max-h-[92dvh] rounded-3xl p-0 shadow-2xl backdrop:bg-slate-900/50 dark:backdrop:bg-black/60">
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4">
        <div>
          <h2 className="text-lg font-black">Танай хороонд юу дутагдаж байна?</h2>
          <p className="text-xs text-slate-500">Хүслээ үлдээгээрэй — бизнес эрхлэгчид хаана юу хэрэгтэйг харна</p>
        </div>
        <button type="button" onClick={close} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-slate-100 font-bold hover:bg-slate-200" aria-label="Хаах">✕</button>
      </div>

      {phase === "sent" ? (
        <div className="p-6 text-center animate-pop">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-orange-50 text-orange-600 ring-1 ring-orange-100" aria-hidden><Icon name="wish" className="h-7 w-7" /></span>
          <p className="mt-2 text-lg font-black">Баярлалаа!</p>
          <p className="mt-1 text-sm text-slate-600">
            {sentKhoroo ? <><b>{label(sentKhoroo)}</b>-д </> : null}«{category === "other" ? other.trim() : wishLabel(category ?? "")}» хэрэгтэй гэсэн хүсэл тань бүртгэгдлээ.
          </p>
          <div className="mt-5 grid gap-2 sm:grid-cols-2">
            <button type="button" onClick={reset} className="rounded-2xl py-3 font-black text-sky-700 ring-1 ring-sky-300 hover:bg-sky-50">Өөр хүсэл нэмэх</button>
            <button type="button" onClick={close} className="rounded-2xl bg-sky-600 py-3 font-black text-white hover:bg-sky-700 dark:hover:bg-sky-500">Хаах</button>
          </div>
        </div>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); if (manual) sendManual(); else sendWithGps(); }} className="space-y-4 p-5">
          <fieldset>
            <legend className="mb-2 text-sm font-bold">Ямар үйлчилгээ шинээр нээгдвэл гоё вэ?</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {WISH_CATEGORIES.map((c) => (
                <label key={c.id} className={`flex cursor-pointer items-center justify-center rounded-2xl px-2 py-2.5 text-center text-[13px] font-bold leading-tight ring-1 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-sky-500 ${category === c.id ? "bg-[#0369a1] text-white ring-[#0369a1]" : "bg-white text-slate-700 ring-slate-300 hover:bg-slate-50"}`}>
                  <input type="radio" name="wish-category" value={c.id} checked={category === c.id} onChange={() => { setCategory(c.id); setError(null); }} className="sr-only" />
                  {c.label}
                </label>
              ))}
            </div>
            {category === "other" && (
              <input value={other} onChange={(e) => setOther(e.target.value)} maxLength={OTHER_MAX} autoFocus placeholder="Ямар үйлчилгээ вэ?"
                className="mt-2 w-full rounded-2xl border border-slate-300 p-3 text-base outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-200 animate-fade-in" />
            )}
          </fieldset>

          <div>
            <label htmlFor="wish-note" className="mb-1 block text-sm font-bold">Нэмэлт тайлбар <span className="font-normal text-slate-500">(заавал биш)</span></label>
            <textarea id="wish-note" value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={NOTE_MAX}
              placeholder="Жишээ: ойр хавьд 24 цагийн эмийн сан алга"
              className="w-full resize-y rounded-2xl border border-slate-300 p-3 text-base outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-200" />
          </div>

          {manual && (
            <div className="grid gap-2 sm:grid-cols-2 animate-fade-in">
              <label className="text-sm font-bold">Дүүрэг
                <select value={district} onChange={(e) => { setDistrict(e.target.value); setKhoroo(""); }}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-2.5 text-base font-normal">
                  <option value="">Сонгох</option>
                  {districts.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </label>
              <label className="text-sm font-bold">Хороо
                <select value={khoroo} onChange={(e) => setKhoroo(e.target.value)} disabled={!district}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-2.5 text-base font-normal disabled:opacity-50">
                  <option value="">Сонгох</option>
                  {inDistrict.map((k) => <option key={k.id} value={k.id}>{k.khoroo}</option>)}
                </select>
              </label>
            </div>
          )}

          <input type="text" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />

          <p className="rounded-2xl bg-slate-50 p-3 text-xs text-slate-600 ring-1 ring-slate-200">
            Нэргүй. Таны яг байршлыг хадгалахгүй — зөвхөн аль хороо болохыг тэмдэглэнэ. Нэгтгэсэн тоог («энэ хороонд ийм үйлчилгээ хэрэгтэй») бизнес эрхлэгчидтэй хуваалцаж болно.
          </p>

          {error && <p role="alert" className="rounded-2xl bg-amber-50 p-3 text-sm font-bold text-amber-800">{error}</p>}

          {manual ? (
            <button type="submit" disabled={busy || !ready || !khoroo} className="w-full rounded-2xl bg-sky-600 py-3 font-black text-white hover:bg-sky-700 dark:hover:bg-sky-500 disabled:cursor-not-allowed disabled:bg-slate-300">
              {phase === "sending" ? "Илгээж байна…" : "Илгээх"}
            </button>
          ) : (
            <div className="space-y-2">
              <button type="submit" disabled={busy || !ready} className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-sky-600 py-3 font-black text-white hover:bg-sky-700 dark:hover:bg-sky-500 disabled:cursor-not-allowed disabled:bg-slate-300">
                <Icon name="locate" className={`h-5 w-5 ${phase === "locating" ? "animate-pulse" : ""}`} />
                {phase === "locating" ? "Байршил тодорхойлж байна…" : phase === "sending" ? "Илгээж байна…" : "Миний байршлаар илгээх"}
              </button>
              <button type="button" onClick={() => { setManual(true); setError(null); }} className="w-full py-1.5 text-xs font-bold text-sky-700 underline underline-offset-2">
                Хороогоо гараар сонгох
              </button>
            </div>
          )}
        </form>
      )}
    </dialog>
  );
}
