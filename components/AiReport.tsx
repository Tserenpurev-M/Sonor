"use client";

import { useEffect, useState } from "react";
import type { Criteria } from "@/lib/scoring";
import type { ReportResponse } from "@/lib/report";

const SECTIONS = [
  { key: "strengths", label: "Давуу тал", c: "border-emerald-300 bg-emerald-50" },
  { key: "weaknesses", label: "Сул тал", c: "border-red-300 bg-red-50" },
  { key: "opportunities", label: "Боломж", c: "border-sky-300 bg-sky-50" },
  { key: "threats", label: "Эрсдэл", c: "border-amber-300 bg-amber-50" },
] as const;

export default function AiReport({ khorooId, criteria }: { khorooId: string; criteria: Criteria }) {
  const [state, setState] = useState<{ key: string; data?: ReportResponse; error?: string } | null>(null);
  const key = JSON.stringify({ khorooId, criteria });

  useEffect(() => {
    const ctrl = new AbortController();
    fetch("/api/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ khorooId, criteria }),
      signal: ctrl.signal,
    })
      .then(async (r) => (r.ok ? setState({ key, data: await r.json() }) : setState({ key, error: `Алдаа ${r.status}` })))
      .catch((e) => { if (e.name !== "AbortError") setState({ key, error: "Сүлжээний алдаа" }); });
    return () => ctrl.abort();
  }, [key, khorooId, criteria]);

  const loading = !state || state.key !== key;
  return (
    <section className="mt-5">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-extrabold">AI тайлан</h3>
        {!loading && state.data && (
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${state.data.source === "ai" ? "bg-violet-50 text-violet-700 ring-violet-200" : "bg-slate-100 text-slate-600 ring-slate-200"}`}>
            {state.data.source === "ai" ? "Claude Sonnet 5.5" : `Загвар тайлан · ${state.data.reason}`}
          </span>
        )}
      </div>
      <p className="text-[11px] text-slate-500">Оноог код тооцсон; AI зөвхөн дээрх өгөгдлийг тайлбарлана, шинэ тоо зохиохгүй.</p>

      {loading && (
        <div className="mt-2 space-y-2" aria-busy>
          {[0, 1, 2, 3].map((i) => <div key={i} className="h-14 animate-pulse rounded-lg bg-slate-100" />)}
          <p className="text-xs text-slate-500">AI тайлан бичиж байна…</p>
        </div>
      )}
      {!loading && state.error && <p className="mt-2 text-sm text-red-700">{state.error}</p>}
      {!loading && state.data && (
        <>
          <div className="mt-2 rounded-lg bg-slate-900 p-3 text-sm font-semibold text-white">
            💡 {state.data.report.recommendation}
          </div>
          <div className="mt-2 grid gap-2">
            {SECTIONS.map((sec) => (
              <div key={sec.key} className={`rounded-lg border-l-4 p-2.5 ${sec.c}`}>
                <div className="text-xs font-extrabold">{sec.label}</div>
                <ul className="mt-1 list-disc pl-4 text-[13px] leading-snug space-y-0.5">
                  {state.data!.report[sec.key].map((t, i) => <li key={i}>{t}</li>)}
                </ul>
              </div>
            ))}
          </div>
          {state.data.unverifiedNumbers.length > 0 && (
            <p className="mt-2 text-[11px] text-amber-800">
              ⚠ Өгөгдөлд байхгүй тоо илэрсэн: {state.data.unverifiedNumbers.join(", ")} — шалгана уу.
            </p>
          )}
        </>
      )}
    </section>
  );
}
