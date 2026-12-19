// Брэнд: «Сонор» (2026-12-15-аас). Лого = public/brand (эх файл: ../logos).
import Image from "next/image";
import pin from "@/public/brand/sonor-pin.png";
import wordmark from "@/public/brand/sonor-wordmark.png";
import wordmarkLight from "@/public/brand/sonor-wordmark-light.png";
import ThemeToggle from "./ThemeToggle";
import { SantaHat, useFestive } from "./Festive";
import { Icon } from "./Icon";

export default function Header({ onHome, onSources, onFeedback, onWish }: { onHome: () => void; onSources: () => void; onFeedback: () => void; onWish: () => void }) {
  const festive = useFestive(); // 12/15–1/10 (UB) — тэмдэгт шинэ жилийн малгай
  return (
    <header className="relative z-10 flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-3 md:px-5 py-2.5">
      <button type="button" onClick={onHome} className="flex min-w-0 items-center gap-2 text-left" aria-label="Сонор — эхлэл рүү">
        <Image src={pin} alt="" priority className="h-9 w-auto shrink-0" />
        <span className="leading-tight">
          <span className="relative block w-fit">
            <Image src={wordmark} alt="Сонор" priority className="block h-[18px] w-auto dark:hidden" />
            <Image src={wordmarkLight} alt="Сонор" priority className="hidden h-[18px] w-auto dark:block" />
            {/* Шинэ жилийн малгай «Р» үсгийн оройд (Tsepu-гийн санаа, 12-15) — тэмдэг цэвэр үлдэнэ */}
            {festive && <SantaHat className="absolute left-[57px] -top-[8px] h-[13.6px] w-[17px] rotate-[14deg] motion-safe:animate-pop" />}
          </span>
          <span className="mt-1 hidden sm:block text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Боломжийг сонордуулъя</span>
        </span>
      </button>
      <div className="flex shrink-0 items-center gap-1.5">
        <button type="button" onClick={onWish} aria-label="Хороондоо дутуу үйлчилгээг хүсэх" title="Танай хороонд юу дутагдаж байна?" className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-orange-700 ring-1 ring-orange-300 hover:bg-orange-50">
          <Icon name="wish" className="h-4 w-4" /><span className="hidden md:inline">Хүсэл үлдээх</span>
        </button>
        <button type="button" onClick={onFeedback} aria-label="Санал хүсэлт илгээх" className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-sky-700 ring-1 ring-sky-300 hover:bg-sky-50">
          <Icon name="chat" className="h-4 w-4" /><span className="hidden sm:inline">Санал хүсэлт</span>
        </button>
        <ThemeToggle />
        <button type="button" onClick={onSources} aria-label="Мэдээлэл хаанаас вэ?" className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-slate-600 ring-1 ring-slate-300 hover:bg-slate-50">
          <Icon name="info" className="h-4 w-4" /><span>Мэдээлэл<span className="hidden sm:inline"> хаанаас вэ?</span></span>
        </button>
      </div>
    </header>
  );
}
