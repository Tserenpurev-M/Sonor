/** 12345 → "12 345"; null → "—" (0 болгохгүй) */
export const num = (n: number | null | undefined) =>
  n == null ? "—" : n.toLocaleString("en-US").replace(/,/g, " ");

/** 850 → "850 м", 1240 → "1.2 км" */
export const dist = (m: number) => (m < 1000 ? `${m} м` : `${(m / 1000).toFixed(1).replace(/\.0$/, "")} км`);

export const radiusLabel = (m: number) => (m < 1000 ? `${m} м` : `${m / 1000} км`);

/** Байршлын өнгө (А / Б) — эрэмбэ биш, зөвхөн ялгах тэмдэг */
export const SIDE_COLOR = { A: "#2563eb", B: "#db2777" } as const;

/** Сонгосон бизнестэй ижил төрлийн газар (өрсөлдөгч) — бүлгийн өнгөнөөс тод ялгарна (Tsepu 12-19). */
export const SAME_COLOR = "#f97316";

/** POI бүлгийн өнгө */
export const GROUP_COLOR = { commerce: "#059669", institution: "#0284c7", mixed: "#7c3aed" } as const;
