"use client";

// Онооны дундын UI: тэмдэг (тоо + үг), задаргааны зураас, «Юу чухал вэ?» жин.
import { FIT_BAND_LABEL, FIT_HELP, WEIGHT_LABEL, fitBand, fitColor, fitTextColor, type Fit, type FitKey, type Weight } from "@/lib/fit";

export const PART_COLOR: Record<FitKey, string> = {
  households: "#0369a1", low_competition: "#0d9488", bus_access: "#7c3aed", budget: "#b45309",
};

/** Хэрэглэгчид ойлгомжтой нэр (жинг тохируулах үед). */
export const PRIORITY_LABEL: Record<FitKey, string> = {
  households: "Олон өрхтэй байх",
  low_competition: "Ижил төрлийн газар цөөн байх",
  bus_access: "Автобусны буудал ойр байх",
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
                className={`rounded-lg py-1.5 text-[11px] font-bold transition ${weights[k] === w ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}>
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
