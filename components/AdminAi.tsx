"use client";

// /admin — AI тайлбарын хяналт: зогсоох товч (kill switch) + сүүлийн 7 хоногийн аудит лог.
// Унтраах үед хөтчийн confirm() биш, хуудсан дээрх хоёр алхмын баталгаа ашиглана.
import { useCallback, useEffect, useState } from "react";
import type { AiLogEntry, AiStats, LogStatus } from "@/lib/aiOps";
import { getBusinessType } from "@/lib/businessTypes";
import { Icon } from "./Icon";

interface AiState {
  admin_enabled: boolean; env_disabled: boolean; key_configured: boolean; live: boolean;
  stats: AiStats; recent: AiLogEntry[];
}

const STATUS_LABEL: Record<LogStatus, string> = {
  ai_generated: "Claude бичсэн",
  ai_rejected: "Хамгаалалт татгалзсан",
  ai_rate_limited: "Хязгаарт хүрсэн",
  ai_error: "Алдаа",
  ai_unavailable: "Түлхүүргүй",
  ai_disabled: "Унтраалттай үед",
};
const STATUS_TONE: Record<LogStatus, string> = {
  ai_generated: "bg-violet-50 text-violet-700 ring-violet-200",
  ai_rejected: "bg-red-50 text-red-700 ring-red-200",
  ai_rate_limited: "bg-amber-50 text-amber-800 ring-amber-200",
  ai_error: "bg-red-50 text-red-700 ring-red-200",
  ai_unavailable: "bg-slate-100 text-slate-600 ring-slate-200",
  ai_disabled: "bg-slate-100 text-slate-600 ring-slate-200",
};

const fmt = new Intl.DateTimeFormat("mn-MN", {
  timeZone: "Asia/Ulaanbaatar", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false,
});

type Loaded = { kind: "ok"; data: AiState } | { kind: "login" } | { kind: "error"; msg: string };

async function fetchAi(): Promise<Loaded> {
  const r = await fetch("/api/admin/ai", { cache: "no-store" }).catch(() => null);
  if (r?.status === 401) return { kind: "login" };
  if (r?.status === 503) return { kind: "error", msg: "AI хяналтын сан серверт тохируулаагүй байна." };
  if (!r?.ok) return { kind: "error", msg: "AI хяналтын мэдээллийг ачаалж чадсангүй." };
  return { kind: "ok", data: await r.json() };
}

