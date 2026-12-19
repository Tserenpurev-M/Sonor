"use client";

// /admin «Хүслийн жагсаалт» (Tsepu 12-19): аль хороонд ямар үйлчилгээ дутмаг гэж иргэд хүсэж байна.
// Нэг цуврал → нэг өнгө, тоо бичгээр. CSV = зөвхөн нэгтгэсэн тоо (хороо × үйлчилгээ), хувь хүний мэдээлэлгүй.
import { useEffect, useMemo, useState } from "react";
import { khorooLabel } from "@/lib/feedback";
import { WISH_CATEGORIES, summarizeWishes, wishLabel, wishesCsv, type WishRow } from "@/lib/wish";
import { Icon } from "./Icon";
import ConfirmDelete, { deleteRow } from "./ConfirmDelete";

type Loaded = { kind: "ok"; rows: WishRow[] } | { kind: "login" } | { kind: "error"; msg: string } | { kind: "loading" };
const BAR = "bg-[#ea580c]";
const fmt = new Intl.DateTimeFormat("mn-MN", { timeZone: "Asia/Ulaanbaatar", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false });

async function fetchRows(): Promise<Loaded> {
  const r = await fetch("/api/admin/wishes", { cache: "no-store" }).catch(() => null);
  if (r?.status === 401) return { kind: "login" };
  if (r?.status === 503) return { kind: "error", msg: "Хүслийн сан серверт тохируулаагүй байна." };
  if (!r?.ok) return { kind: "error", msg: "Хүслийн жагсаалтыг ачаалж чадсангүй." };
  return { kind: "ok", rows: (await r.json()).rows };
}

