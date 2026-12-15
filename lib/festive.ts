// 2026-12-15: Шинэ жилийн чимэглэл — зөвхөн тодорхой хугацаанд, Улаанбаатарын цагаар (UTC+8).
// Хугацаа дуусахад код устгахгүйгээр өөрөө алга болно.

/** 12/15 00:00-ээс 1/10 23:59 хүртэл (UB цаг) */
export function isFestive(now: Date): boolean {
  const ub = new Date(now.getTime() + 8 * 3_600_000);
  const m = ub.getUTCMonth() + 1;
  const d = ub.getUTCDate();
  return (m === 12 && d >= 15) || (m === 1 && d <= 10);
}

/** Шинэ жилийн тоолуурын бичвэр (UB цаг): «2027 он хүртэл 16 хоног» → 12/31 «Маргааш 2027 он» →
 *  1/1–1/10 «2027 он эхэллээ». Чимэглэлийн хугацаанаас гадуур null. */
export function newYearLabel(now: Date): string | null {
  if (!isFestive(now)) return null;
  const ub = new Date(now.getTime() + 8 * 3_600_000);
  const y = ub.getUTCFullYear();
  if (ub.getUTCMonth() === 0) return `${y} он эхэллээ`;
  const today = Date.UTC(y, ub.getUTCMonth(), ub.getUTCDate());
  const days = Math.round((Date.UTC(y + 1, 0, 1) - today) / 86_400_000);
  return days === 1 ? `Маргааш ${y + 1} он` : `${y + 1} он хүртэл ${days} хоног`;
}

/** Цасны ширхэгийн тоо — дэлгэцийн талбайгаар, утсан дээр цөөн (хурд), том дэлгэцэнд 40–110 */
export function snowCount(width: number, height: number): number {
  return Math.round(Math.min(110, Math.max(40, (width * height) / 14_000)));
}

/** Гүний давхарга: алс (жижиг, бүдэг, удаан) → ойр (том, бүдгэрсэн «bokeh»), болор ширхэг, гялбаа */
export type FlakeKind = "far" | "mid" | "near" | "crystal" | "sparkle";
export interface KindSpec { weight: number; size: [number, number]; alpha: [number, number]; speed: [number, number]; wind: number; spin: boolean; twinkle: boolean }
export const FLAKE_KINDS: Record<FlakeKind, KindSpec> = {
  far:     { weight: 44, size: [3, 5.5],  alpha: [0.45, 0.75],  speed: [12, 22], wind: 0.45, spin: false, twinkle: false },
  mid:     { weight: 30, size: [7, 11],   alpha: [0.85, 1],   speed: [22, 38], wind: 0.8,  spin: false, twinkle: false },
  near:    { weight: 7,  size: [12, 18],  alpha: [0.16, 0.3],  speed: [42, 62], wind: 1.3,  spin: false, twinkle: false },
  crystal: { weight: 12, size: [12, 20],  alpha: [0.75, 0.95], speed: [20, 34], wind: 0.9,  spin: true,  twinkle: false },
  sparkle: { weight: 7,  size: [7, 11],   alpha: [0.7, 1],     speed: [14, 26], wind: 0.7,  spin: false, twinkle: true },
};
const KIND_ORDER = Object.keys(FLAKE_KINDS) as FlakeKind[];
const TOTAL_WEIGHT = KIND_ORDER.reduce((a, k) => a + FLAKE_KINDS[k].weight, 0);
/** r ∈ [0,1) → жингээр давхарга сонгоно */
export function pickKind(r: number): FlakeKind {
  let x = r * TOTAL_WEIGHT;
  for (const k of KIND_ORDER) { x -= FLAKE_KINDS[k].weight; if (x < 0) return k; }
  return "far";
}

/** Хэрэглэгч цасыг унтраасныг санах түлхүүр (хувийн мэдээлэл биш — зөвхөн «off») */
export const SNOW_PREF_KEY = "bairshil.snow";
