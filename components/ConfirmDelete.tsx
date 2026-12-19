"use client";

// «Устгах» товч (зөвхөн үндсэн админд). Хөтчийн confirm() биш — мөр дотроо «Тийм, устга / Болих» гэж асууна.
import { useState } from "react";

export default function ConfirmDelete({ onConfirm, label = "Устгах" }: { onConfirm: () => Promise<boolean>; label?: string }) {
  const [step, setStep] = useState<"idle" | "ask" | "busy" | "fail">("idle");

  if (step === "ask" || step === "busy") {
    return (
      <span className="inline-flex flex-wrap items-center gap-1.5" role="group" aria-label="Устгахыг баталгаажуулах">
        <span className="text-xs font-bold text-red-700">Бүрмөсөн устгах уу?</span>
        <button type="button" disabled={step === "busy"}
          onClick={async () => { setStep("busy"); setStep((await onConfirm()) ? "idle" : "fail"); }}
          className="rounded-full bg-red-600 px-2.5 py-1 text-xs font-black text-white hover:bg-red-700 disabled:opacity-50">
          {step === "busy" ? "Устгаж байна…" : "Тийм, устга"}
        </button>
        <button type="button" disabled={step === "busy"} onClick={() => setStep("idle")}
          className="rounded-full px-2.5 py-1 text-xs font-bold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50">Болих</button>
      </span>
    );
  }
  return (
    <button type="button" onClick={() => setStep("ask")}
      className="rounded-full px-2.5 py-1 text-xs font-bold text-red-700 ring-1 ring-red-200 hover:bg-red-50">
      {step === "fail" ? "Устгаж чадсангүй — дахин" : label}
    </button>
  );
}

/** DELETE хүсэлт илгээнэ. true = устсан (эсвэл аль хэдийн байхгүй). */
export async function deleteRow(url: string, id: number, onUnauthorized: () => void): Promise<boolean> {
  const r = await fetch(url, { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ id }) }).catch(() => null);
  if (r?.status === 401) { onUnauthorized(); return false; }
  return !!r && (r.ok || r.status === 404);
}