function Bars({ rows }: { rows: { key: string; label: string; n: number; note?: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  if (!rows.length) return <p className="text-sm text-slate-500">Одоогоор мэдээлэл алга.</p>;
  return (
    <ul className="space-y-1.5">
      {rows.map((r) => (
        <li key={r.key} className="group grid grid-cols-[1fr_auto] items-center gap-x-2 gap-y-0.5 text-sm sm:grid-cols-[minmax(0,12rem)_1fr_auto]" title={`${r.label}: ${r.n}`}>
          <span className="col-span-2 break-words leading-snug sm:col-span-1">{r.label}{r.note && <span className="ml-1 text-xs text-slate-500">· {r.note}</span>}</span>
          <span className="h-3 rounded-r bg-slate-100"><span className={`block h-full rounded-r ${BAR} group-hover:opacity-80`} style={{ width: r.n ? `${Math.max(3, (r.n / max) * 100)}%` : 0 }} /></span>
          <span className="tabular-nums font-bold">{r.n}</span>
        </li>
      ))}
    </ul>
  );
}

export default function AdminWishes({ onUnauthorized, canDelete = false }: { onUnauthorized: () => void; canDelete?: boolean }) {
  const [state, setState] = useState<Loaded>({ kind: "loading" });
  const [cat, setCat] = useState<string>("all");
  useEffect(() => {
    let alive = true;
    fetchRows().then((l) => { if (!alive) return; if (l.kind === "login") onUnauthorized(); setState(l); });
    return () => { alive = false; };
  }, [onUnauthorized]);

  const all = useMemo(() => (state.kind === "ok" ? state.rows : []), [state]);
  const rows = useMemo(() => (cat === "all" ? all : all.filter((r) => r.category === cat)), [all, cat]);
  const s = useMemo(() => summarizeWishes(rows), [rows]);
  const used = useMemo(() => new Set(all.map((r) => r.category)), [all]);

  const remove = async (id: number) => {
    const ok = await deleteRow("/api/admin/wishes", id, onUnauthorized);
    if (ok) setState((st) => (st.kind === "ok" ? { kind: "ok", rows: st.rows.filter((x) => x.id !== id) } : st));
    return ok;
  };

  const download = () => {
    const blob = new Blob(["\ufeff" + wishesCsv(s)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `sonor-husel-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  if (state.kind === "loading") return <section className="mb-6 h-40 animate-pulse rounded-3xl bg-white ring-1 ring-slate-200" aria-label="Хүсэл ачаалж байна" />;
  if (state.kind === "error") return <section className="mb-6 rounded-3xl bg-white p-4 text-sm text-slate-600 ring-1 ring-slate-200">{state.msg}</section>;
  if (state.kind === "login") return null;

  const chip = (on: boolean) => `rounded-full px-3 py-1 text-xs font-bold ring-1 ${on ? "bg-slate-900 text-white ring-slate-900 dark:text-[#0f172a]" : "bg-white text-slate-700 ring-slate-300 hover:bg-slate-50"}`;

  return (
    <section className="mb-6 rounded-3xl bg-white p-4 ring-1 ring-slate-200 md:p-5" aria-label="Хүслийн жагсаалт">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-1.5 text-lg font-black"><Icon name="wish" className="h-4 w-4 text-orange-600" />Хүслийн жагсаалт — дутмаг үйлчилгээ</h2>
        <button type="button" onClick={download} disabled={!s.pairs.length} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50 disabled:opacity-50">
          <Icon name="download" className="h-3.5 w-3.5" />CSV татах (нэгтгэсэн)
        </button>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Үйлчилгээгээр шүүх">
        <button type="button" onClick={() => setCat("all")} className={chip(cat === "all")}>Бүгд ({all.length})</button>
        {WISH_CATEGORIES.filter((c) => used.has(c.id)).map((c) => (
          <button key={c.id} type="button" onClick={() => setCat(c.id)} className={chip(cat === c.id)}>{c.label} ({all.filter((r) => r.category === c.id).length})</button>
        ))}
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        {[["Хүсэл", s.n], ["Хороо", s.khoroos.length], ["Байршлаар илгээсэн", s.gps_share == null ? "—" : `${s.gps_share}%`]].map(([l, v]) => (
          <div key={l} className="rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-200">
            <div className="text-2xl font-black tabular-nums">{v}</div>
            <div className="text-xs text-slate-600">{l}</div>
          </div>
        ))}
      </div>

      {s.n === 0 ? (
        <p className="mt-4 rounded-2xl bg-slate-50 p-6 text-center text-sm text-slate-500 ring-1 ring-slate-200">Одоогоор хүсэл алга. Нүүр хуудасны «Танай хороонд юу дутагдаж байна?» эсвэл дээд талын «Хүсэл үлдээх»-ээс ирнэ.</p>
      ) : (
        <>
          <h3 className="mt-5 text-sm font-extrabold">Хамгийн их хүсэгдэж буй: хороо × үйлчилгээ</h3>
          <p className="mb-2 text-xs text-slate-500">«Энэ хороонд ийм үйлчилгээ дутмаг» — шинээр нээх бизнест хамгийн хэрэгтэй мэдээлэл</p>
          <div className="overflow-x-auto rounded-2xl ring-1 ring-slate-200">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs text-slate-600">
                <tr><th className="px-3 py-2 font-bold">#</th><th className="px-3 py-2 font-bold">Хороо</th><th className="px-3 py-2 font-bold">Үйлчилгээ</th><th className="px-3 py-2 text-right font-bold">Хүсэл</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {s.pairs.slice(0, 15).map((p, i) => (
                  <tr key={`${p.khoroo}|${p.label}`}>
                    <td className="px-3 py-2 tabular-nums text-slate-500">{i + 1}</td>
                    <td className="px-3 py-2 font-semibold">{p.khoroo_label}</td>
                    <td className="px-3 py-2">{p.label}</td>
                    <td className="px-3 py-2 text-right font-black tabular-nums">{p.n}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-5 grid gap-5 md:grid-cols-2">
            <div>
              <h3 className="text-sm font-extrabold">Үйлчилгээгээр</h3>
              <p className="mb-2 text-xs text-slate-500">Ямар үйлчилгээ хамгийн их хүсэгдэж байна</p>
              <Bars rows={s.categories.map((c) => ({ key: c.id, label: c.label, n: c.n }))} />
            </div>
            <div>
              <h3 className="text-sm font-extrabold">Хороогоор</h3>
              <p className="mb-2 text-xs text-slate-500">Хамгийн их хүсэлтэй хороо · гол хүсэл</p>
              <Bars rows={s.khoroos.slice(0, 10).map((k) => ({ key: k.id, label: k.label, n: k.n, note: k.top }))} />
            </div>
          </div>

          <details className="mt-5 rounded-2xl ring-1 ring-slate-200">
            <summary className="cursor-pointer select-none px-4 py-3 text-sm font-extrabold">Сүүлийн хүслүүд ({rows.length})</summary>
            <ul className="divide-y divide-slate-100">
              {rows.slice(0, 100).map((r) => (
                <li key={r.id} className="px-4 py-2.5 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span><b>{r.category === "other" && r.other_text ? `Бусад: ${r.other_text}` : wishLabel(r.category)}</b> · {khorooLabel(r.khoroo)}</span>
                    <span className="flex flex-wrap items-center gap-2 text-xs text-slate-500">{r.how === "gps" ? "байршлаар" : "гараар"} · <time dateTime={r.created_at}>{fmt.format(new Date(r.created_at))}</time>
                      {canDelete && <ConfirmDelete onConfirm={() => remove(r.id)} />}
                    </span>
                  </div>
                  {r.note && <p className="mt-1 whitespace-pre-wrap break-words text-slate-600">{r.note}</p>}
                </li>
              ))}
            </ul>
          </details>
        </>
      )}
      <p className="mt-4 text-xs text-slate-500">Координат, нэр, утас, IP хадгалдаггүй — зөвхөн хорооны код (GPS цэгийг сервер хороо болгоод хаядаг).</p>
    </section>
  );
}
