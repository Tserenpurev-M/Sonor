"use client";

// /admin — сайтын нэргүй хэрэглээний статистик (Tsepu 12-16): хэдэн хүн орж, юу сонирхож байна вэ.
// Бүх график нэг цуврал → нэг өнгө, тоо нь бичгээр (өнгөнд найдахгүй), мөр бүр hover/title-тай.
import { useCallback, useEffect, useState } from "react";
import type { EventSummary } from "@/lib/analytics";
import { PRICE_LEVELS } from "@/lib/priceLevel";
import { Icon } from "./Icon";

type Loaded = { kind: "ok"; data: EventSummary } | { kind: "login" } | { kind: "error"; msg: string };

async function fetchStats(days: number): Promise<Loaded> {
  const r = await fetch(`/api/admin/analytics?days=${days}`, { cache: "no-store" }).catch(() => null);
  if (r?.status === 401) return { kind: "login" };
  if (r?.status === 503) return { kind: "error", msg: "Статистикийн сан серверт тохируулаагүй байна." };
  if (!r?.ok) return { kind: "error", msg: "Статистикийг ачаалж чадсангүй." };
  return { kind: "ok", data: await r.json() };
}

const BAR = "bg-sky-600 dark:bg-sky-400";
const pct = (n: number, of: number) => (of ? Math.round((n / of) * 100) : 0);

function Bars({ rows, total }: { rows: { label: string; n: number; note?: string }[]; total?: number }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  if (!rows.length) return <p className="text-sm text-slate-500">Одоогоор мэдээлэл алга.</p>;
  return (
    <ul className="space-y-1.5">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[minmax(0,12rem)_1fr_auto] items-center gap-2 text-sm" title={`${r.label}: ${r.n}${total ? ` (${pct(r.n, total)}%)` : ""}`}>
          <span className="truncate">{r.label}</span>
          <span className="h-2.5 rounded-full bg-slate-100">
            <span className={`block h-full rounded-full ${BAR}`} style={{ width: r.n ? `${Math.max(2, (r.n / max) * 100)}%` : 0 }} />
          </span>
          <span className="tabular-nums font-bold">{r.n}{total ? <span className="ml-1 text-xs font-normal text-slate-500">{pct(r.n, total)}%</span> : null}{r.note && <span className="ml-1 text-xs font-normal text-slate-500">{r.note}</span>}</span>
        </li>
      ))}
    </ul>
  );
}

