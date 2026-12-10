"use client";

// Нэг газрын дэлгэрэнгүй: оноо + «Яагаад?» (энгийн өгүүлбэр) → unegui.mn идэвхтэй зар (гол үйлдэл) →
// харьцуулах / AI тайлбар → хүн ам → ойр орчим. Хамгийн чухал нь дээрээ.

import { useState } from "react";
import type { LocationAnalysis, Radius } from "@/lib/analysis";
import { RADII } from "@/lib/analysis";
import { POI_LABEL, getBusinessType } from "@/lib/businessTypes";
import { dist, num, radiusLabel } from "@/lib/format";
import { accuracyLabel } from "@/lib/geolocate";
import { POI_KINDS } from "@/lib/types";
import { ZONE_LABEL, type Fit, type FitKey, type KhorooFacts } from "@/lib/fit";
import { listingHref, priceLabel, uneguiSearchUrl, LISTING_TYPE_LABEL, type ListingType, type ListingWithFacts } from "@/lib/listings";
import { FitBadge, PART_COLOR, ZoneTag } from "./fit-ui";
import { BreakEvenCard, FactTag, StatusLegend } from "./evidence-ui";
import ComparePanel from "./ComparePanel";
import ReportPanel, { type ReportRequest } from "./ReportPanel";

interface Props {
  analysis: LocationAnalysis | null;
  loading: boolean;
  error: string | null;
  via: "map" | "list" | "gps" | "listing" | null;
  accuracy: number | null;
  fit: Fit | null;
  facts: KhorooFacts | null;
  businessType: string | null;
  radius: Radius;
  onRadius: (r: Radius) => void;
  listingType: ListingType | "all";
  nearbyListings: (ListingWithFacts & { distance_m: number })[];
  onFocusListing: (id: string) => void;
  onBack: () => void;
  onChooseKhoroo: (id: string) => void;
  onFocusPoi: (id: string) => void;
  onPin: () => void;
  pinned: { name: string; analysis: LocationAnalysis | null; fit: Fit | null } | null;
  onUnpin: () => void;
  report: ReportRequest | null;
  onMethod: () => void;
}

