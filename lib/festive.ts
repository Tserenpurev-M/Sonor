// 2026-12-15: Шинэ жилийн чимэглэл — зөвхөн тодорхой хугацаанд, Улаанбаатарын цагаар (UTC+8).
// Хугацаа дуусахад код устгахгүйгээр өөрөө алга болно.

/** 12/15 00:00-ээс 1/10 23:59 хүртэл (UB цаг) */
export function isFestive(now: Date): boolean {
  const ub = new Date(now.getTime() + 8 * 3_600_000);
  const m = ub.getUTCMonth() + 1;
  const d = ub.getUTCDate();
  return (m === 12 && d >= 15) || (m === 1 && d <= 10);
}

/** Цасны ширхэгийн тоо — дэлгэцийн талбайгаар, утсан дээр цөөн (хурд), том дэлгэцэнд дээд тал нь 90 */
export function snowCount(width: number, height: number): number {
  return Math.round(Math.min(90, Math.max(24, (width * height) / 16_000)));
}

/** Хэрэглэгч цасыг унтраасныг санах түлхүүр (хувийн мэдээлэл биш — зөвхөн «off») */
export const SNOW_PREF_KEY = "bairshil.snow";
