"use client";

// «Санал хүсэлт» — нэргүй. Хэрэглэгч юу харж байсныг (бизнес, хороо) хамт илгээнэ, яг байршлын цэгийг илгээхгүй.
import { useEffect, useRef, useState } from "react";
import { FEEDBACK_ICONS, FEEDBACK_KINDS, MESSAGE_MAX, MESSAGE_MIN, type FeedbackContext, type FeedbackKind } from "@/lib/feedback";
import { Icon } from "./Icon";

type Phase = "edit" | "sending" | "sent";

const ERROR_TEXT: Record<string, string> = {
  rate_limited: "Та саяхан хэд хэдэн санал илгээсэн байна. Хэсэг хүлээгээд дахин оролдоно уу.",
  unavailable: "Санал хүлээн авах хэсэг түр ажиллахгүй байна. Дараа дахин оролдоно уу.",
  too_short: `Дор хаяж ${MESSAGE_MIN} тэмдэгт бичнэ үү.`,
  too_long: `${MESSAGE_MAX} тэмдэгтээс ихгүй бичнэ үү.`,
};
const FALLBACK_ERROR = "Илгээж чадсангүй. Интернэтээ шалгаад дахин оролдоно уу.";

export default function FeedbackDialog({ open, onClose, context }: { open: boolean; onClose: () => void; context: FeedbackContext }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [kind, setKind] = useState<FeedbackKind>("idea");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState(""); // бот хамгаалалт (хүнд харагдахгүй)
  const [phase, setPhase] = useState<Phase>("edit");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const close = () => {
    onClose();
    if (phase === "sent") { setMessage(""); setKind("idea"); setPhase("edit"); }
    setError(null);
  };

  const length = [...message.trim()].length;
  const canSend = phase === "edit" && length >= MESSAGE_MIN && length <= MESSAGE_MAX;

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSend) return;
    setPhase("sending");
    setError(null);
    try {
      const r = await fetch("/api/feedback", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind, message, context, website }),
      });
      if (r.ok) { setPhase("sent"); return; }
      const body = await r.json().catch(() => ({}));
      setError(ERROR_TEXT[body?.error] ?? FALLBACK_ERROR);
    } catch {
      setError(FALLBACK_ERROR);
    }
    setPhase("edit");
  };

  return (
    <dialog ref={ref} onClose={close} onClick={(e) => { if (e.target === ref.current) close(); }}
      className="m-auto bg-white w-[min(96vw,520px)] max-h-[92dvh] rounded-3xl p-0 shadow-2xl backdrop:bg-slate-900/50 dark:backdrop:bg-black/60">
      <div className="sticky top-0 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4">
        <div>
          <h2 className="text-lg font-black">Санал хүсэлт</h2>
          <p className="text-xs text-slate-500">Таны бичсэнийг баг уншиж, сайтаа сайжруулна</p>
        </div>
        <button type="button" onClick={close} className="grid h-9 w-9 place-items-center rounded-full bg-slate-100 font-bold hover:bg-slate-200" aria-label="Хаах">✕</button>
      </div>

      {phase === "sent" ? (
        <div className="p-6 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-orange-50 text-orange-600 ring-1 ring-orange-100" aria-hidden><Icon name="heart" className="h-7 w-7" /></span>
          <p className="mt-2 text-lg font-black">Баярлалаа!</p>
          <p className="mt-1 text-sm text-slate-600">Таны санал хүрлээ.</p>
          <button type="button" onClick={close} className="mt-5 w-full rounded-2xl bg-sky-600 py-3 font-black text-white hover:bg-sky-700 dark:hover:bg-sky-500">Хаах</button>
        </div>
      ) : (
        <form onSubmit={send} className="space-y-4 p-5">
          <fieldset>
            <legend className="mb-2 text-sm font-bold">Юуны тухай вэ?</legend>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(FEEDBACK_KINDS) as FeedbackKind[]).map((k) => (
                <label key={k} className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-2xl px-2 py-2.5 text-center text-sm font-bold ring-1 transition ${kind === k ? "bg-[#0369a1] text-white ring-[#0369a1]" : "bg-white text-slate-700 ring-slate-300 hover:bg-slate-50"}`}>
                  <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} className="sr-only" />
                  <Icon name={FEEDBACK_ICONS[k]} className="h-4 w-4" />{FEEDBACK_KINDS[k]}
                </label>
              ))}
            </div>
          </fieldset>

          <div>
            <label htmlFor="feedback-message" className="mb-2 block text-sm font-bold">Таны санал</label>
            <textarea id="feedback-message" value={message} onChange={(e) => setMessage(e.target.value)} rows={5} maxLength={MESSAGE_MAX + 50}
              placeholder={kind === "bug" ? "Юу болсон бэ? Аль хэсэгт, юу дарахад?" : kind === "critique" ? "Юу таалагдаагүй вэ?" : "Юу нэмбэл, өөрчилбөл танд хэрэгтэй вэ?"}
              className="w-full resize-y rounded-2xl border border-slate-300 p-3 text-base outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-200" />
            <div className="mt-1 flex justify-between gap-3 text-xs text-slate-500">
              <span>Нэр, утас, имэйл зэрэг хувийн мэдээллээ бүү бичээрэй.</span>
              <span className={length > MESSAGE_MAX ? "font-bold text-red-600" : ""}>{length}/{MESSAGE_MAX}</span>
            </div>
          </div>

          {/* Бот хамгаалалт: хүн харахгүй, бөглөхгүй */}
          <input type="text" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />

          <p className="rounded-2xl bg-slate-50 p-3 text-xs text-slate-600 ring-1 ring-slate-200">
            Нэргүй илгээгдэнэ. Алдааг олоход туслах үүднээс таны сонгосон бизнесийн төрөл, хороо хамт очно. Таны яг байршил очихгүй.
          </p>

          {error && <p role="alert" className="rounded-2xl bg-red-50 p-3 text-sm font-bold text-red-700">{error}</p>}

          <button type="submit" disabled={!canSend} className="w-full rounded-2xl bg-sky-600 py-3 font-black text-white hover:bg-sky-700 dark:hover:bg-sky-500 disabled:cursor-not-allowed disabled:bg-slate-300">
            {phase === "sending" ? "Илгээж байна…" : "Илгээх"}
          </button>
        </form>
      )}
    </dialog>
  );
}