export default function AdminAi({ onUnauthorized }: { onUnauthorized: () => void }) {
  const [data, setData] = useState<AiState | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const apply = useCallback((l: Loaded) => {
    if (l.kind === "login") return onUnauthorized();
    if (l.kind === "error") return setErr(l.msg);
    setErr(null);
    setData(l.data);
  }, [onUnauthorized]);

  useEffect(() => {
    let alive = true;
    fetchAi().then((l) => { if (alive) apply(l); });
    return () => { alive = false; };
  }, [apply]);

  const toggle = async (enabled: boolean) => {
    setBusy(true);
    const r = await fetch("/api/admin/ai", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ enabled }) }).catch(() => null);
    setBusy(false);
    setConfirming(false);
    if (r?.status === 401) return onUnauthorized();
    if (!r?.ok) return setErr("Товчийг өөрчилж чадсангүй. Дахин оролдоно уу.");
    apply(await fetchAi());
  };

  if (err) return <section className="mb-6 rounded-3xl bg-white p-4 text-sm text-slate-600 ring-1 ring-slate-200">{err}</section>;
  if (!data) return <section className="mb-6 h-40 animate-pulse rounded-3xl bg-white ring-1 ring-slate-200" aria-label="AI хяналт ачаалж байна" />;

  const s = data.stats;
  const tiles: { label: string; value: number | string; tone?: string }[] = [
    { label: "Нийт тайлан", value: s.total },
    { label: "Claude бичсэн", value: s.by_status.ai_generated },
    { label: "Хамгаалалт татгалзсан", value: s.by_status.ai_rejected, tone: s.by_status.ai_rejected ? "text-red-700" : undefined },
    { label: "Шалгах анхааруулгатай", value: s.with_warnings, tone: s.with_warnings ? "text-amber-700" : undefined },
    { label: "Хязгаарт хүрсэн", value: s.by_status.ai_rate_limited },
    { label: "Алдаа", value: s.by_status.ai_error, tone: s.by_status.ai_error ? "text-red-700" : undefined },
  ];

  return (
    <section className="mb-6 rounded-3xl bg-white p-4 ring-1 ring-slate-200 md:p-5" aria-label="AI тайлбарын хяналт">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-1.5 text-lg font-black"><Icon name="sparkle" className="h-4 w-4 text-violet-600" />AI тайлбар</h2>
          <p className={`mt-1 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-bold ring-1 ${data.live ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-red-50 text-red-700 ring-red-200"}`}>
            <span className={`h-2 w-2 rounded-full ${data.live ? "bg-emerald-500" : "bg-red-500"}`} />
            {data.live ? "Ажиллаж байна — хэрэглэгчид Claude-ын тайлбар авч байна" : "Унтарсан — хэрэглэгчид «AI биш» хураангуй харж байна"}
          </p>
          {data.env_disabled && <p className="mt-2 text-xs text-slate-600">Vercel дээр <code>AI_REPORTS_ENABLED=false</code> тохируулсан тул энд асаах боломжгүй. Тэр тохиргоог устгаад redeploy хийнэ.</p>}
          {!data.key_configured && <p className="mt-2 text-xs text-slate-600">Серверт <code>ANTHROPIC_API_KEY</code> тохируулаагүй байна.</p>}
        </div>
        {!data.env_disabled && data.key_configured && (
          confirming ? (
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Баталгаажуулах">
              <span className="text-sm font-bold">{data.admin_enabled ? "AI-г унтраах уу?" : "AI-г асаах уу?"}</span>
              <button type="button" disabled={busy} onClick={() => toggle(!data.admin_enabled)}
                className={`rounded-full px-3 py-1.5 text-sm font-black text-white disabled:opacity-50 ${data.admin_enabled ? "bg-red-600 hover:bg-red-700" : "bg-emerald-600 hover:bg-emerald-700"}`}>
                {data.admin_enabled ? "Тийм, унтраа" : "Тийм, асаа"}
              </button>
              <button type="button" onClick={() => setConfirming(false)} className="rounded-full px-3 py-1.5 text-sm font-bold ring-1 ring-slate-300 hover:bg-slate-50">Болих</button>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirming(true)}
              className={`rounded-full px-4 py-2 text-sm font-black ring-1 ${data.admin_enabled ? "bg-white text-red-700 ring-red-300 hover:bg-red-50" : "bg-emerald-600 text-white ring-emerald-600 hover:bg-emerald-700"}`}>
              {data.admin_enabled ? "AI-г унтраах" : "AI-г асаах"}
            </button>
          )
        )}
      </div>
      <p className="mt-2 text-xs text-slate-500">Товч дарснаас хойш ~15 секундэд бүх хэрэглэгчид үйлчилнэ. Яаралтай үед: AI буруу зүйл бичих, зардал гэнэт өсөх, түлхүүр алдагдах.</p>

      <h3 className="mt-5 text-sm font-extrabold">Сүүлийн {s.days} хоног</h3>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-200">
            <div className={`text-2xl font-black tabular-nums ${t.tone ?? ""}`}>{t.value}</div>
            <div className="text-xs text-slate-600">{t.label}</div>
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs text-slate-500">
        Cache-ээс {s.cached} · унтраалттай үед {s.by_status.ai_disabled}
        {s.avg_ai_ms !== null && <> · Claude-ын дундаж хугацаа {(s.avg_ai_ms / 1000).toFixed(1)} сек</>}
        {" "}· Лог хувийн мэдээлэл, IP, байршлын цэг хадгалдаггүй.
      </p>

      {data.recent.length > 0 && (
        <details className="mt-4">
          <summary className="cursor-pointer text-sm font-bold text-slate-700">Сүүлийн {data.recent.length} тайлан</summary>
          <ul className="mt-2 divide-y divide-slate-100 text-sm">
            {data.recent.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-2 py-2">
                <time className="w-24 shrink-0 text-xs text-slate-500 tabular-nums" dateTime={r.created_at}>{fmt.format(new Date(r.created_at))}</time>
                <span className={`rounded-full px-2 py-0.5 text-xs font-bold ring-1 ${STATUS_TONE[r.status] ?? STATUS_TONE.ai_unavailable}`}>{STATUS_LABEL[r.status] ?? r.status}</span>
                <span className="text-xs text-slate-600">{getBusinessType(r.business_type)?.label ?? "Бизнес сонгоогүй"} · {r.location_count} газар · {r.radius_m} м</span>
                {r.cached && <span className="text-xs text-slate-500">cache</span>}
                {r.warning_count > 0 && <span className="inline-flex items-center gap-1 text-xs text-amber-700"><Icon name="warning" className="h-3 w-3" />{r.warning_count}</span>}
                {r.reason && r.status !== "ai_generated" && <span className="basis-full pl-26 text-xs text-slate-500 md:basis-auto md:pl-0">{r.reason}</span>}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
