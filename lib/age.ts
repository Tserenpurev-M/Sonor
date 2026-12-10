// ХҮН АМЫН НАСНЫ БҮЛЭГ — ҮСХ DT_NSO_0300_067V2, 2025 он, хороо бүрээр (Эхийн баримт).
// data/khoroo_age.json ← pipeline/age_nso.py. 15 таван жилийн бүлгийг энгийн 4 бүлэг болгоно.
// Бизнес бүрт «зорилтот нас» гэж таамаглахгүй — хэрэглэгч өөрөө дүгнэнэ.

export interface AgeRaw {
  meta: { source: string; table: string; url: string; year: number; bands: string[]; [k: string]: unknown };
  khoroos: Record<string, { total: number | null; groups: (number | null)[] }>;
}

export const AGE_GROUPS = [
  { label: "Хүүхэд (0–14)", bands: ["0-4", "5-9", "10-14"] },
  { label: "Залуу (15–34)", bands: ["15-19", "20-24", "25-29", "30-34"] },
  { label: "Дунд нас (35–59)", bands: ["35-39", "40-44", "45-49", "50-54", "55-59"] },
  { label: "Ахмад (60+)", bands: ["60-64", "65-69", "70+"] },
] as const;

export interface AgeSummary {
  total: number;
  groups: { label: string; count: number; share: number }[];
}

export function ageSummary(row: AgeRaw["khoroos"][string] | undefined, bands: string[]): AgeSummary | null {
  if (!row || row.total == null || row.total <= 0 || row.groups.some((x) => x == null)) return null;
  const by = new Map(bands.map((b, i) => [b, row.groups[i] as number]));
  const groups = AGE_GROUPS.map((g) => {
    const count = g.bands.reduce((s, b) => s + (by.get(b) ?? 0), 0);
    return { label: g.label, count, share: Math.round((count / row.total!) * 100) };
  });
  return { total: row.total, groups };
}
