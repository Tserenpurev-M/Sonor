"use client";

// /admin — багийн гишүүд нууц үгээр орж санал хүсэлтийг уншина, «Шийдсэн» гэж тэмдэглэнэ.
// Хоёр түвшин: үндсэн админ (Tsepu: бүх үйлдэл + устгах) ба багийн админ (устгахаас бусад бүгд).
import { useCallback, useEffect, useMemo, useState } from "react";
import { FEEDBACK_ICONS, FEEDBACK_KINDS, khorooLabel, type FeedbackKind, type FeedbackRow, type FeedbackStatus } from "@/lib/feedback";
import { getBusinessType } from "@/lib/businessTypes";
import AdminAi from "./AdminAi";
import AdminAnalytics from "./AdminAnalytics";
import AdminSurvey from "./AdminSurvey";
import AdminWishes from "./AdminWishes";
import BrandLoader from "./BrandLoader";
import { Icon } from "./Icon";
import ConfirmDelete, { deleteRow } from "./ConfirmDelete";

type Load = "loading" | "login" | "ready" | "error" | "unavailable";
type Tab = "survey" | "wishes" | "visits" | "feedback" | "ai";
const TABS: { id: Tab; label: string }[] = [
  { id: "survey", label: "Асуумжийн тайлан" }, { id: "wishes", label: "Хүсэл" }, { id: "visits", label: "Хандалт" },
  { id: "feedback", label: "Санал хүсэлт" }, { id: "ai", label: "AI" },
];
const VIEW_LABEL = { landing: "Эхлэл", list: "Жагсаалт", detail: "Газрын дэлгэрэнгүй" } as const;
const SCREEN_LABEL = { phone: "Утас", desktop: "Компьютер" } as const;

const fmt = new Intl.DateTimeFormat("mn-MN", {
  timeZone: "Asia/Ulaanbaatar", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false,
});

type Role = "owner" | "team";

async function fetchRows(): Promise<{ load: Load; rows?: FeedbackRow[]; role?: Role }> {
  try {
    const [r, who] = await Promise.all([
      fetch("/api/admin/feedback", { cache: "no-store" }),
      fetch("/api/admin/login", { cache: "no-store" }).then((w) => (w.ok ? w.json() : null)).catch(() => null),
    ]);
    if (r.status === 401) return { load: "login" };
    if (r.status === 503) return { load: "unavailable" };
    if (!r.ok) return { load: "error" };
    // Түвшинг мэдэхгүй бол багийн админ гэж үзнэ (устгах товч харуулахгүй — аюулгүй тал)
    return { load: "ready", rows: (await r.json()).rows, role: who?.role === "owner" ? "owner" : "team" };
  } catch {
    return { load: "error" };
  }
}