export default function PlaceDetail(p: Props) {
  const a = p.analysis;
  const bt = getBusinessType(p.businessType);
  return (
    <div className="p-4 animate-slide-in">
      <button type="button" onClick={p.onBack} className="mb-3 inline-flex items-center gap-1 text-sm font-bold text-sky-700 hover:text-sky-900">
        ← Жагсаалт руу буцах
      </button>

      {p.loading && <div className="space-y-2" aria-busy>{[0, 1, 2].map((i) => <div key={i} className="h-20 animate-pulse rounded-2xl bg-slate-100" />)}</div>}
      {p.error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">Мэдээлэл ачаалж чадсангүй: {p.error}</p>}

      {a && !p.loading && (
        <div className="space-y-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-2xl font-black leading-tight">{a.khoroo?.name ?? "Сонгосон цэг"}</h2>
              {p.facts && <ZoneTag zone={p.facts.zone} />}
            </div>
            <p className="text-xs text-slate-500">
              {p.via === "gps" ? <>📍 Таны одоогийн байршил{p.accuracy != null && ` (${accuracyLabel(p.accuracy)})`}</>
                : p.via === "list" ? "Хорооны төв хэсэг"
                : p.via === "listing" ? "Түрээсийн зарын байршил"
                : "Газрын зураг дээр сонгосон цэг"}
            </p>
          </div>

          <KhorooNotice a={a} onChoose={p.onChooseKhoroo} />

          {p.fit && p.facts && <WhyCard fit={p.fit} facts={p.facts} bizLabel={bt?.label ?? null} onMethod={p.onMethod} />}

          <RentCta a={a} type={p.listingType} items={p.nearbyListings} onFocus={p.onFocusListing} />

          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={p.onPin} disabled={!a.khoroo}
              className="rounded-xl bg-white px-3 py-2.5 text-sm font-bold ring-1 ring-slate-300 hover:bg-slate-50 disabled:opacity-50">
              ⇄ Өөр газартай харьцуулах
            </button>
            <a href="#ai-report" className="rounded-xl bg-white px-3 py-2.5 text-center text-sm font-bold ring-1 ring-slate-300 hover:bg-slate-50">
              🤖 AI тайлбар
            </a>
          </div>

          {p.pinned && (
            <section className="rounded-2xl bg-pink-50/50 p-3 ring-1 ring-pink-200" aria-label="Харьцуулалт">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-extrabold">⇄ {p.pinned.name}-тэй харьцуулалт</h3>
                <button type="button" onClick={p.onUnpin} className="text-xs font-bold text-pink-700 underline">Хаах</button>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 text-center">
                <div className="rounded-xl bg-white p-2 ring-1 ring-slate-200">
                  <div className="truncate text-xs font-bold text-slate-600">{a.khoroo?.name ?? "Энэ газар"}</div>
                  <div className="mt-1 flex justify-center"><FitBadge total={p.fit?.total ?? null} size="sm" /></div>
                </div>
                <div className="rounded-xl bg-white p-2 ring-1 ring-slate-200">
                  <div className="truncate text-xs font-bold text-slate-600">{p.pinned.name}</div>
                  <div className="mt-1 flex justify-center"><FitBadge total={p.pinned.fit?.total ?? null} size="sm" /></div>
                </div>
              </div>
              {p.pinned.analysis ? <div className="mt-2"><ComparePanel a={a} b={p.pinned.analysis} embedded /></div>
                : <div className="mt-2 h-16 animate-pulse rounded-xl bg-white" />}
            </section>
          )}

          <BreakEvenCard />

          <People a={a} />
          <Nearby a={a} radius={p.radius} onRadius={p.onRadius} sameKinds={bt?.sameCategoryKinds ?? []} onFocus={p.onFocusPoi} />

          <div id="ai-report" className="scroll-mt-4"><ReportPanel request={p.report} embedded /></div>

          <StatusLegend />

          <p className="text-[11px] leading-snug text-slate-400">
            Хорооны хил албан бус. Ойр орчмын газрууд OpenStreetMap-д бүртгэгдсэн хэсэг нь л. Зай нь шулуун зай. Оноо нь таны шалгуурын харьцуулалт — ашиг, борлуулалтын баталгаа биш.
          </p>
        </div>
      )}
    </div>
  );
}

function KhorooNotice({ a, onChoose }: { a: LocationAnalysis; onChoose: (id: string) => void }) {
  const r = a.khoroo_resolution;
  if (r.status === "ambiguous_boundary") {
    return (
      <div className="rounded-2xl bg-amber-50 p-3 text-sm ring-1 ring-amber-200" role="status">
        <div className="font-extrabold text-amber-900">Энэ цэг аль хороонд хамаарах нь тодорхойгүй</div>
        <p className="mt-0.5 text-amber-900">Хоёр хорооны хил давхацсан газар байна. Аль хороог үзэхээ сонгоно уу:</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {r.candidates.map((c) => (
            <button key={c.id} type="button" onClick={() => onChoose(c.id)}
              className="rounded-lg bg-white px-3 py-1.5 text-xs font-bold ring-1 ring-amber-300 hover:bg-amber-100">{c.name}</button>
          ))}
        </div>
      </div>
    );
  }
  if (!a.khoroo) {
    return <div className="rounded-2xl bg-slate-100 p-3 text-sm text-slate-700" role="status">Энэ цэг хотын хорооны хилээс гадна байна. Оноо, хүн амын мэдээлэл гарахгүй.</div>;
  }
  return null;
}

function whyText(key: FitKey, v: number, f: KhorooFacts, bizLabel: string | null): string {
  const what = bizLabel ?? "Ижил төрлийн газар";
  if (key === "density") return `1 км²-т ${num(Math.round(f.households_per_km2 ?? 0))} өрх — хороодын ${v}%-аас нягт`;
  if (key === "activity") return `Бусад худалдаа, үйлчилгээ ${f.other_commerce} — нягтаараа хороодын ${v}%-аас идэвхтэй`;
  if (key === "similar" && f.model) {
    const P = (x: number) => Math.round(x * 100);
    return `Статистик загвар: ${what.toLowerCase()} байх магадлал ${P(f.model.p)}% (90% интервал ${P(f.model.lo)}–${P(f.model.hi)}%) — хороодын ${v}%-аас өндөр`;
  }
  if (key === "low_competition") {
    if (f.same_category === 0) return `${what} OpenStreetMap-д бүртгэгдээгүй (бусад ${f.other_commerce} газрын дунд) — өрсөлдөөн бага байж магадгүй`;
    const share = Math.round(((f.same_category ?? 0) / Math.max(1, (f.same_category ?? 0) + f.other_commerce)) * 100);
    return `${what} ${f.same_category} — худалдааны газруудын ${share}%; хороодын ${v}%-аас бага эзлэх хувь`;
  }
  if (key === "bus_access") return `Автобусны буудал ${f.bus_stops} — нягтаараа хороодын ${v}%-аас дээгүүр`;
  return `Түрээс төсөвт багтах байдал: ${v}/100`;
}

function WhyCard({ fit, facts, bizLabel, onMethod }: { fit: Fit; facts: KhorooFacts; bizLabel: string | null; onMethod: () => void }) {
  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200" aria-label="Таны шалгуураар оноо">
      <div className="flex items-center gap-4">
        <FitBadge total={fit.total} size="lg" />
        <div>
          <div className="text-xs font-bold uppercase tracking-wide text-slate-500">Таны шалгуураар</div>
          <div className="text-sm text-slate-700">{fit.insufficient
            ? "Нотолгоо хангалтгүй тул нийт оноо гаргаагүй"
            : "204 хороотой харьцуулсан оноо (100 хүртэл)"}</div>
        </div>
      </div>
      {facts.zone === "sparse" && (
        <p className="mt-3 rounded-xl bg-stone-100 p-2.5 text-xs text-stone-800">
          <b>{ZONE_LABEL.sparse}:</b> {num(facts.households)} өрх амьдардаг ч {num(Math.round(facts.area_km2 ?? 0))} км² талбайд тархсан
          (1 км²-т {num(Math.round(facts.households_per_km2 ?? 0))}). Өрхийн тоо олон харагдсан ч ихэнх хүн ойр биш.
        </p>
      )}
      {fit.insufficient && (
        <p className="mt-3 rounded-xl bg-slate-100 p-2.5 text-xs text-slate-700" role="status">
          Таны чухал гэж сонгосон зүйлсийн талаас илүүд нь энэ газрын мэдээлэл алга. Дутуу мэдээлэл дээр оноо
          гаргавал төөрөгдүүлэх тул нийт оноог нуув. Байгаа мэдээллийг доор харуулав.
        </p>
      )}
      <h3 className="mt-3 text-sm font-extrabold">{fit.insufficient ? "Байгаа мэдээлэл" : "Яагаад ийм оноотой вэ?"}</h3>
      <ul className="mt-1.5 space-y-1.5">
        {fit.parts.map((pt) => (
          <li key={pt.key} className="flex items-start gap-2 text-sm">
            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: PART_COLOR[pt.key] }} />
            <span className="flex-1 leading-snug">{pt.value == null
              ? pt.key === "low_competition" ? `${pt.label}: худалдааны газар 5-аас цөөн тул тооцоогүй` : `${pt.label}: мэдээлэл алга`
              : whyText(pt.key, pt.value, facts, bizLabel)}{" "}<FactTag k={pt.key} value={pt.value} /></span>
            {!fit.insufficient && <span className="shrink-0 font-black tabular-nums text-slate-700">+{Math.round(pt.points)}</span>}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[11px] text-slate-500">
        Аль нь хэр чухлыг дээрх «Юу чухал вэ?» хэсэгт өөрчилж болно.{" "}
        <button type="button" onClick={onMethod} className="font-bold text-sky-700 underline">📊 Оноо хэрхэн бодогддог вэ?</button>
      </p>
    </section>
  );
}

function RentCta({ a, type, items, onFocus }: {
  a: LocationAnalysis; type: ListingType | "all"; items: (ListingWithFacts & { distance_m: number })[]; onFocus: (id: string) => void;
}) {
  const link = uneguiSearchUrl(type, a.khoroo);
  const what = type === "all" ? "түрээсийн зар" : LISTING_TYPE_LABEL[type].toLowerCase();
  return (
    <section aria-label="Түрээсийн зар">
      <a href={link.url} target="_blank" rel="noopener noreferrer"
        className="flex items-center justify-between gap-3 rounded-2xl bg-amber-500 px-4 py-3.5 text-white shadow-sm transition hover:bg-amber-600 active:scale-[0.99]">
        <span>
          <span className="block text-base font-black leading-tight">Энд түрээсийн зар үзэх</span>
          <span className="block text-xs text-amber-50">
            {link.scope === "khoroo" ? `${a.khoroo?.name} · идэвхтэй ${what} · unegui.mn` : `Улаанбаатар · ${what} · unegui.mn`}
          </span>
        </span>
        <span className="text-2xl" aria-hidden>↗</span>
      </a>
      {items.length > 0 && (
        <ul className="mt-2 divide-y divide-slate-100 rounded-2xl bg-white ring-1 ring-slate-200">
          {items.map((l) => (
            <li key={l.id} className="flex items-center gap-2 px-3 py-2">
              <button type="button" onClick={() => onFocus(l.id)} className="min-w-0 flex-1 text-left">
                <span className="block truncate text-sm font-semibold">{l.title}</span>
                <span className="block text-xs text-slate-500">{priceLabel(l.price_mnt)}{l.area_m2 != null && ` · ${l.area_m2} м²`} · {dist(l.distance_m)} · ✓ шалгасан {l.seen_at}</span>
              </button>
              <a href={listingHref(l, a.khoroo)} target="_blank" rel="noopener noreferrer" className="shrink-0 text-xs font-extrabold text-amber-700 underline">Үзэх ↗</a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function People({ a }: { a: LocationAnalysis }) {
  const ok = a.population.status === "verified";
  const rp = a.radius_population;
  const age = a.population.age;
  if (!ok && rp.value == null) return null;
  return (
    <section aria-label="Хүн ам">
      {rp.value != null && (
        <div className="mb-3 rounded-2xl bg-white p-3 ring-1 ring-slate-200">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-2xl font-black tabular-nums">≈ {num(roundPeople(rp.value))}</div>
              <div className="text-xs text-slate-500">хүн энэ цэгээс {radiusLabel(rp.radius_m)} дотор амьдардаг</div>
            </div>
            <FactTag k="radius_population" value={rp.value} />
          </div>
          <p className="mt-1 text-[11px] leading-snug text-slate-400">
            WorldPop 2025 тооцоо — хорооны хилээс хамаарахгүй. Доорх «Ойр орчим» хэсгийн зайг өөрчилбөл энэ тоо ч өөрчлөгдөнө.
          </p>
        </div>
      )}
      {ok && (
        <>
          <h3 className="text-sm font-extrabold">Энэ хороонд</h3>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            <div className="rounded-2xl bg-white p-3 ring-1 ring-slate-200">
              <div className="text-2xl font-black tabular-nums">{num(a.population.population)}</div>
              <div className="text-xs text-slate-500">хүн амьдардаг</div>
              <div className="mt-1"><FactTag k="population" value={a.population.population} /></div>
            </div>
            <div className="rounded-2xl bg-white p-3 ring-1 ring-slate-200">
              <div className="text-2xl font-black tabular-nums">{num(a.population.households)}</div>
              <div className="text-xs text-slate-500">өрх</div>
              <div className="mt-1"><FactTag k="households" value={a.population.households} /></div>
            </div>
          </div>
          {age && (
            <div className="mt-2 rounded-2xl bg-white p-3 ring-1 ring-slate-200">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold text-slate-600">Насаар</div>
                <FactTag k="age" value={age.total} />
              </div>
              <div className="mt-2 flex h-2.5 w-full overflow-hidden rounded-full" aria-hidden>
                {age.groups.map((g, i) => <span key={g.label} style={{ width: `${g.share}%`, background: AGE_COLOR[i] }} />)}
              </div>
              <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1">
                {age.groups.map((g, i) => (
                  <li key={g.label} className="flex items-center gap-1.5 text-xs">
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: AGE_COLOR[i] }} />
                    <span className="flex-1 truncate text-slate-600">{g.label}</span>
                    <span className="font-black tabular-nums">{g.share}%</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="mt-1 text-[11px] text-slate-400">Үндэсний статистикийн хороо, 2025 он. Хорооны нийт тоо.</p>
        </>
      )}
    </section>
  );
}

const AGE_COLOR = ["#38bdf8", "#6366f1", "#0d9488", "#f59e0b"];
/** Загварчилсан тоог хэт нарийн харагдуулахгүй: 1 000-аас их бол 100-аар, бусад нь 10-аар бөөрөнхийлнө. */
const roundPeople = (v: number) => (v >= 1000 ? Math.round(v / 100) * 100 : Math.round(v / 10) * 10);

function Nearby({ a, radius, onRadius, sameKinds, onFocus }: {
  a: LocationAnalysis; radius: Radius; onRadius: (r: Radius) => void; sameKinds: string[]; onFocus: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(30);
  const poi = a.poi;
  const cats = POI_KINDS.filter((k) => poi.by_category[k] > 0)
    .sort((x, y) => Number(sameKinds.includes(y)) - Number(sameKinds.includes(x)) || poi.by_category[y] - poi.by_category[x]);
  return (
    <section aria-label="Ойр орчимд юу байна">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-extrabold">Ойр орчимд юу байна?</h3>
        <div className="flex rounded-xl bg-slate-100 p-0.5" role="group" aria-label="Хэр ойрыг харах">
          {RADII.map((r) => (
            <button key={r} type="button" aria-pressed={radius === r} onClick={() => onRadius(r)}
              className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${radius === r ? "bg-white shadow-sm" : "text-slate-500"}`}>{radiusLabel(r)}</button>
          ))}
        </div>
      </div>
      <p className="text-xs text-slate-500">Энэ цэгээс {radiusLabel(radius)} дотор OpenStreetMap-д бүртгэлтэй {num(poi.total)} газар</p>
      {cats.length > 0 && (
        <div className="mt-2 grid grid-cols-2 gap-1.5">
          {cats.map((k) => (
            <div key={k} className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs ${sameKinds.includes(k) ? "bg-sky-50 font-bold ring-1 ring-sky-300" : "bg-white ring-1 ring-slate-200"}`}>
              <span className="truncate">{POI_LABEL[k]}</span>
              <span className="ml-2 font-black tabular-nums">{poi.by_category[k]}</span>
            </div>
          ))}
        </div>
      )}
      {sameKinds.length > 0 && <p className="mt-1 text-[11px] text-slate-500">Цэнхэр хүрээтэй нь таны бизнестэй ижил төрлийн газрууд.</p>}
      {poi.records.length > 0 && (
        <button type="button" onClick={() => setOpen((o) => !o)} className="mt-2 text-xs font-bold text-sky-700 underline underline-offset-2">
          {open ? "Нэрсийг нуух" : `Газруудын нэрийг харах (${poi.records.length})`}
        </button>
      )}
      {open && (
        <>
          <ul className="mt-2 divide-y divide-slate-100 rounded-2xl bg-white ring-1 ring-slate-200">
            {poi.records.slice(0, shown).map((r) => (
              <li key={r.record_id}>
                <button type="button" onClick={() => onFocus(r.record_id)} className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm hover:bg-slate-50">
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate ${r.name ? "font-semibold" : "italic text-slate-400"}`}>{r.name ?? "Нэр бүртгэгдээгүй"}</span>
                    <span className="block text-[11px] text-slate-500">{POI_LABEL[r.category]}</span>
                  </span>
                  <span className="shrink-0 text-xs tabular-nums text-slate-500">{dist(r.distance_m)}</span>
                </button>
              </li>
            ))}
          </ul>
          {poi.records.length > shown && (
            <button type="button" onClick={() => setShown((s) => s + 50)} className="mt-2 w-full rounded-xl bg-slate-100 py-2 text-xs font-bold">Дахиад</button>
          )}
        </>
      )}
    </section>
  );
}
