"use client";

// AI тайлбар. AI ажиллахгүй үед mock-ийг AI мэт ХАРУУЛАХГҮЙ — «AI биш» хураангуйг тодорхой шошготой харуулна.
import { useState } from "react";
import { SECTION_KEYS, SECTION_LABELS, type ReportResponse, type ReportSections } from "@/lib/report";
import BrandLoader from "./BrandLoader";
import { Icon } from "./Icon";
import { track } from "@/lib/track";

export interface ReportRequest { locations: { lat: number; lng: number; khorooId: string | null }[]; radius: number; businessType: string | null }

export default function ReportPanel({ request, embedded = false }: { request: ReportRequest | null; embedded?: boolean }) {
  const key = request ? JSON.stringify(request) : null;
  const [state, setState] = useState<{ key: string; loading: boolean; data?: ReportResponse; error?: string } | null>(null);
  const cur = state && state.key === key ? state : null;

  const run = async () => {
    if (!request || !key) return;
    track("ai_report", { business: request.businessType, khoroo: request.locations.at(-1)?.khorooId ?? null });
    setState({ key, loading: true });
    try {
      const r = await fetch("/api/report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(request) });
      const body = await r.json().catch(() => null);
      if (!r.ok) throw new Error(body?.error ?? `HTTP ${r.status}`);
      setState({ key, loading: false, data: body });
    } catch (e) {
      setState({ key, loading: false, error: e instanceof Error ? e.message : "алдаа" });
    }
  };

  return (
    <section className={embedded ? "rounded-2xl bg-violet-50/50 p-3 ring-1 ring-violet-200" : "mx-3 md:mx-4 mb-4 rounded-2xl bg-white p-4 ring-1 ring-slate-200"} aria-label="AI тайлбар">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className={embedded ? "text-sm font-extrabold" : "text-lg font-extrabold"}><Icon name="sparkle" className="mr-1.5 text-violet-600" />AI тайлбар</h2>
          <p className="text-xs text-slate-600">Дээрх мэдээллийг AI энгийн үгээр тайлбарлана. Хүний урсгал, орлого таамаглахгүй.</p>
        </div>
        <button onClick={run} disabled={!request || cur?.loading}
          className="w-full sm:w-auto rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-extrabold text-white dark:text-[#0f172a] transition hover:bg-slate-700 active:scale-95 disabled:opacity-40">
          {cur?.loading ? "Бэлдэж байна…" : request && request.locations.length > 1 ? "Хоёр газрын тайлбар авах" : "Тайлбар авах"}
        </button>
      </div>
      <p className="mt-2 flex gap-1.5 text-[11px] leading-snug text-slate-500" data-ai-data-notice>
        <Icon name="info" className="mt-px h-3 w-3 shrink-0" />
        <span>AI-д зөвхөн сонгосон цэгийн байршил, нийтэд нээлттэй статистик, газрын зургийн мэдээлэл илгээгдэнэ. Хувийн мэдээлэл илгээгдэхгүй. Anthropic энэ өгөгдлийг AI сургахад ашигладаггүй.</span>
      </p>
      {!request && <p className="mt-2 text-sm text-slate-500">Эхлээд газрын зураг дээр байршил сонгоно уу.</p>}
      {cur?.loading && <BrandLoader label="AI тайлбар бэлдэж байна…" size="sm" className="py-6" />}
      {cur?.error && <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">Тайлан авч чадсангүй: {cur.error}</p>}
      {cur?.data && <ReportView data={cur.data} embedded={embedded} />}
    </section>
  );
}

function ReportView({ data, embedded }: { data: ReportResponse; embedded: boolean }) {
  const ai = data.status === "ai_generated" && data.ai_report;
  const sections: ReportSections | null = ai ? data.ai_report : data.data_summary;
  return (
    <div className="mt-3 animate-fade-in" data-report-status={data.status}>
      {ai ? (
        <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-violet-50 px-2.5 py-1 text-xs font-bold text-violet-700 ring-1 ring-violet-200"><Icon name="sparkle" className="h-3.5 w-3.5" />AI бичсэн · эх сурвалжийн жагсаалтыг апп өөрөө нэмэв</div>
      ) : (
        <div className="mb-3 rounded-xl bg-amber-50 p-3 text-sm ring-1 ring-amber-200" role="status">
          <div className="font-extrabold text-amber-900">AI шинжилгээ одоогоор боломжгүй</div>
          <div className="text-amber-900">{data.reason}</div>
          <div className="mt-1.5 inline-flex rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-slate-700 ring-1 ring-slate-300">{data.data_summary_label}</div>
        </div>
      )}
      {data.warnings.map((w) => <p key={w} className="mb-2 flex gap-1.5 text-xs text-amber-800"><Icon name="warning" className="mt-px h-3.5 w-3.5" /><span>{w}</span></p>)}
      {sections && (
        <div className={embedded ? "grid gap-2" : "grid gap-2 md:grid-cols-2"}>
          {SECTION_KEYS.map((k) => (
            <div key={k} className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200" data-section={k}>
              <div className="text-xs font-extrabold">{SECTION_LABELS[k]}</div>
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[13px] leading-snug">
                {sections[k].map((t, i) => <li key={i}>{t}</li>)}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