export default function AdminFeedback() {
  const [load, setLoad] = useState<Load>("loading");
  const [rows, setRows] = useState<FeedbackRow[]>([]);
  const [kind, setKind] = useState<FeedbackKind | "all">("all");
  const [status, setStatus] = useState<FeedbackStatus | "all">("new");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [tab, setTab] = useState<Tab>("survey");
  const [role, setRole] = useState<Role>("team");
  const isOwner = role === "owner";

  const apply = useCallback((r: { load: Load; rows?: FeedbackRow[]; role?: Role }) => {
    if (r.rows) setRows(r.rows);
    if (r.role) setRole(r.role);
    setLoad(r.load);
  }, []);
  const refresh = useCallback(async () => apply(await fetchRows()), [apply]);

  useEffect(() => {
    let alive = true;
    fetchRows().then((r) => { if (alive) apply(r); });
    return () => { alive = false; };
  }, [apply]);

  const login = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    const r = await fetch("/api/admin/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password }) }).catch(() => null);
    if (r?.ok) { setPassword(""); setLoad("loading"); return refresh(); }
    const err = r ? (await r.json().catch(() => ({})))?.error : null;
    setLoginError(err === "wrong_password" ? "Нууц үг буруу байна." : err === "rate_limited" ? "Олон удаа буруу оролдсон. 15 минут хүлээнэ үү." : err === "admin_not_configured" ? "Админы нууц үг серверт тохируулаагүй байна." : "Нэвтэрч чадсангүй.");
  };

  const toLogin = useCallback(() => { setRows([]); setLoad("login"); }, []);

  const logout = async () => {
    await fetch("/api/admin/login", { method: "DELETE" }).catch(() => null);
    setRows([]);
    setLoad("login");
  };

  const toggle = async (row: FeedbackRow) => {
    setBusy(row.id);
    const next: FeedbackStatus = row.status === "new" ? "done" : "new";
    const r = await fetch("/api/admin/feedback", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: row.id, status: next }) }).catch(() => null);
    if (r?.status === 401) setLoad("login");
    else if (r?.ok) { const { row: updated } = await r.json(); setRows((rs) => rs.map((x) => (x.id === updated.id ? updated : x))); }
    setBusy(null);
  };

  const removeFeedback = async (id: number) => {
    const ok = await deleteRow("/api/admin/feedback", id, () => setLoad("login"));
    if (ok) setRows((rs) => rs.filter((x) => x.id !== id));
    return ok;
  };

  const counts = useMemo(() => {
    const c = { all: 0, new: 0, done: 0, idea: 0, bug: 0, critique: 0 };
    for (const r of rows) { c.all++; c[r.status]++; if (r.status === "new") c[r.kind]++; }
    return c;
  }, [rows]);
  const shown = rows.filter((r) => (kind === "all" || r.kind === kind) && (status === "all" || r.status === status));

  if (load === "login") {
    return (
      <main className="grid min-h-dvh place-items-center p-4">
        <form onSubmit={login} className="w-full max-w-sm space-y-4 rounded-3xl bg-white p-6 shadow-xl ring-1 ring-slate-200">
          <div>
            <h1 className="text-xl font-black">Сонор — Админ</h1>
            <p className="text-sm text-slate-500">Сонор багийн гишүүдэд</p>
          </div>
          <label className="block">
            <span className="mb-1 block text-sm font-bold">Нууц үг</span>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" autoFocus
              className="w-full rounded-2xl border border-slate-300 p-3 text-base outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-200" />
          </label>
          {loginError && <p role="alert" className="rounded-2xl bg-red-50 p-3 text-sm font-bold text-red-700">{loginError}</p>}
          <button type="submit" disabled={!password} className="w-full rounded-2xl bg-sky-600 py-3 font-black text-white hover:bg-sky-700 dark:hover:bg-sky-500 disabled:bg-slate-300">Нэвтрэх</button>
        </form>
      </main>
    );
  }

  if (load !== "ready") {
    return (
      <main className="grid min-h-dvh place-items-center p-4 text-center text-slate-600">
        {load === "loading" ? <BrandLoader label="Ачаалж байна…" /> : load === "unavailable" ? "Санал хадгалах сан серверт тохируулаагүй байна." : (
          <div>Ачаалж чадсангүй. <button type="button" onClick={refresh} className="font-bold text-sky-700 underline">Дахин оролдох</button></div>
        )}
      </main>
    );
  }

  const chip = (active: boolean) => `rounded-full px-3 py-1.5 text-sm font-bold ring-1 ${active ? "bg-sky-600 text-white ring-sky-600" : "bg-white text-slate-700 ring-slate-300 hover:bg-slate-50"}`;

  return (
    <main className="mx-auto w-full max-w-5xl p-4 md:p-6">
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex flex-wrap items-center gap-2 text-2xl font-black">Админ
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold ring-1 ${isOwner ? "bg-violet-50 text-violet-800 ring-violet-200" : "bg-slate-100 text-slate-700 ring-slate-300"}`}>{isOwner ? "Үндсэн админ" : "Багийн админ"}</span>
          </h1>
          <p className="text-sm text-slate-500">Санал: нийт {counts.all} · шинэ {counts.new} · шийдсэн {counts.done}</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={refresh} className="rounded-full px-3 py-1.5 text-sm font-bold ring-1 ring-slate-300 hover:bg-white">↻ Шинэчлэх</button>
          <button type="button" onClick={logout} className="rounded-full px-3 py-1.5 text-sm font-bold text-slate-600 ring-1 ring-slate-300 hover:bg-white">Гарах</button>
        </div>
      </header>

      <nav className="sticky top-0 z-20 -mx-1 mb-4 flex gap-1 overflow-x-auto rounded-2xl bg-slate-100/95 p-1 backdrop-blur" role="tablist" aria-label="Админы хэсэг">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
            className={`shrink-0 rounded-xl px-3 py-1.5 text-sm font-extrabold ${tab === t.id ? "bg-white shadow-sm" : "text-slate-600 hover:bg-white/60"}`}>
            {t.label}{t.id === "feedback" && counts.new ? <span className="ml-1 rounded-full bg-orange-500 px-1.5 text-[11px] text-white">{counts.new}</span> : null}
          </button>
        ))}
      </nav>

      {tab === "survey" && <AdminSurvey onUnauthorized={toLogin} canDelete={isOwner} canEdit={isOwner} />}
      {tab === "wishes" && <AdminWishes onUnauthorized={toLogin} canDelete={isOwner} />}
      {tab === "visits" && <AdminAnalytics onUnauthorized={toLogin} />}
      {tab === "ai" && <AdminAi onUnauthorized={toLogin} />}

      {tab === "feedback" && <>
      <h2 className="mb-2 text-lg font-black">Хэрэглэгчийн санал</h2>
      <div className="mb-2 flex flex-wrap gap-2" role="group" aria-label="Төлөв">
        {(["new", "done", "all"] as const).map((s) => (
          <button key={s} type="button" onClick={() => setStatus(s)} className={chip(status === s)}>
            {s === "new" ? `Шинэ (${counts.new})` : s === "done" ? `Шийдсэн (${counts.done})` : "Бүгд"}
          </button>
        ))}
      </div>
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Төрөл">
        <button type="button" onClick={() => setKind("all")} className={chip(kind === "all")}>Бүх төрөл</button>
        {(Object.keys(FEEDBACK_KINDS) as FeedbackKind[]).map((k) => (
          <button key={k} type="button" onClick={() => setKind(k)} className={chip(kind === k)}>
            <Icon name={FEEDBACK_ICONS[k]} className="mr-1 h-3.5 w-3.5" />{FEEDBACK_KINDS[k]}{counts[k] ? ` · ${counts[k]} шинэ` : ""}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="rounded-3xl bg-white p-8 text-center text-slate-500 ring-1 ring-slate-200">Энд санал алга.</p>
      ) : (
        <ul className="space-y-3">
          {shown.map((r) => {
            const c = r.context ?? {};
            const tags = [
              getBusinessType(c.business)?.label,
              khorooLabel(c.khoroo),
              c.view && VIEW_LABEL[c.view],
              c.screen && SCREEN_LABEL[c.screen],
            ].filter(Boolean) as string[];
            return (
              <li key={r.id} className={`rounded-3xl bg-white p-4 ring-1 ring-slate-200 ${r.status === "done" ? "opacity-60" : ""}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-sm font-black"><Icon name={FEEDBACK_ICONS[r.kind]} className="h-4 w-4 text-slate-500" />{FEEDBACK_KINDS[r.kind]}</span>
                  <time className="text-xs text-slate-500" dateTime={r.created_at}>{fmt.format(new Date(r.created_at))}</time>
                </div>
                <p className="mt-2 whitespace-pre-wrap break-words text-[15px] leading-relaxed">{r.message}</p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {tags.map((t) => <span key={t} className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{t}</span>)}
                  </div>
                  <span className="flex flex-wrap items-center gap-2">
                  {isOwner && <ConfirmDelete onConfirm={() => removeFeedback(r.id)} />}
                  <button type="button" disabled={busy === r.id} onClick={() => toggle(r)}
                    className={`rounded-full px-3 py-1.5 text-sm font-bold ring-1 disabled:opacity-50 ${r.status === "new" ? "bg-emerald-600 text-white ring-emerald-600 dark:hover:bg-emerald-500 hover:bg-emerald-700" : "bg-white text-slate-700 ring-slate-300 hover:bg-slate-50"}`}>
                    {r.status === "new" ? "✓ Шийдсэн" : "↺ Шинэ болгох"}
                  </button>
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      </>}
    </main>
  );
}
