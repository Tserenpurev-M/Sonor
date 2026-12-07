"use client";

// Эх сурвалж ба хязгаарлалт — үргэлж харагдах товч мөр, дэлгэрэнгүйг дарж нээнэ.
import { useState } from "react";
import { ALL_SOURCES, type VerificationStatus } from "@/lib/sources";

const BADGE: Record<VerificationStatus, { t: string; c: string }> = {
  verified: { t: "Баталгаатай", c: "bg-emerald-100 text-emerald-800" },
  conditional: { t: "Нөхцөлтэй", c: "bg-amber-100 text-amber-800" },
  not_verified: { t: "Баталгаагүй", c: "bg-slate-200 text-slate-700" },
  not_available: { t: "Өгөгдөл байхгүй", c: "bg-slate-200 text-slate-600" },
};

export default function DataNotice() {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-slate-200 bg-slate-50 px-3 md:px-5 py-2 text-xs text-slate-700" id="sources">
      <div className="flex items-center gap-3">
        <div className="no-scrollbar fade-x pr-6 md:pr-0 flex min-w-0 flex-1 items-center gap-x-3 gap-y-1 overflow-x-auto whitespace-nowrap md:flex-wrap md:overflow-visible md:whitespace-normal">
          <b className="shrink-0">Өгөгдөл:</b>
          {ALL_SOURCES.map((s) => (
            <span key={s.layer} className="inline-flex shrink-0 items-center gap-1">
              {s.label} <span className={`rounded px-1.5 py-px text-[10px] font-bold ${BADGE[s.verification_status].c}`}>{BADGE[s.verification_status].t}</span>
            </span>
          ))}
        </div>
        <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="shrink-0 py-1 font-bold underline underline-offset-2 hover:text-slate-900">
          {open ? "Хураах" : <><span className="md:hidden">Эх сурвалж</span><span className="hidden md:inline">Эх сурвалж, хязгаарлалт</span></>}
        </button>
      </div>
      {open && (
        <div className="mt-2 grid gap-2 md:grid-cols-2 xl:grid-cols-3 animate-fade-in">
          {ALL_SOURCES.map((s) => (
            <div key={s.layer} className="rounded-lg bg-white p-2.5 ring-1 ring-slate-200">
              <div className="font-extrabold">{s.label} <span className={`ml-1 rounded px-1.5 py-px text-[10px] font-bold ${BADGE[s.verification_status].c}`}>{BADGE[s.verification_status].t}</span></div>
              <dl className="mt-1 space-y-0.5 text-[11px] text-slate-600">
                <div><dt className="inline font-bold">Эх сурвалж: </dt><dd className="inline">{s.source_name ?? "байхгүй"}</dd></div>
                {s.source_version && <div><dt className="inline font-bold">Хувилбар: </dt><dd className="inline break-all">{s.source_version}</dd></div>}
                <div><dt className="inline font-bold">Хугацаа: </dt><dd className="inline">{s.data_period?.label ?? "тодорхойгүй"}</dd></div>
                <div><dt className="inline font-bold">Татсан огноо: </dt><dd className="inline">{s.retrieved_at ?? "тодорхойгүй"}</dd></div>
                {s.license && <div><dt className="inline font-bold">Лиценз: </dt><dd className="inline">{s.license_url ? <a className="underline" href={s.license_url} target="_blank" rel="noreferrer">{s.license}</a> : s.license}</dd></div>}
              </dl>
              <ul className="mt-1 list-disc pl-4 text-[11px] text-slate-600">{s.limitations.map((l) => <li key={l}>{l}</li>)}</ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
