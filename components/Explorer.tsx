"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { scoreAll, type Criteria } from "@/lib/scoring";
import type { KhorooData } from "@/lib/types";
import { getBusinessType } from "@/lib/businessTypes";
import CriteriaForm from "./CriteriaForm";
import RankedList from "./RankedList";
import KhorooDetail from "./KhorooDetail";
import CompareTable from "./CompareTable";
import Header from "./Header";
import DataNotice from "./DataNotice";

// Leaflet нь import хийхэд `window` уншдаг тул зөвхөн хөтөч дээр ачаална
const KhorooMap = dynamic(() => import("./KhorooMap"), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-slate-200 rounded-xl" />,
});

const DEFAULT: Criteria = { businessType: "coffee", budget: 4_000_000, areaM2: 60, segment: "office" };

export default function Explorer({ data }: { data: KhorooData }) {
  const [criteria, setCriteria] = useState<Criteria | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [compare, setCompare] = useState<string[]>([]);

  const scored = useMemo(() => (criteria ? scoreAll(data.khoroos, criteria) : []), [data, criteria]);
  const byId = useMemo(() => new Map(scored.map((s) => [s.khoroo.id, s])), [scored]);
  const sel = selected ? byId.get(selected) ?? null : null;

  const toggleCompare = (id: string) =>
    setCompare((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length >= 3 ? [...c.slice(1), id] : [...c, id]));

  if (!criteria) {
    return (
      <>
        <Header />
        <main className="flex-1 flex items-start md:items-center justify-center p-4 md:p-8">
          <div className="w-full max-w-xl">
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">Бизнесээ хаана нээх вэ?</h1>
            <p className="mt-2 text-slate-600">
              Улаанбаатарын {data.meta.count} хороог хүний урсгал, түрээс, өрсөлдөгч, зорилтот бүлгээр нь
              оноолж, хамгийн тохиромжтойг санал болгоно.
            </p>
            <div className="mt-6 rounded-2xl bg-white p-5 md:p-6 shadow-sm ring-1 ring-slate-200">
              <CriteriaForm initial={DEFAULT} onSubmit={(c) => setCriteria(c)} submitLabel="Шинжилгээ хийх" />
            </div>
          </div>
        </main>
      </>
    );
  }

  const bt = getBusinessType(criteria.businessType);
  return (
    <>
      <Header />
      <div className="border-b border-slate-200 bg-white px-3 md:px-5 py-3">
        <CriteriaForm initial={criteria} onSubmit={setCriteria} compact submitLabel="Дахин тооцох" />
      </div>
      <DataNotice meta={data.meta} />
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_420px] gap-3 p-3 md:p-4 min-h-0">
        <section className="h-[55vh] lg:h-[calc(100vh-215px)] min-h-[360px] rounded-xl overflow-hidden ring-1 ring-slate-200 bg-white">
          <KhorooMap scored={scored} selected={selected} onSelect={setSelected} />
        </section>
        <aside className="lg:h-[calc(100vh-215px)] lg:overflow-y-auto rounded-xl bg-white ring-1 ring-slate-200">
          {sel ? (
            <KhorooDetail
              s={sel}
              total={scored.length}
              criteria={criteria}
              businessLabel={bt.label}
              inCompare={compare.includes(sel.khoroo.id)}
              onCompare={() => toggleCompare(sel.khoroo.id)}
              onBack={() => setSelected(null)}
            />
          ) : (
            <RankedList
              scored={scored}
              budget={criteria.budget}
              compare={compare}
              onSelect={setSelected}
              onCompare={toggleCompare}
              title={`${bt.label}: шилдэг 10 хороо`}
            />
          )}
        </aside>
      </main>
      {compare.length > 0 && (
        <CompareTable
          items={compare.map((id) => byId.get(id)!).filter(Boolean)}
          total={scored.length}
          onRemove={(id) => setCompare((c) => c.filter((x) => x !== id))}
          onOpen={setSelected}
        />
      )}
    </>
  );
}
