"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { scoreAll, type Criteria } from "@/lib/scoring";
import type { KhorooData } from "@/lib/types";
import { getBusinessType } from "@/lib/businessTypes";
import { TIER_COLOR } from "@/lib/format";
import CriteriaForm from "./CriteriaForm";
import RankedList from "./RankedList";
import KhorooDetail from "./KhorooDetail";
import CompareTable from "./CompareTable";
import Header from "./Header";
import DataNotice from "./DataNotice";

// Leaflet нь import хийхэд `window` уншдаг тул зөвхөн хөтөч дээр ачаална
const KhorooMap = dynamic(() => import("./KhorooMap"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full w-full place-items-center bg-slate-100 text-sm text-slate-500 animate-pulse">Газрын зураг ачаалж байна…</div>
  ),
});

const DEFAULT: Criteria = { businessType: "coffee", budget: 4_000_000, areaM2: 60, segment: "office" };
const MAX_COMPARE = 3;

export default function Explorer({ data }: { data: KhorooData }) {
  const [criteria, setCriteria] = useState<Criteria | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [compare, setCompare] = useState<string[]>([]);
  const asideRef = useRef<HTMLElement>(null);
  const [tableVisible, setTableVisible] = useState(false);
  const hasCompare = compare.length > 0;

  // Харьцуулах хүснэгт дэлгэцэнд харагдаж байвал доод товч мөрийг нууна
  useEffect(() => {
    const el = document.getElementById("compare");
    if (!el) return; // хүснэгт алга бол мөр ч харагдахгүй (compareItems хоосон)
    const io = new IntersectionObserver(([e]) => setTableVisible(e.isIntersecting), { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, [hasCompare, criteria]);

  const scored = useMemo(() => (criteria ? scoreAll(data.khoroos, criteria) : []), [data, criteria]);
  const byId = useMemo(() => new Map(scored.map((s) => [s.khoroo.id, s])), [scored]);
  const sel = selected ? byId.get(selected) ?? null : null;

  const select = useCallback((id: string | null) => {
    setSelected(id);
    const el = asideRef.current;
    if (!el) return;
    el.scrollTo({ top: 0, behavior: "smooth" });
    // Утсан дээр (нэг багана) газрын зургийн доор байгаа тул тийш нь гүйлгэнэ
    if (id && window.matchMedia("(max-width: 1023px)").matches) {
      setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    }
  }, []);

  const toggleCompare = (id: string) =>
    setCompare((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length >= MAX_COMPARE ? [...c.slice(1), id] : [...c, id]));

  if (!criteria) {
    return (
      <>
        <Header />
        <main className="flex-1 flex items-start md:items-center justify-center p-4 md:p-8">
          <div className="w-full max-w-xl animate-slide-up">
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">Бизнесээ хаана нээх вэ?</h1>
            <p className="mt-2 text-slate-600">
              4 асуултад хариулаарай. Улаанбаатарын {data.meta.count} хороог таны бизнест хэр тохирохоор нь
              харьцуулж, хамгийн тохиромжтой 10-ыг газрын зураг дээр харуулна.
            </p>
            <div className="mt-6 rounded-2xl bg-white p-5 md:p-6 shadow-sm ring-1 ring-slate-200">
              <CriteriaForm initial={DEFAULT} onSubmit={setCriteria} submitLabel="Тохиромжтой хороог олох" />
            </div>
          </div>
        </main>
      </>
    );
  }

  const bt = getBusinessType(criteria.businessType);
  const compareItems = compare.map((id) => byId.get(id)).filter((x) => x != null);
  return (
    <>
      <Header />
      <div className="border-b border-slate-200 bg-white px-3 md:px-5 py-3">
        <CriteriaForm initial={criteria} onSubmit={setCriteria} compact />
      </div>
      <DataNotice meta={data.meta} />
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_440px] gap-3 p-3 md:p-4 min-h-0 animate-fade-in">
        <section className="h-[55vh] lg:h-[calc(100vh-200px)] min-h-[360px] rounded-2xl overflow-hidden ring-1 ring-slate-200 bg-white">
          <KhorooMap scored={scored} selected={selected} hovered={hovered} onSelect={select} onHover={setHovered} />
        </section>
        <aside ref={asideRef} className="scroll-mt-3 lg:h-[calc(100vh-200px)] lg:overflow-y-auto rounded-2xl bg-white ring-1 ring-slate-200">
          {sel ? (
            <KhorooDetail
              key={sel.khoroo.id}
              s={sel}
              total={scored.length}
              criteria={criteria}
              businessLabel={bt.label}
              inCompare={compare.includes(sel.khoroo.id)}
              onCompare={() => toggleCompare(sel.khoroo.id)}
              onBack={() => select(null)}
            />
          ) : (
            <RankedList
              scored={scored}
              segment={criteria.segment}
              compare={compare}
              hovered={hovered}
              onSelect={select}
              onCompare={toggleCompare}
              onHover={setHovered}
              title={`${bt.icon} ${bt.label} нээхэд хамгийн тохиромжтой 10 хороо`}
            />
          )}
        </aside>
      </main>

      {compareItems.length > 0 && (
        <div id="compare" className="scroll-mt-3">
          <CompareTable
            items={compareItems}
            total={scored.length}
            segment={criteria.segment}
            onRemove={(id) => setCompare((c) => c.filter((x) => x !== id))}
            onOpen={select}
          />
        </div>
      )}

      {/* Харьцуулалтын товч мөр — доор байгаа хүснэгт рүү зөөлөн гүйлгэнэ */}
      {compareItems.length > 0 && !tableVisible && (
        <div className="sticky bottom-3 z-[1100] mx-auto mb-3 flex w-[calc(100%-1.5rem)] max-w-2xl items-center gap-2 rounded-2xl bg-slate-900 p-2 pl-4 text-white shadow-xl animate-slide-up">
          <span className="hidden sm:block text-xs font-bold text-slate-300">Харьцуулах:</span>
          <div className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto">
            {compareItems.map((s) => (
              <span key={s.khoroo.id} className="flex shrink-0 items-center gap-1 rounded-full bg-white/10 py-1 pl-2 pr-1 text-xs font-semibold animate-pop">
                <span className="h-2 w-2 rounded-full" style={{ background: TIER_COLOR[s.tier] }} />
                {s.khoroo.name}
                <button onClick={() => toggleCompare(s.khoroo.id)} aria-label={`${s.khoroo.name} хасах`}
                  className="grid h-5 w-5 place-items-center rounded-full text-slate-300 transition hover:bg-white/20 hover:text-white">✕</button>
              </span>
            ))}
            {compareItems.length < 2 && <span className="self-center text-xs text-slate-400">+ дахиад 1–2 хороо нэмнэ үү</span>}
          </div>
          <button
            onClick={() => document.getElementById("compare")?.scrollIntoView({ behavior: "smooth", block: "start" })}
            className="shrink-0 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-extrabold transition hover:bg-emerald-400 active:scale-95">
            Харьцуулалт үзэх ↓
          </button>
        </div>
      )}
    </>
  );
}
