import { SantaHat, useFestive } from "./Festive";

export default function Header({ onHome, onSources, onFeedback }: { onHome: () => void; onSources: () => void; onFeedback: () => void }) {
  const festive = useFestive();
  return (
    <header className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-3 md:px-5 py-2.5">
      <button type="button" onClick={onHome} className="flex min-w-0 items-center gap-2 text-left" aria-label="Эхлэл рүү">
        <span className="relative grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-sky-600 text-lg font-black text-white">
          Б
          {festive && <SantaHat className="absolute -right-2.5 -top-2 h-[18px] w-6 rotate-[18deg] animate-pop" />}
        </span>
        <span className="leading-tight">
          <span className="block font-black">Байршил AI</span>
          <span className="hidden sm:block text-xs text-slate-500">Бизнесээ хаана нээхээ олоход тусална</span>
        </span>
      </button>
      <div className="flex shrink-0 items-center gap-1.5">
        <button type="button" onClick={onFeedback} aria-label="Санал хүсэлт илгээх" className="rounded-full px-3 py-1.5 text-xs font-bold text-sky-700 ring-1 ring-sky-300 hover:bg-sky-50">
          💬<span className="hidden sm:inline"> Санал хүсэлт</span>
        </button>
        <button type="button" onClick={onSources} aria-label="Мэдээлэл хаанаас вэ?" className="rounded-full px-3 py-1.5 text-xs font-bold text-slate-600 ring-1 ring-slate-300 hover:bg-slate-50">
          ⓘ Мэдээлэл<span className="hidden sm:inline"> хаанаас вэ?</span>
        </button>
      </div>
    </header>
  );
}
