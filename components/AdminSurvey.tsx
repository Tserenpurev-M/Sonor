"use client";

// /admin «Асуумжийн тайлан» (Tsepu 12-19, Demo Day): 10 ЖДҮ + 10 том байгууллагын хэрэглэгч Сонорыг ашиглахаас өмнө/дараа
// байршил судлахад хэр цаг зарцуулсан, хэр хэрэгтэй байсан. Өнгө: «Өмнө» цэнхэр, «Дараа» улбар шар (validate_palette PASS, light+dark).
// Нэг цуврал → нэг өнгө, тоо үргэлж бичгээр. Хүснэгт харагдац: доорх хариулт бүрийн жагсаалт.
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AFTER, BEFORE, CHOICE_QUESTIONS, SCALE_HIGH, SCALE_MAX, SCALE_QUESTIONS, SEGMENTS,
  COMMENT_MAX, NAME_MAX, ROLE_MAX, hoursLabel, isEdited, methodLabel, optionLabel, segmentLabel, shownText, summarizeSurvey,
  type Segment, type SurveyRow, type SurveySummary,
} from "@/lib/survey";
import { getBusinessType } from "@/lib/businessTypes";
import { surveyFileName, surveyReportRows, surveyReportText, surveyWorkbook } from "@/lib/surveyExport";
import { Icon } from "./Icon";
import ConfirmDelete, { deleteRow } from "./ConfirmDelete";

const TARGET = 10; // сегмент тус бүрээс
const C_BEFORE = "bg-[#0284c7] dark:bg-[#0ea5e9]";
const C_AFTER = "bg-[#ea580c]";
const fmt = new Intl.DateTimeFormat("mn-MN", { timeZone: "Asia/Ulaanbaatar", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false });
const pct = (n: number, of: number) => (of ? Math.round((n / of) * 100) : 0);

type Loaded = { kind: "ok"; rows: SurveyRow[] } | { kind: "login" } | { kind: "error"; msg: string } | { kind: "loading" };

async function fetchRows(): Promise<Loaded> {
  const r = await fetch("/api/admin/survey", { cache: "no-store" }).catch(() => null);
  if (r?.status === 401) return { kind: "login" };
  if (r?.status === 503) return { kind: "error", msg: "Асуумжийн сан серверт тохируулаагүй байна." };
  if (!r?.ok) return { kind: "error", msg: "Асуумжийг ачаалж чадсангүй." };
  return { kind: "ok", rows: (await r.json()).rows };
}

function Bars({ rows, color, total }: { rows: { label: string; n: number }[]; color: string; total: number }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <ul className="space-y-1.5">
      {rows.map((r) => (
        <li key={r.label} className="group grid grid-cols-[1fr_3.5rem] items-center gap-x-2 gap-y-0.5 text-sm sm:grid-cols-[minmax(0,15rem)_1fr_3.5rem]" title={`${r.label}: ${r.n} хүн (${pct(r.n, total)}%)`}>
          <span className="col-span-2 break-words leading-snug text-slate-700 sm:col-span-1">{r.label}</span>
          <span className="h-3 rounded-r bg-slate-100">
            <span className={`block h-full rounded-r ${color} transition-all group-hover:opacity-80`} style={{ width: r.n ? `${Math.max(3, (r.n / max) * 100)}%` : 0 }} />
          </span>
          <span className="text-right tabular-nums font-bold">{r.n}<span className="ml-1 text-xs font-normal text-slate-500">{pct(r.n, total)}%</span></span>
        </li>
      ))}
    </ul>
  );
}

