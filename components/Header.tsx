// Брэнд: «Сонор» (2026-12-15-аас). Лого = public/brand (эх файл: ../logos).
import Image from "next/image";
import pin from "@/public/brand/sonor-pin.png";
import wordmark from "@/public/brand/sonor-wordmark.png";
import { SantaHat, useFestive } from "./Festive";

export default function Header({ onHome, onSources, onFeedback }: { onHome: () => void; onSources: () => void; onFeedback: () => void }) {
  const festive = useFestive(); // 12/15–1/10 (UB) — тэмдэгт шинэ жилийн малгай
  return (
    <header className="relative z-10 flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-3 md:px-5 py-2.5">
      <button type="button" onClick={onHome} className="flex min-w-0 items-center gap-2 text-left" aria-label="Сонор — эхлэл рүү">
        <span className="relative shrink-0">
          <Image src={pin} alt="" priority className="h-9 w-auto" />
          {festive && <SantaHat className="absolute -left-[3px] -top-[9px] h-[19px] w-[24px] -rotate-12 motion-safe:animate-pop" />}
        </span>
        <span className="leading-tight">
          <Image src={wordmark} alt="Сонор" priority className="block h-[18px] w-auto" />
          <span className="mt-1 hidden sm:block text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Боломжийг сонордуулъя</span>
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
