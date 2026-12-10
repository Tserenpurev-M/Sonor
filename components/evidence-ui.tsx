"use client";

// Багийн судалгааны хүснэгтээс: өгөгдлийн төлөвийн шошго + «Өдөрт хэдэн хүн хэрэгтэй вэ?» тооцоолуур.
import { useState } from "react";
import { STATUS_HELP, STATUS_LABEL, factStatus, type DataStatus, type FactKey } from "@/lib/dataStatus";
import { breakEven } from "@/lib/breakeven";
import { num } from "@/lib/format";

const STATUS_STYLE: Record<DataStatus, string> = {
  source: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  modeled: "bg-sky-50 text-sky-800 ring-sky-200",
  measured: "bg-violet-50 text-violet-800 ring-violet-200",
  assumption: "bg-amber-50 text-amber-900 ring-amber-200",
  missing: "bg-slate-100 text-slate-600 ring-slate-300",
  conflict: "bg-red-50 text-red-800 ring-red-200",
};

/** Тоо бүрийн хажуудах жижиг шошго. Дээр нь очиход эх сурвалж, огноо, тайлбар гарна. */
export function StatusTag({ status, title }: { status: DataStatus; title?: string }) {
  return (
    <span title={title ?? STATUS_HELP[status]}
      className={`inline-block shrink-0 rounded-full px-1.5 py-px text-[10px] font-bold ring-1 whitespace-nowrap ${STATUS_STYLE[status]}`}>
      {STATUS_LABEL[status]}
    </span>
  );
}

export function FactTag({ k, value }: { k: FactKey; value: number | null | undefined }) {
  const s = factStatus(k, value);
  const title = [STATUS_HELP[s.status], s.status !== "missing" && `Эх сурвалж: ${s.source} · ${s.as_of}`, s.note]
    .filter(Boolean).join("\n");
  return <StatusTag status={s.status} title={title} />;
}

/** Тайлбар — хуудасны доор нэг удаа. */
export function StatusLegend() {
  const shown: DataStatus[] = ["source", "modeled", "assumption", "missing"];
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
      <span>Тоо бүрийн шошго:</span>
      {shown.map((s) => <StatusTag key={s} status={s} />)}
    </div>
  );
}

const toNum = (s: string) => Number(s.replace(/[\s,']/g, ""));

/** Хэрэглэгч өөрийн таамгаа оруулж, өдөрт хэдэн хүн хажуугаар өнгөрөх хэрэгтэйг харна. */
export function BreakEvenCard() {
  const [ticket, setTicket] = useState("");
  const [target, setTarget] = useState("");
  const [conv, setConv] = useState("");
  const r = breakEven({ ticket: toNum(ticket), targetDaily: toNum(target), conversionPct: toNum(conv) });
  const field = "w-full rounded-lg bg-white px-2.5 py-1.5 text-sm tabular-nums ring-1 ring-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-500";
  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200" aria-label="Өдөрт хэдэн хүн хэрэгтэй вэ">
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-sm font-extrabold">🧮 Өдөрт хэдэн хүн хажуугаар өнгөрөх хэрэгтэй вэ?</h3>
        <StatusTag status="assumption" title="Таны оруулсан тоонд тулгуурласан. Баталгаагүй." />
      </div>
      <p className="mt-0.5 text-xs text-slate-500">Өөрийн бизнесийн тоог оруулбал зорилгодоо хүрэхэд хэдэн хүн хэрэгтэйг тооцно.</p>
      <div className="mt-3 grid gap-2">
        <label className="grid gap-0.5 text-xs font-bold text-slate-600">
          Нэг худалдан авалт дунджаар хэдэн ₮ вэ?
          <input inputMode="numeric" placeholder="жишээ: 12 000" value={ticket} onChange={(e) => setTicket(e.target.value)} className={field} />
        </label>
        <label className="grid gap-0.5 text-xs font-bold text-slate-600">
          Өдөрт хэдэн ₮-ийн борлуулалт хийх зорилготой вэ?
          <input inputMode="numeric" placeholder="жишээ: 1 000 000" value={target} onChange={(e) => setTarget(e.target.value)} className={field} />
        </label>
        <label className="grid gap-0.5 text-xs font-bold text-slate-600">
          Хажуугаар өнгөрсөн 100 хүнээс хэд нь орж худалдан авах вэ?
          <input inputMode="decimal" placeholder="жишээ: 3" value={conv} onChange={(e) => setConv(e.target.value)} className={field} />
        </label>
      </div>
      {r ? (
        <div className="mt-3 rounded-xl bg-sky-50 p-3 ring-1 ring-sky-200" role="status">
          <div className="text-2xl font-black tabular-nums">{num(r.footTraffic)} хүн</div>
          <div className="text-xs text-slate-600">өдөрт хажуугаар өнгөрөх хэрэгтэй</div>
          <p className="mt-2 text-xs text-slate-700">
            Үүнээс <b>{num(r.transactions)}</b> нь худалдан авбал өдөрт <b>{num(r.daily)} ₮</b>, сард (30 хоног) <b>{num(r.monthly)} ₮</b>.
          </p>
        </div>
      ) : (toNum(conv) > 100 && <p className="mt-2 text-xs text-red-700">100 хүнээс 100-аас олон хүн худалдан авах боломжгүй.</p>)}
      <p className="mt-2 text-[11px] leading-snug text-slate-500">
        Энэ газрын бодит урсгал одоогоор <b>хэмжээгүй</b>. Шалгахын тулд газар дээр нь ажлын 2 өдөр, амралтын 1 өдөр
        өглөө, өдөр, оройн цагаар хажуугаар өнгөрөх хүнийг тоолоорой.
      </p>
    </section>
  );
}
