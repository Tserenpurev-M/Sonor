export const mnt = (n: number | null | undefined) =>
  n == null ? "—" : `${Math.round(n).toLocaleString("en-US").replace(/,/g, " ")} ₮`;

export const num = (n: number | null | undefined, d = 0) =>
  n == null ? "—" : n.toLocaleString("en-US", { maximumFractionDigits: d }).replace(/,/g, " ");

export const TIER_COLOR = { high: "#16a34a", mid: "#eab308", low: "#dc2626" } as const;
export const TIER_LABEL = { high: "Сайн", mid: "Дунд", low: "Сул" } as const;

export const FIELD_LABEL: Record<string, string> = {
  poi: "POI (OSM)",
  population: "Хүн ам (1212.mn)",
  rent: "Түрээсийн зар",
  foot_traffic: "Хүний урсгал",
};
