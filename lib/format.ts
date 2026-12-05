export const mnt = (n: number | null | undefined) =>
  n == null ? "—" : `${Math.round(n).toLocaleString("en-US").replace(/,/g, " ")} ₮`;

/** 3 200 000 → "3.2 сая ₮", 850 000 → "850 мянга ₮" — уншихад хялбар */
export const mntShort = (n: number | null | undefined) => {
  if (n == null) return "—";
  if (n >= 1e6) return `${(n / 1e6).toFixed(1).replace(/\.0$/, "")} сая ₮`;
  if (n >= 1e3) return `${Math.round(n / 1e3)} мянга ₮`;
  return `${Math.round(n)} ₮`;
};

export const num = (n: number | null | undefined, d = 0) =>
  n == null ? "—" : n.toLocaleString("en-US", { maximumFractionDigits: d }).replace(/,/g, " ");

export const TIER_COLOR = { high: "#16a34a", mid: "#eab308", low: "#dc2626" } as const;
