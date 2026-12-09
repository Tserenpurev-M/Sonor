export default function Header() {
  return (
    <header className="flex items-center justify-between gap-3 bg-slate-900 px-3 md:px-5 py-3 text-white">
      <div className="flex items-center gap-2">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-sky-500 font-black">Б</span>
        <div className="leading-tight">
          <div className="font-extrabold">Байршил AI</div>
          <div className="hidden sm:block text-xs text-slate-300">Байршлын нотолгоонд суурилсан мэдээлэл · Улаанбаатар</div>
        </div>
      </div>
      <span className="md:hidden shrink-0 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-slate-200 ring-1 ring-white/15">
        Оноо = таны шалгуур
      </span>
      <span className="hidden md:block rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-slate-200 ring-1 ring-white/15">
        Оноо = таны сонгосон шалгуур · задаргаатай · шийдвэрийг та гаргана
      </span>
    </header>
  );
}