function Daily({ days }: { days: EventSummary["by_day"] }) {
  const max = Math.max(1, ...days.map((d) => d.visits));
  return (
    <div>
      <div className="flex h-28 items-end gap-[2px]" role="img" aria-label="Өдөр бүрийн хандалт">
        {days.map((d) => (
          <div key={d.date} className="group relative flex h-full flex-1 items-end" title={`${d.date}: ${d.visits} хандалт`}>
            <div className={`w-full rounded-t ${d.visits ? BAR : "bg-slate-200"}`} style={{ height: d.visits ? `${(d.visits / max) * 100}%` : "2px" }} />
            <span className="pointer-events-none absolute -top-6 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded bg-slate-900 px-1.5 py-0.5 text-[11px] font-bold text-white group-hover:block dark:text-[#0f172a]">
              {d.date.slice(5)} · {d.visits}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-slate-500"><span>{days[0]?.date.slice(5)}</span><span>Дээд: {max}</span><span>{days.at(-1)?.date.slice(5)}</span></div>
    </div>
  );
}

export default function AdminAnalytics({ onUnauthorized }: { onUnauthorized: () => void }) {
  const [days, setDays] = useState(7);
  const [data, setData] = useState<EventSummary | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const apply = useCallback((l: Loaded) => {
    if (l.kind === "login") return onUnauthorized();
    if (l.kind === "error") return setErr(l.msg);
    setErr(null);
    setData(l.data);
  }, [onUnauthorized]);

  useEffect(() => {
    let alive = true;
    fetchStats(days).then((l) => { if (alive) apply(l); });
    return () => { alive = false; };
  }, [days, apply]);

  if (err) return <section className="mb-6 rounded-3xl bg-white p-4 text-sm text-slate-600 ring-1 ring-slate-200">{err}</section>;
  if (!data) return <section className="mb-6 h-40 animate-pulse rounded-3xl bg-white ring-1 ring-slate-200" aria-label="Статистик ачаалж байна" />;

  const f = data.funnel;
  const steps = [
    { label: "Сайтад орсон", n: f.visited },
    { label: "Бизнес сонгосон", n: f.business },
    { label: "Газар нээсэн", n: f.place_open },
    { label: "AI тайлбар авсан", n: f.ai_report },
    { label: "Түрээсийн зар руу орсон", n: f.rent_click },
  ];
  const priceTotal = data.price_levels.low + data.price_levels.mid + data.price_levels.high;
  const devTotal = data.devices.mobile + data.devices.desktop;
  const tiles = [
    { label: "Хандалт (таб нээлт)", value: data.visits },
    { label: "Газар нээсэн хүн", value: f.place_open },
    { label: "AI тайлбар авсан хүн", value: f.ai_report },
    { label: "Утаснаас", value: devTotal ? `${pct(data.devices.mobile, devTotal)}%` : "—" },
  ];

  return (
    <section className="mb-6 rounded-3xl bg-white p-4 ring-1 ring-slate-200 md:p-5" aria-label="Сайтын хандалт">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-1.5 text-lg font-black"><Icon name="chart" className="h-4 w-4 text-sky-600" />Сайтын хандалт</h2>
        <div role="radiogroup" aria-label="Хугацаа" className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
          {[7, 30].map((d) => (
            <button key={d} type="button" role="radio" aria-checked={days === d} onClick={() => setDays(d)}
              className={`rounded-lg px-3 py-1 text-xs font-extrabold ${days === d ? "bg-slate-900 text-white dark:text-[#0f172a]" : "text-slate-600 hover:bg-white"}`}>
              {d} хоног
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-200">
            <div className="text-2xl font-black tabular-nums">{t.value}</div>
            <div className="text-xs text-slate-600">{t.label}</div>
          </div>
        ))}
      </div>

      <h3 className="mt-5 text-sm font-extrabold">Өдөр бүр</h3>
      <div className="mt-2"><Daily days={data.by_day} /></div>

      <div className="mt-5 grid gap-5 md:grid-cols-2">
        <div>
          <h3 className="text-sm font-extrabold">Хэрэглэгч хаана хүртэл явж байна</h3>
          <p className="mb-2 text-xs text-slate-500">Сайтад орсон хүмүүсийн хэдэн хувь алхам бүрт хүрсэн</p>
          <Bars rows={steps.map((s) => ({ label: s.label, n: s.n }))} total={f.visited} />
        </div>
        <div>
          <h3 className="text-sm font-extrabold">Ямар бизнес нээх гэж байна</h3>
          <p className="mb-2 text-xs text-slate-500">«Бизнес сонгох» дарсан тоо</p>
          <Bars rows={data.businesses.map((b) => ({ label: b.label, n: b.n }))} />
        </div>
        <div>
          <h3 className="text-sm font-extrabold">Хамгийн их сонирхсон хороо</h3>
          <p className="mb-2 text-xs text-slate-500">Газрын дэлгэрэнгүй нээсэн тоо</p>
          <Bars rows={data.khoroos.map((k) => ({ label: k.name, n: k.n }))} />
        </div>
        <div>
          <h3 className="text-sm font-extrabold">Худалдан авах чадвар</h3>
          <p className="mb-2 text-xs text-slate-500">Газар нээх үед сонгосон байсан түвшин</p>
          <Bars rows={PRICE_LEVELS.map((l) => ({ label: l.label, n: data.price_levels[l.id] }))} total={priceTotal} />
          <h3 className="mt-4 text-sm font-extrabold">Хаанаас ирсэн</h3>
          <p className="mb-2 text-xs text-slate-500">Холбоос дарж орсон сайтын домэйн</p>
          <Bars rows={data.referrers.map((r) => ({ label: r.ref, n: r.n }))} total={data.visits} />
        </div>
      </div>
      <p className="mt-4 text-xs text-slate-500">
        Нэргүй: нэр, IP, байршлын цэг, cookie хадгалдаггүй. Нэг таб = нэг хандалт. Ботыг тоолохгүй. Нийт {data.events} үйлдэл.
      </p>
    </section>
  );
}
