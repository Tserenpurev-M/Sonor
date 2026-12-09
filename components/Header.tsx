export default function Header({ onHome, onSources }: { onHome: () => void; onSources: () => void }) {
  return (
    <header className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-3 md:px-5 py-2.5">
      <button type="button" onClick={onHome} className="flex items-center gap-2 text-left" aria-label="Эхлэл рүү">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-sky-600 text-lg font-black text-white">Б</span>
        <span className="leading-tight">
          <span className="block font-black">Байршил AI</span>
          <span className="hidden sm:block text-xs text-slate-500">Бизнесээ хаана нээхээ олоход тусална</span>
        </span>
      </button>
      <button type="button" onClick={onSources} className="rounded-full px-3 py-1.5 text-xs font-bold text-slate-600 ring-1 ring-slate-300 hover:bg-slate-50">
        ⓘ <span className="hidden sm:inline">Мэдээлэл хаанаас вэ?</span><span className="sm:hidden">Эх сурвалж</span>
      </button>
    </header>
  );
}
