// «Хүслийн жагсаалт» (Tsepu 12-19): «Манай хороонд ийм үйлчилгээ дутуу байна» — иргэд хүслээ үлдээнэ.
// Байршил: хэрэглэгч зөвшөөрвөл браузерын GPS → сервер хороог тодорхойлно → ЗӨВХӨН хорооны код хадгална.
// Координат, нэр, утас, имэйл, IP хадгалахгүй. Админ нь хороо × үйлчилгээгээр нэгтгэсэн эрэлтийг харна.
import { cleanMessage, khorooLabel, maskPersonal } from "./feedback.ts";

export const WISH_CATEGORIES = [
  { id: "coffee", label: "Кофе шоп" },
  { id: "restaurant", label: "Ресторан, хоолны газар" },
  { id: "grocery", label: "Хүнсний дэлгүүр" },
  { id: "pharmacy", label: "Эмийн сан" },
  { id: "kindergarten", label: "Цэцэрлэг" },
  { id: "fitness", label: "Фитнес, спорт заал" },
  { id: "beauty", label: "Үсчин, гоо сайхан" },
  { id: "clinic", label: "Эмнэлэг, шүдний эмнэлэг" },
  { id: "kids", label: "Хүүхдийн тоглоомын газар" },
  { id: "laundry", label: "Хими цэвэрлэгээ, угаалга" },
  { id: "bank", label: "Банк, ATM" },
  { id: "repair", label: "Засвар үйлчилгээ" },
  { id: "other", label: "Бусад" },
] as const;
export type WishCategory = (typeof WISH_CATEGORIES)[number]["id"];

export const OTHER_MAX = 60;
export const NOTE_MAX = 300;

export interface WishInput {
  category: WishCategory;
  other_text: string | null;
  note: string | null;
  khoroo: string;
  how: "gps" | "manual";
}
export interface WishRow extends WishInput { id: number; created_at: string }

export const wishLabel = (id: string) => WISH_CATEGORIES.find((c) => c.id === id)?.label ?? id;
const isCategory = (v: unknown): v is WishCategory => typeof v === "string" && WISH_CATEGORIES.some((c) => c.id === v);
export const KHOROO_ID = /^[A-Z]{2,5}-\d{2}$/;

const text = (v: unknown, max: number): string | null | false => {
  if (v == null || v === "") return null;
  if (typeof v !== "string") return false;
  const s = maskPersonal(cleanMessage(v));
  if (!s) return null;
  return [...s].length > max ? false : s;
};

export type WishParse =
  | { ok: true; value: Omit<WishInput, "khoroo" | "how">; where: { lat: number; lng: number } | { khoroo: string } }
  | { ok: true; bot: true }
  | { ok: false; error: "invalid" | "missing" | "too_long" | "no_place" };

/** Байршлыг (координат эсвэл гараар сонгосон хороо) тусад нь буцаана — сервер хороо болгоод координатыг хаяна. */
export function parseWish(raw: unknown): WishParse {
  if (!raw || typeof raw !== "object") return { ok: false, error: "invalid" };
  const o = raw as Record<string, unknown>;
  if (typeof o.website === "string" && o.website.trim() !== "") return { ok: true, bot: true };
  if (!isCategory(o.category)) return { ok: false, error: "missing" };
  const other = o.category === "other" ? text(o.other_text, OTHER_MAX) : null;
  const note = text(o.note, NOTE_MAX);
  if (other === false || note === false) return { ok: false, error: "too_long" };
  if (o.category === "other" && !other) return { ok: false, error: "missing" };
  const lat = Number(o.lat), lng = Number(o.lng);
  const where = typeof o.khoroo === "string" && KHOROO_ID.test(o.khoroo)
    ? { khoroo: o.khoroo }
    : o.lat != null && o.lng != null && Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
  if (!where) return { ok: false, error: "no_place" };
  return { ok: true, value: { category: o.category, other_text: other, note }, where };
}

// ── Админ тайлан ───────────────────────────────────────────────────────────

export interface WishSummary {
  n: number;
  gps_share: number | null;
  categories: { id: string; label: string; n: number }[];
  khoroos: { id: string; label: string; n: number; top: string }[];
  /** Хороо × үйлчилгээ — «энэ хороонд ийм үйлчилгээ дутмаг» (их хүсэлттэйгээс эхэлж). */
  pairs: { khoroo: string; khoroo_label: string; category: string; label: string; n: number }[];
}

export function summarizeWishes(rows: Pick<WishRow, "category" | "other_text" | "khoroo" | "how">[]): WishSummary {
  const labelOf = (r: Pick<WishRow, "category" | "other_text">) => (r.category === "other" && r.other_text ? `Бусад: ${r.other_text}` : wishLabel(r.category));
  const cat = new Map<string, number>(), kh = new Map<string, Map<string, number>>(), pair = new Map<string, { khoroo: string; category: string; label: string; n: number }>();
  for (const r of rows) {
    cat.set(r.category, (cat.get(r.category) ?? 0) + 1);
    const m = kh.get(r.khoroo) ?? new Map<string, number>();
    m.set(r.category, (m.get(r.category) ?? 0) + 1);
    kh.set(r.khoroo, m);
    const label = labelOf(r), key = `${r.khoroo}|${label}`;
    const p = pair.get(key) ?? { khoroo: r.khoroo, category: r.category, label, n: 0 };
    p.n++;
    pair.set(key, p);
  }
  const byN = <T extends { n: number }>(a: T, b: T) => b.n - a.n;
  return {
    n: rows.length,
    gps_share: rows.length ? Math.round((rows.filter((r) => r.how === "gps").length / rows.length) * 100) : null,
    categories: [...cat].map(([id, n]) => ({ id, label: wishLabel(id), n })).sort(byN),
    khoroos: [...kh].map(([id, m]) => {
      const top = [...m].sort((a, b) => b[1] - a[1])[0][0];
      return { id, label: khorooLabel(id) ?? id, n: [...m.values()].reduce((a, b) => a + b, 0), top: wishLabel(top) };
    }).sort(byN),
    pairs: [...pair.values()].map((p) => ({ ...p, khoroo_label: khorooLabel(p.khoroo) ?? p.khoroo })).sort(byN),
  };
}

/** Админ «CSV татах» — нэгтгэсэн эрэлт (хувь хүний мэдээлэл агуулахгүй). */
export function wishesCsv(s: WishSummary): string {
  const esc = (v: string | number) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  return ["Хороо,Код,Үйлчилгээ,Хүсэлтийн тоо", ...s.pairs.map((p) => [p.khoroo_label, p.khoroo, p.label, p.n].map(esc).join(","))].join("\n");
}
