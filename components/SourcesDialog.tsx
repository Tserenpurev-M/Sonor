"use client";

// «Мэдээлэл хаанаас вэ?» — эх сурвалж, хязгаарлалтыг нэг цонхонд. Үндсэн дэлгэцийг дарахгүй.
import { useEffect, useRef } from "react";
import { ALL_SOURCES, type VerificationStatus } from "@/lib/sources";

const BADGE: Record<VerificationStatus, { t: string; c: string }> = {
  verified: { t: "Баталгаатай", c: "bg-emerald-100 text-emerald-800" },
  conditional: { t: "Ашиглаж болно, хязгаартай", c: "bg-amber-100 text-amber-800" },
  not_verified: { t: "Баталгаажаагүй", c: "bg-slate-200 text-slate-700" },
  not_available: { t: "Одоогоор байхгүй", c: "bg-slate-200 text-slate-600" },
};

export default function SourcesDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className="m-auto bg-white w-[min(96vw,760px)] max-h-[88vh] rounded-3xl p-0 shadow-2xl backdrop:bg-slate-900/50 dark:backdrop:bg-black/60">
      <div className="sticky top-0 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4">
        <div>
          <h2 className="text-lg font-black">Мэдээлэл хаанаас вэ?</h2>
          <p className="text-xs text-slate-500">Бид юуг ашигладаг, юу нь хараахан байхгүй вэ</p>
        </div>
        <button type="button" onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full bg-slate-100 font-bold hover:bg-slate-200" aria-label="Хаах">✕</button>
      </div>
      <div className="grid gap-3 p-5 md:grid-cols-2">
        {ALL_SOURCES.map((s) => (
          <div key={s.layer} className="rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-200">
            <div className="flex flex-wrap items-center gap-2">
              <b>{s.label}</b>
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${BADGE[s.verification_status].c}`}>{BADGE[s.verification_status].t}</span>
            </div>
            <p className="mt-1 text-sm text-slate-700">{s.summary}</p>
            {s.source_name && (
              <p className="mt-1 text-xs text-slate-600">
                {s.source_url ? <a className="underline" href={s.source_url} target="_blank" rel="noreferrer">{s.source_name}</a> : s.source_name}
                {s.data_period?.label ? ` · ${s.data_period.label}` : ""}
                {s.license && <> · {s.license_url ? <a className="underline" href={s.license_url} target="_blank" rel="noreferrer">{s.license}</a> : s.license}</>}
              </p>
            )}
            {s.limitations.length > 0 && (
              <details className="mt-1.5">
                <summary className="cursor-pointer py-1 text-xs font-bold text-sky-700">Хязгаарлалт, техникийн дэлгэрэнгүй</summary>
                <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px] text-slate-600">{s.limitations.map((l) => <li key={l}>{l}</li>)}</ul>
              </details>
            )}
          </div>
        ))}
      </div>
      <p className="px-5 pb-5 text-xs text-slate-500">
        Оноо = таны «Юу чухал вэ?», «Худалдан авах чадвар» тохиргоогоор үзүүлэлтүүдийг 204 хороотой харьцуулсан жигнэсэн дундаж. Хүний урсгал, борлуулалтыг таамаглаагүй; орлогын оронд барилгын бүтцээс тооцоолсон худалдан авах чадварыг ашигласан.
        Сайтыг сайжруулахын тулд нэргүй хэрэглээний статистик (ямар бизнес, аль хороо сонгосон) хадгалдаг. Нэр, IP хаяг, байршлын цэг, cookie хадгалахгүй. ҮСХ энэ бүтээгдэхүүнийг дэмжээгүй. Газрын зураг © OpenStreetMap contributors. Хүн амын зураг © WorldPop (CC BY 4.0).
      </p>
    </dialog>
  );
}
