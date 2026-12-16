"use client";

// Онооны дундын UI: тэмдэг (тоо + үг), задаргааны зураас, «Юу чухал вэ?» жин.
import { FIT_BAND_LABEL, FIT_HELP, WEIGHT_LABEL, ZONE_HELP, ZONE_LABEL, fitBand, fitColor, fitTextColor, type Fit, type FitKey, type Weight, type Zone } from "@/lib/fit";

const ZONE_STYLE: Record<Zone, string> = {
  city_center: "bg-indigo-50 text-indigo-800 ring-indigo-200",
  apartment: "bg-sky-50 text-sky-800 ring-sky-200",
  ger: "bg-amber-50 text-amber-900 ring-amber-200",
  sparse: "bg-stone-100 text-stone-700 ring-stone-300",
};
/** K-means хорооны төрлийн шошго. */
export function ZoneTag({ zone }: { zone: Zone | null }) {
  if (!zone) return null;
  return (
    <span title={`${ZONE_HELP[zone]}. Хороодыг хүн ам, худалдаа, буудлын тоогоор бүлэглэсэн (K-means), газрын байршлаар биш.`}
      className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 whitespace-nowrap ${ZONE_STYLE[zone]}`}>
      {ZONE_LABEL[zone]}
    </span>
  );
}

export const PART_COLOR: Record<FitKey, string> = {
  similar: "#1e40af", activity: "#db2777", density: "#0891b2", bus_access: "#7c3aed", low_competition: "#0d9488", spending: "#ca8a04", value_market: "#65a30d", budget: "#b45309",
};

/** Хэрэглэгчид ойлгомжтой нэр (жинг тохируулах үед). */
export const PRIORITY_LABEL: Record<FitKey, string> = {
  similar: "Ижил бизнес байдаг газартай төстэй байх",
  activity: "Худалдаа, үйлчилгээ идэвхтэй байх",
  density: "Хүн ам нягт байх",
  low_competition: "Ижил төрлийн газар цөөн байх",
  bus_access: "Автобусны буудал ойр байх",
  spending: "Худалдан авах чадвар өндөр байх",
  value_market: "Хямд үнэд тохирох хороолол байх",
  budget: "Түрээс төсөвт багтах",
};

export function FitBadge({ total, size = "md", label = true }: { total: number | null; size?: "sm" | "md" | "lg"; label?: boolean }) {
  const dim = size === "lg" ? "h-16 w-16 text-2xl" : size === "sm" ? "h-9 w-9 text-sm" : "h-12 w-12 text-lg";
  return (
    <span className="inline-flex shrink-0 flex-col items-center gap-0.5">
      <span className={`grid place-items-center rounded-2xl font-black tabular-nums shadow-sm ${dim}`}
        style={{ background: fitColor(total), color: fitTextColor(total) }} aria-label={total == null ? "Оноогүй" : `${total} оноо`}>
        {total ?? "—"}
      </span>
      {label && total != null && <span className="text-[10px] font-bold text-slate-500 whitespace-nowrap">{FIT_BAND_LABEL[fitBand(total)]}</span>}
    </span>
  );
}

/** Нийт оноо юунаас бүрдсэнийг харуулах зураас. */
export function FitBar({ fit }: { fit: Fit }) {
  return (
    <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-100" aria-hidden>
      {fit.parts.map((p) => <span key={p.key} style={{ width: `${p.points}%`, background: PART_COLOR[p.key] }} />)}
    </div>
  );
}

export function WeightControls({ weights, onChange, keys }: {
  weights: Record<FitKey, Weight>; onChange: (k: FitKey, w: Weight) => void; keys: FitKey[];
}) {
  return (
    <div className="space-y-2">
      {keys.map((k) => (
        <div key={k}>
          <div className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-700" title={FIT_HELP[k]}>
            <span className="h-2 w-2 rounded-full" style={{ background: PART_COLOR[k] }} />{PRIORITY_LABEL[k]}
          </div>
          <div className="grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1" role="group" aria-label={`${PRIORITY_LABEL[k]} — хэр чухал`}>
            {([0, 1, 2, 3] as Weight[]).map((w) => (
              <button key={w} type="button" aria-pressed={weights[k] === w} onClick={() => onChange(k, w)}
                className={`rounded-lg py-1.5 text-[11px] font-bold transition ${weights[k] === w ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-800"}`}>
                {WEIGHT_LABEL[w]}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Газрын зургийн тайлбарт: улаан → ногоон шатлал. */
export function FitLegendBar() {
  return (
    <span className="flex items-center gap-1.5">
      <span className="text-slate-500">Бага</span>
      <span className="inline-block h-2.5 w-16 rounded-full" style={{ background: "linear-gradient(90deg,#dc2626,#f97316,#facc15,#84cc16,#15803d)" }} />
      <span className="text-slate-500">Сайн</span>
    </span>
  );
}