/** 1–10 онооны багана график (нэг цуврал). */
function ScaleChart({ dist, label }: { dist: number[]; label: string }) {
  const max = Math.max(1, ...dist);
  return (
    <div role="img" aria-label={`${label}: ${dist.map((n, i) => `${i + 1} оноо ${n}`).join(", ")}`}>
      <div className="flex h-24 items-end gap-[2px]">
        {dist.map((n, i) => (
          <div key={i} className="group relative flex h-full flex-1 items-end" title={`${i + 1} оноо: ${n} хүн`}>
            <div className={`w-full rounded-t ${n ? (i + 1 >= SCALE_HIGH ? C_AFTER : "bg-[#fdba74] dark:bg-[#c2410c]") : "bg-slate-200"}`} style={{ height: n ? `${(n / max) * 100}%` : "2px" }} />
            {n > 0 && <span className="absolute inset-x-0 -top-5 text-center text-[11px] font-bold tabular-nums">{n}</span>}
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-[2px] text-center text-[11px] tabular-nums text-slate-500">
        {dist.map((_, i) => <span key={i} className="flex-1">{i + 1}</span>)}
      </div>
    </div>
  );
}

function Hero({ s }: { s: SurveySummary }) {
  const t = s.time;
  return (
    <div className="mt-4 overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 to-slate-800 p-5 text-white ring-1 ring-slate-800 dark:from-[#0b1220] dark:to-[#111a2e] md:p-6">
      <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-orange-300">Байршил судлахад зарцуулах хугацаа · нэг хүн (медиан)</p>
      <div className="mt-3 flex flex-wrap items-end gap-x-5 gap-y-3">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-bold text-sky-200"><span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#0ea5e9]" />Сонорын өмнө</div>
          <div className="text-4xl font-black tabular-nums md:text-5xl">{hoursLabel(t.before_median)}</div>
        </div>
        <div className="pb-2 text-3xl text-slate-400" aria-hidden>→</div>
        <div>
          <div className="flex items-center gap-1.5 text-xs font-bold text-orange-200"><span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#ea580c]" />Сонорын дараа</div>
          <div className="text-4xl font-black tabular-nums md:text-5xl">{hoursLabel(t.after_median)}</div>
        </div>
        {t.faster_x != null && t.faster_x > 1 && (
          <div className="ml-auto rounded-2xl bg-gradient-to-br from-[#f7a034] to-[#e2533a] px-4 py-2 text-center">
            <div className="text-3xl font-black tabular-nums md:text-4xl">≈{t.faster_x}×</div>
            <div className="text-xs font-bold">хурдан</div>
          </div>
        )}
      </div>
      <div className="mt-4 grid gap-2 text-sm sm:grid-cols-3">
        <div className="rounded-2xl bg-white/10 p-3"><div className="text-xl font-black tabular-nums">{hoursLabel(t.saved_mean)}</div><div className="text-xs text-slate-300">нэг хүн дунджаар хэмнэсэн</div></div>
        <div className="rounded-2xl bg-white/10 p-3"><div className="text-xl font-black tabular-nums">{t.faster_share ?? "—"}%</div><div className="text-xs text-slate-300">нь өмнөхөөсөө хурдан судалсан</div></div>
        <div className="rounded-2xl bg-white/10 p-3"><div className="text-xl font-black tabular-nums">{s.reuse_top2 ?? "—"}%</div><div className="text-xs text-slate-300">нь дахин ашиглана (заавал / магадлал өндөр)</div></div>
      </div>
      <p className="mt-3 text-[11px] text-slate-400">Хариултын завсрын дунджаар тооцов (жишээ нь «1–3 цаг» = 2 цаг, «1–2 өдөр» = 12 цаг; 1 ажлын өдөр = 8 цаг). n = {s.n}.</p>
    </div>
  );
}

function SegmentCompare({ rows }: { rows: SurveyRow[] }) {
  const per = SEGMENTS.map((g) => ({ g, s: summarizeSurvey(rows.filter((r) => r.segment === g.id)) })).filter((x) => x.s.n > 0);
  if (per.length < 2) return null;
  const max = Math.max(...per.map((x) => x.s.time.before_median ?? 0), 0.1);
  return (
    <div className="mt-5">
      <h3 className="text-sm font-extrabold">Хэрэглэгчийн төрлөөр</h3>
      <div className="mb-2 mt-1 flex gap-3 text-xs text-slate-600">
        <span className="flex items-center gap-1"><span className={`inline-block h-2.5 w-2.5 rounded-sm ${C_BEFORE}`} />Өмнө</span>
        <span className="flex items-center gap-1"><span className={`inline-block h-2.5 w-2.5 rounded-sm ${C_AFTER}`} />Дараа</span>
      </div>
      <div className="space-y-3">
        {per.map(({ g, s }) => (
          <div key={g.id}>
            <div className="flex justify-between text-sm"><span className="font-bold">{g.label} <span className="font-normal text-slate-500">· {s.n} хүн</span></span><span className="text-xs text-slate-600">3: {s.scale.productivity.mean ?? "—"}/10 · 4: {s.scale.usefulness.mean ?? "—"}/10</span></div>
            {([["Өмнө", s.time.before_median, C_BEFORE], ["Дараа", s.time.after_median, C_AFTER]] as const).map(([l, v, c]) => (
              <div key={l} className="mt-1 grid grid-cols-[3rem_1fr_4.5rem] items-center gap-2 text-xs" title={`${g.label}, ${l}: ${hoursLabel(v)}`}>
                <span className="text-slate-500">{l}</span>
                <span className="h-3 rounded-r bg-slate-100"><span className={`block h-full rounded-r ${c}`} style={{ width: v ? `${Math.max(1.5, (v / max) * 100)}%` : 0 }} /></span>
                <span className="text-right font-bold tabular-nums">{hoursLabel(v)}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

const ERR_EDIT: Record<string, string> = {
  owner_only: "Засах эрх зөвхөн үндсэн админд байна.",
  empty_comment: "Сэтгэгдлийг хоосон болгох боломжгүй. Нуух бол «Нүүрнээс хасах».",
  too_long: "Хэт урт байна.",
  no_original: "Хэрэглэгч нэр/албан тушаал бичээгүй тул нэмэх боломжгүй.",
};

/** Үндсэн админы засвар (Tsepu 12-21): үгийн алдаа, том/жижиг үсэг. Эх бичвэр өгөгдлийн санд хэвээр үлдэнэ. */
function EditTestimonial({ r, onSaved, onCancel, onUnauthorized }: { r: SurveyRow; onSaved: (row: SurveyRow) => void; onCancel: () => void; onUnauthorized: () => void }) {
  const shown = shownText(r);
  const [comment, setComment] = useState(shown.comment ?? "");
  const [name, setName] = useState(shown.name ?? "");
  const [role, setRole] = useState(shown.role ?? "");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const send = async (body: Record<string, unknown>) => {
    setSaving(true); setErr(null);
    const res = await fetch("/api/admin/survey", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: r.id, ...body }) }).catch(() => null);
    setSaving(false);
    if (res?.status === 401) return onUnauthorized();
    const b = await res?.json().catch(() => null);
    if (res?.ok && b?.row) return onSaved(b.row);
    setErr(ERR_EDIT[b?.error] ?? "Хадгалж чадсангүй. Дахин оролдоно уу.");
  };
  const input = "w-full rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-500";

  return (
    <form className="mt-2 space-y-2 rounded-xl bg-sky-50/60 p-3 ring-1 ring-sky-200" onSubmit={(e) => { e.preventDefault(); send({ comment, name, role }); }}>
      <label className="block text-xs font-bold text-slate-700">Сэтгэгдэл
        <textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={COMMENT_MAX} rows={4} className={`${input} mt-1 font-normal`} />
      </label>
      <div className="grid gap-2 sm:grid-cols-2">
        {r.display_name && <label className="block text-xs font-bold text-slate-700">Нэр<input value={name} onChange={(e) => setName(e.target.value)} maxLength={NAME_MAX} className={`${input} mt-1 font-normal`} /></label>}
        {r.display_role && <label className="block text-xs font-bold text-slate-700">Албан тушаал<input value={role} onChange={(e) => setRole(e.target.value)} maxLength={ROLE_MAX} className={`${input} mt-1 font-normal`} /></label>}
      </div>
      <p className="text-xs text-slate-500">Хэрэглэгчийн эх бичвэр устахгүй — доор «Эх бичвэр»-ээс үргэлж харагдана. Нүүр хуудсанд ~5 минутын дотор шинэчлэгдэнэ.</p>
      {err && <p role="alert" className="text-xs font-bold text-red-700">{err}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={saving} className="rounded-full bg-sky-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-sky-800 disabled:opacity-50">{saving ? "Хадгалж байна…" : "Хадгалах"}</button>
        <button type="button" disabled={saving} onClick={onCancel} className="rounded-full bg-white px-3 py-1.5 text-xs font-bold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50">Болих</button>
        {isEdited(r) && <button type="button" disabled={saving} onClick={() => send({ comment: null, name: null, role: null })} className="rounded-full bg-white px-3 py-1.5 text-xs font-bold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50">Эх бичвэр рүү буцаах</button>}
      </div>
    </form>
  );
}

export default function AdminSurvey({ onUnauthorized, canDelete = false, canEdit = false }: { onUnauthorized: () => void; canDelete?: boolean; canEdit?: boolean }) {
  const [state, setState] = useState<Loaded>({ kind: "loading" });
  const [seg, setSeg] = useState<Segment | "all">("all");
  const [busy, setBusy] = useState<number | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [reportCopied, setReportCopied] = useState<"ok" | "fail" | null>(null);

  const load = useCallback(async () => {
    const l = await fetchRows();
    if (l.kind === "login") onUnauthorized();
    setState(l);
  }, [onUnauthorized]);
  useEffect(() => { let alive = true; fetchRows().then((l) => { if (!alive) return; if (l.kind === "login") onUnauthorized(); setState(l); }); return () => { alive = false; }; }, [onUnauthorized]);

  const all = useMemo(() => (state.kind === "ok" ? state.rows : []), [state]);
  const rows = useMemo(() => (seg === "all" ? all : all.filter((r) => r.segment === seg)), [all, seg]);
  const s = useMemo(() => summarizeSurvey(rows), [rows]);
  const counts = useMemo(() => ({ sme: all.filter((r) => r.segment === "sme").length, large: all.filter((r) => r.segment === "large").length }), [all]);

  const feature = async (r: SurveyRow) => {
    setBusy(r.id);
    const res = await fetch("/api/admin/survey", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: r.id, featured: !r.featured }) }).catch(() => null);
    if (res?.status === 401) onUnauthorized();
    else if (res?.ok && state.kind === "ok") {
      const { row } = await res.json();
      setState({ kind: "ok", rows: state.rows.map((x) => (x.id === row.id ? row : x)) });
    }
    setBusy(null);
  };

  const copyLink = async () => {
    await navigator.clipboard?.writeText(`${location.origin}/asuulga`).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const remove = async (id: number) => {
    const ok = await deleteRow("/api/admin/survey", id, onUnauthorized);
    if (ok) setState((st) => (st.kind === "ok" ? { kind: "ok", rows: st.rows.filter((x) => x.id !== id) } : st));
    return ok;
  };

  const filterLabel = seg === "all" ? "Бүгд" : segmentLabel(seg);

  const copyReport = async () => {
    const text = surveyReportText(surveyReportRows(s, filterLabel));
    const ok = await navigator.clipboard?.writeText(text).then(() => true, () => false);
    setReportCopied(ok ? "ok" : "fail");
    setTimeout(() => setReportCopied(null), 2200);
  };

  const downloadExcel = () => {
    const blob = new Blob([surveyWorkbook(rows, filterLabel) as BlobPart], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = surveyFileName();
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  if (state.kind === "loading") return <section className="mb-6 h-48 animate-pulse rounded-3xl bg-white ring-1 ring-slate-200" aria-label="Асуумж ачаалж байна" />;
  if (state.kind === "error") return <section className="mb-6 rounded-3xl bg-white p-4 text-sm text-slate-600 ring-1 ring-slate-200">{state.msg} <button type="button" onClick={load} className="font-bold text-sky-700 underline">Дахин</button></section>;
  if (state.kind === "login") return null;

  const chip = (on: boolean) => `rounded-lg px-3 py-1 text-xs font-extrabold ${on ? "bg-slate-900 text-white dark:text-[#0f172a]" : "text-slate-600 hover:bg-white"}`;

  return (
    <section className="mb-6 rounded-3xl bg-white p-4 ring-1 ring-slate-200 md:p-5" aria-label="Асуумжийн тайлан">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-1.5 text-lg font-black"><Icon name="clipboard" className="h-4 w-4 text-orange-600" />Хэрэглээний дараах асуумж</h2>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={copyLink} className="rounded-full px-3 py-1.5 text-xs font-bold text-sky-700 ring-1 ring-sky-300 hover:bg-sky-50">{copied ? "✓ Хуулсан" : "Асуумжийн линк хуулах"}</button>
          <button type="button" onClick={copyReport} disabled={!rows.length} title="Excel, Google Sheets эсвэл чат руу наана"
            className="rounded-full px-3 py-1.5 text-xs font-bold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50 disabled:opacity-50">
            {reportCopied === "ok" ? "✓ Тайлан хуулсан" : reportCopied === "fail" ? "Хуулж чадсангүй" : "Тайлан хуулах"}
          </button>
          <button type="button" onClick={downloadExcel} disabled={!rows.length} title="Тайлан + хариулт бүр, .xlsx"
            className="inline-flex items-center gap-1.5 rounded-full bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white ring-1 ring-emerald-700 hover:bg-emerald-800 disabled:opacity-50">
            <Icon name="download" className="h-3.5 w-3.5" />Excel татах
          </button>
          <div role="radiogroup" aria-label="Хэрэглэгчийн төрөл" className="flex gap-1 rounded-xl bg-slate-100 p-1">
            <button type="button" role="radio" aria-checked={seg === "all"} onClick={() => setSeg("all")} className={chip(seg === "all")}>Бүгд</button>
            <button type="button" role="radio" aria-checked={seg === "sme"} onClick={() => setSeg("sme")} className={chip(seg === "sme")}>ЖДҮ</button>
            <button type="button" role="radio" aria-checked={seg === "large"} onClick={() => setSeg("large")} className={chip(seg === "large")}>Том байгууллага</button>
          </div>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        {([["Жижиг, дунд бизнес", counts.sme, TARGET], ["Том байгууллага", counts.large, TARGET], ["Нийт", all.length, TARGET * 2]] as const).map(([l, n, of]) => (
          <div key={l} className="rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-200">
            <div className="text-2xl font-black tabular-nums">{n}<span className="text-sm font-bold text-slate-400">/{of}</span></div>
            <div className="text-xs text-slate-600">{l}</div>
            <div className="mt-1.5 h-1.5 rounded-full bg-slate-200"><div className="h-full rounded-full bg-gradient-to-r from-[#f7a034] to-[#e2533a]" style={{ width: `${Math.min(100, pct(n, of))}%` }} /></div>
          </div>
        ))}
      </div>

      {s.n === 0 ? (
        <p className="mt-4 rounded-2xl bg-slate-50 p-6 text-center text-sm text-slate-500 ring-1 ring-slate-200">Одоогоор хариулт алга. Асуумжийн линкийг ({typeof location !== "undefined" ? location.origin : ""}/asuulga) хэрэглэгчиддээ илгээгээрэй.</p>
      ) : (
        <>
          <Hero s={s} />
          {seg === "all" && <SegmentCompare rows={all} />}

          <div className="mt-5 grid gap-5 md:grid-cols-2">
            <div>
              <h3 className="flex items-center gap-1.5 text-sm font-extrabold"><span className={`inline-block h-2.5 w-2.5 rounded-sm ${C_BEFORE}`} />1. Өмнө нь зарцуулдаг байсан хугацаа</h3>
              <div className="mt-2"><Bars rows={s.dist.before} color={C_BEFORE} total={s.n} /></div>
            </div>
            <div>
              <h3 className="flex items-center gap-1.5 text-sm font-extrabold"><span className={`inline-block h-2.5 w-2.5 rounded-sm ${C_AFTER}`} />2. Сонорыг ашигласны дараа</h3>
              <div className="mt-2"><Bars rows={s.dist.after} color={C_AFTER} total={s.n} /></div>
            </div>
            {SCALE_QUESTIONS.map((q) => {
              const st = s.scale[q.key];
              return (
                <div key={q.key}>
                  <h3 className="text-sm font-extrabold">{q.n}. {q.key === "productivity" ? "Бүтээмж хэр нэмэгдсэн" : "Шийдвэр гаргалтад хэр хэрэгтэй"}</h3>
                  <div className="mb-6 mt-1 flex items-baseline gap-3">
                    <span className="text-3xl font-black tabular-nums">{st.mean ?? "—"}<span className="text-base font-bold text-slate-400">/{SCALE_MAX}</span></span>
                    <span className="text-xs text-slate-600">дундаж · {st.high_share ?? "—"}% нь {SCALE_HIGH}+ оноо</span>
                  </div>
                  <ScaleChart dist={st.dist} label={q.text} />
                  <p className="mt-1 text-[11px] text-slate-500">Тод өнгө = {SCALE_HIGH}–{SCALE_MAX} оноо, цайвар = {SCALE_HIGH - 1} ба доош</p>
                </div>
              );
            })}
            <div className="md:col-span-2 md:grid md:grid-cols-2 md:gap-5">
            <div>
              <h3 className="text-sm font-extrabold">5. Дахин ашиглах уу</h3>
              <div className="mt-2"><Bars rows={s.dist.reuse} color={C_AFTER} total={s.n} /></div>
            </div>
            <div>
              <h3 className="text-sm font-extrabold">Өмнө нь мэдээллээ хэрхэн цуглуулдаг байсан</h3>
              <p className="mb-2 text-xs text-slate-500">Олныг сонгож болно — хувь нь хариулсан хүнээс</p>
              <Bars rows={[...s.methods].sort((a, b) => b.n - a.n)} color={C_BEFORE} total={s.n} />
            </div>
            </div>
          </div>
        </>
      )}

      {rows.length > 0 && (
        <details className="mt-6 rounded-2xl ring-1 ring-slate-200" open>
          <summary className="cursor-pointer select-none px-4 py-3 text-sm font-extrabold">Хариулт бүр ({rows.length}) · сэтгэгдлийг нүүр хуудсанд гаргах{canEdit ? " · засах" : ""}{canDelete ? " · тест хариулт устгах" : ""}</summary>
          <ul className="divide-y divide-slate-100">
            {rows.map((r) => (
              <li key={r.id} className="px-4 py-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold">{segmentLabel(r.segment)}</span>
                    {r.business && <span className="rounded-full bg-orange-50 px-2 py-0.5 text-xs text-orange-800">{getBusinessType(r.business)?.label}</span>}
                    {r.featured && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700">Нүүрэнд харагдаж байна</span>}
                  </span>
                  <span className="flex flex-wrap items-center gap-2">
                    <time className="text-xs text-slate-500" dateTime={r.created_at}>{fmt.format(new Date(r.created_at))}</time>
                    {canDelete && <ConfirmDelete onConfirm={() => remove(r.id)} />}
                  </span>
                </div>
                <dl className="mt-2 grid gap-x-4 gap-y-0.5 text-xs text-slate-600 sm:grid-cols-2">
                  <div><dt className="inline font-bold">Өмнө: </dt><dd className="inline">{optionLabel("before", r.before)}</dd></div>
                  <div><dt className="inline font-bold">Дараа: </dt><dd className="inline">{optionLabel("after", r.after)}</dd></div>
                  <div><dt className="inline font-bold">Бүтээмж: </dt><dd className="inline tabular-nums">{r.productivity}/10</dd></div>
                  <div><dt className="inline font-bold">Хэрэгтэй: </dt><dd className="inline tabular-nums">{r.usefulness}/10</dd></div>
                  <div><dt className="inline font-bold">Дахин: </dt><dd className="inline">{optionLabel("reuse", r.reuse)}</dd></div>
                  {r.methods.length > 0 && <div className="sm:col-span-2"><dt className="inline font-bold">Өмнө нь: </dt><dd className="inline">{r.methods.map(methodLabel).join("; ")}</dd></div>}
                </dl>
                {r.comment && (() => {
                  const t = shownText(r), edited = isEdited(r);
                  return (
                  <div className="mt-2 rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
                    {editing === r.id ? (
                      <EditTestimonial r={r} onUnauthorized={onUnauthorized} onCancel={() => setEditing(null)}
                        onSaved={(row) => { setState((st) => (st.kind === "ok" ? { kind: "ok", rows: st.rows.map((x) => (x.id === row.id ? row : x)) } : st)); setEditing(null); }} />
                    ) : (
                      <p className="whitespace-pre-wrap break-words">{t.comment}</p>
                    )}
                    {edited && editing !== r.id && (
                      <details className="mt-2 text-xs text-slate-500">
                        <summary className="cursor-pointer select-none"><span className="rounded-full bg-sky-50 px-2 py-0.5 font-bold text-sky-800">Засварласан</span>{r.edited_at ? <> · {fmt.format(new Date(r.edited_at))}</> : null} · Эх бичвэр</summary>
                        <p className="mt-1 whitespace-pre-wrap break-words rounded-lg bg-white p-2 ring-1 ring-slate-200">{r.comment}</p>
                        {(r.display_name_edited || r.display_role_edited) && <p className="mt-1">Эх нэр: {[r.display_name, r.display_role].filter(Boolean).join(", ")}</p>}
                      </details>
                    )}
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs text-slate-500">
                        {r.consent ? <>Нийтлэхийг зөвшөөрсөн{t.name || t.role ? <> · {[t.name, t.role].filter(Boolean).join(", ")}</> : " · нэргүй"}</> : "Нийтлэхийг зөвшөөрөөгүй — нүүрэнд гаргах боломжгүй"}
                      </span>
                      {r.consent && (
                        <span className="flex flex-wrap gap-2">
                          {canEdit && editing !== r.id && (
                            <button type="button" onClick={() => setEditing(r.id)}
                              className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50">
                              <Icon name="pencil" className="h-3.5 w-3.5" />Засах
                            </button>
                          )}
                          <button type="button" disabled={busy === r.id} onClick={() => feature(r)}
                            className={`rounded-full px-3 py-1.5 text-xs font-bold ring-1 disabled:opacity-50 ${r.featured ? "bg-white text-slate-700 ring-slate-300 hover:bg-slate-50" : "bg-emerald-600 text-white ring-emerald-600 hover:bg-emerald-700"}`}>
                            {r.featured ? "Нүүрнээс хасах" : "Нүүрэнд харуулах"}
                          </button>
                        </span>
                      )}
                    </div>
                  </div>
                  );
                })()}
              </li>
            ))}
          </ul>
        </details>
      )}
      <p className="mt-4 text-xs text-slate-500">Асуултын үг: {CHOICE_QUESTIONS.length + SCALE_QUESTIONS.length} асуулт (3, 4 нь 1–10 оноо). IP, имэйл, утас, байршил хадгалдаггүй. Хариултын сонголт: өмнө {BEFORE.length}, дараа {AFTER.length} шат.</p>
    </section>
  );
}
