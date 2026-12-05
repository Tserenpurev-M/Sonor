export default function Header() {
  return (
    <header className="flex items-center justify-between gap-3 bg-slate-900 px-3 md:px-5 py-3 text-white">
      <div className="flex items-center gap-2">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-500 font-black">Б</span>
        <div className="leading-tight">
          <div className="font-extrabold">Байршил AI</div>
          <div className="hidden sm:block text-xs text-slate-300">Бизнесийн байршлын шинжилгээ · Улаанбаатар</div>
        </div>
      </div>
      <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-400/30 text-right">
        Судалгааны хугацаа: ~5 мин <span className="text-slate-400">(өмнө нь 12–23 цаг)</span>
      </span>
    </header>
  );
}
