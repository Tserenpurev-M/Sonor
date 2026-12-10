// unegui.mn ТҮРЭЭСИЙН ЗАР — шүүлтүүр, unegui рүү үсрэх холбоос, зарын орчны баримт.
//
// Эх: data/rent_listings.json ← pipeline/raw/unegui_listings.csv (pipeline/listings.py).
// unegui.mn манай скриптийг Cloudflare-ээр хаасан тул зарыг автоматаар ТАТАХГҮЙ (хаалтыг тойрохгүй):
// баг гараар нэмнэ, эсвэл хайлтын системийн индексээс олсон зарыг «шалгаагүй» гэж тэмдэглэнэ.
//
// Оноо, AI дүгнэлт БАЙХГҮЙ. Зар бүрийн хажууд баримт (хорооны өрх, ойрын ижил ангилал, буудал) л гарна;
// хэрэглэгч аль баримтаар эрэмбэлэхээ өөрөө сонгоно.

import { haversineMeters } from "./geo.ts";
import { assignPoint, nearbyPois, type AnalysisContext } from "./analysis.ts";
import { getBusinessType } from "./businessTypes.ts";

export type ListingType = "office" | "retail";

export interface RentListing {
  id: string;
  type: ListingType;
  title: string;
  /** Сарын нийт түрээс ₮. price_basis = per_m2_x_area бол м² үнэ × талбайгаар бодсон. */
  price_mnt: number | null;
  price_basis: "monthly" | "per_m2_x_area" | null;
  area_m2: number | null;
  lat: number;
  lng: number;
  location_precision: "building" | "area";
  location_note: string;
  url: string | null;
  link_kind: "ad" | "area_search" | null;
  source: "team" | "search_index";
  seen_at: string;
}

export const LISTING_TYPE_LABEL: Record<ListingType, string> = {
  office: "Оффис",
  retail: "Худалдаа, үйлчилгээний талбай",
};

// ── Шүүлтүүр ────────────────────────────────────────────────────────────────

export interface ListingFilter {
  type: ListingType | "all";
  maxPrice: number | null; // ₮/сар
  minArea: number | null;  // м²
  maxArea: number | null;
}

export const PRICE_OPTIONS = [null, 2_000_000, 3_000_000, 5_000_000, 8_000_000, 10_000_000] as const;
export const AREA_OPTIONS: { id: string; label: string; min: number | null; max: number | null }[] = [
  { id: "any", label: "Бүх хэмжээ", min: null, max: null },
  { id: "s", label: "50 м² хүртэл", min: null, max: 50 },
  { id: "m", label: "50–100 м²", min: 50, max: 100 },
  { id: "l", label: "100–200 м²", min: 100, max: 200 },
  { id: "xl", label: "200 м²+", min: 200, max: null },
];

/** Бизнесийн ангиллаас ямар зар хэрэгтэйг таана: кофе/ресторан/дэлгүүр → талбай, оффис → оффис. */
export function listingTypeFor(businessId: string | null): ListingType | "all" {
  if (businessId === "coffee" || businessId === "restaurant" || businessId === "retail") return "retail";
  if (businessId === "office_service") return "office";
  return "all";
}

export function matchesFilter(l: RentListing, f: ListingFilter): boolean {
  if (f.type !== "all" && l.type !== f.type) return false;
  // Үнэ/талбай тодорхойгүй зарыг тухайн шүүлтүүр идэвхтэй үед харуулахгүй (тааруулж хэлэхгүй)
  if (f.maxPrice != null && (l.price_mnt == null || l.price_mnt > f.maxPrice)) return false;
  if (f.minArea != null && (l.area_m2 == null || l.area_m2 < f.minArea)) return false;
  if (f.maxArea != null && (l.area_m2 == null || l.area_m2 > f.maxArea)) return false;
  return true;
}

export function parseFilter(u: URLSearchParams): ListingFilter {
  const t = u.get("type");
  const n = (k: string) => {
    const v = u.get(k);
    if (v == null || v === "") return null;
    const x = Number(v);
    return Number.isFinite(x) && x >= 0 ? x : null;
  };
  return { type: t === "office" || t === "retail" ? t : "all", maxPrice: n("maxPrice"), minArea: n("minArea"), maxArea: n("maxArea") };
}

export function filterToQuery(f: ListingFilter): URLSearchParams {
  const q = new URLSearchParams({ type: f.type });
  if (f.maxPrice != null) q.set("maxPrice", String(f.maxPrice));
  if (f.minArea != null) q.set("minArea", String(f.minArea));
  if (f.maxArea != null) q.set("maxArea", String(f.maxArea));
  return q;
}

// ── unegui.mn холбоос ───────────────────────────────────────────────────────

const UNEGUI_RENT = "https://www.unegui.mn/l-hdlh/l-hdlh-treesllne/";
const UNEGUI_CATEGORY: Record<ListingType, string> = {
  office: "azhlyin-bajroffis/",
  retail: "hudaldaa-jlchilgeenij-talbaj-treesllne/",
};

// unegui.mn-ийн хорооны хаяг дүүрэг бүрт өөр бичигдэнэ. Хэв маягийг хайлтын системийн индексээс авч (2026-12-09),
// 2026-12-10-нд Chrome дээр гараар шалгасан: SBD-9, CHD-2, BGD-16, KHUD-18, SKHD-38, BN-3 хоёр ангиллаар зөв хороо,
// зөв ангилал, зарын байршил бүгд тухайн хороонх. Бусад хороо нь ижил хэв маягтай гэж үзсэн (бүгдийг шалгаагүй).
const KHOROO_SLUG: Record<string, (n: number) => string> = {
  SBD: (n) => `sukhbaatar-khoroo-${n}`,
  CHD: (n) => `chingeltey-khoroo-${n}`,
  BN: (n) => `baganuur-khoroo-${n}`,
  BGD: (n) => `bayangol-horoo-${n}`,
  KHUD: (n) => `han-uul-horoo-${n}`,
  SKHD: (n) => `songinohajrhan-horoo-${n}`,
};
// Баянзүрх: хорооны хаяг жигд биш («bayanzүrh-horoo-N» нь шүүлтгүй «Бүх зарууд» нээдэг; «10horoo» ч мөн).
// unegui-ийн өөрийн хуудсанд «Баянзүрх, Хороо N» гэж харагдсан, эсвэл шалгаж баталсан хаягууд л; бусад нь дүүрэг бүхэлдээ.
const BZD_VERIFIED: Record<number, string> = {
  4: "4horoo", 10: "bayanzurh10horoo", 13: "13horoo", 14: "14horoo", 25: "25horoo", 26: "26horoo", 36: "36horoo", 42: "42horoo",
};
const DISTRICT_SLUG: Record<string, { slug: string; name: string }> = { BZD: { slug: "bayanzrh", name: "Баянзүрх" } };
/** «ulan-bator» нь unegui дээр Сүхбаатар ДҮҮРЭГ — хот бүхэлдээ нь «ulaanbaatar» (2026-12-10 шалгасан). */
const CITY_SLUG = "ulaanbaatar";

export interface UneguiLink { url: string; scope: "khoroo" | "district" | "city"; label: string; caption: string }

/** Тухайн хорооны (баталгаатай хаяггүй бол дүүргийн, эсвэл хотын) түрээсийн зарын хайлт unegui.mn дээр. */
export function uneguiSearchUrl(type: ListingType | "all", khoroo: { id: string; name: string } | null): UneguiLink {
  const cat = type === "all" ? "" : UNEGUI_CATEGORY[type];
  const what = type === "all" ? "түрээсийн зар" : `${LISTING_TYPE_LABEL[type].toLowerCase()}`;
  const m = khoroo ? /^([A-Z]+)-(\d+)$/.exec(khoroo.id) : null;
  const d = m?.[1], n = m ? Number(m[2]) : NaN;
  const slug = d && KHOROO_SLUG[d] ? KHOROO_SLUG[d](n) : d === "BZD" ? BZD_VERIFIED[n] ?? null : null;
  if (khoroo && slug)
    return { url: `${UNEGUI_RENT}${cat}${slug}/`, scope: "khoroo", label: `${khoroo.name}: unegui.mn дээрх бүх ${what}`, caption: `${khoroo.name} · идэвхтэй ${what} · unegui.mn` };
  const dist = d ? DISTRICT_SLUG[d] : undefined;
  if (dist)
    return { url: `${UNEGUI_RENT}${cat}${dist.slug}/`, scope: "district", label: `${dist.name} дүүрэг: unegui.mn дээрх бүх ${what}`,
      caption: `${dist.name} дүүрэг бүхэлдээ · ${what} · unegui.mn (энэ хорооны шүүлт тэнд алга)` };
  return { url: `${UNEGUI_RENT}${cat}${CITY_SLUG}/`, scope: "city", label: `Улаанбаатар: unegui.mn дээрх бүх ${what}`, caption: `Улаанбаатар бүхэлдээ · ${what} · unegui.mn` };
}

/** Зар дээр дарахад очих хаяг: зарын өөрийн хуудас, байхгүй бол тухайн газрын хайлт. */
export function listingHref(l: RentListing, khoroo: { id: string; name: string } | null): string {
  return l.url ?? uneguiSearchUrl(l.type, khoroo).url;
}

// ── Идэвхтэй эсэх ───────────────────────────────────────────────────────────

/** Баг сүүлд шалгаснаас хойш энэ хоног өнгөрсөн зарыг идэвхгүй гэж үзэж нууна. */
export const LISTING_MAX_AGE_DAYS = 14;

/** Зөвхөн баг unegui дээр идэвхтэй гэж шалгасан, LISTING_MAX_AGE_DAYS дотор харсан зарууд. */
export function isFresh(l: RentListing, now: Date = new Date()): boolean {
  if (l.source !== "team") return false;
  const seen = Date.parse(`${l.seen_at}T00:00:00Z`);
  return Number.isFinite(seen) && now.getTime() - seen <= LISTING_MAX_AGE_DAYS * 86_400_000;
}

// ── Зарын орчны баримт (сервер) ─────────────────────────────────────────────

export const FACT_RADIUS_M = 500;

export interface ListingFacts {
  khoroo: { id: string; name: string } | null;
  khoroo_ambiguous: boolean;
  households: number | null;
  population: number | null;
  /** Бизнесийн ангилалтай ижил OSM ангиллын бүртгэл 500 м дотор (ангилалд тохирох OSM байхгүй бол null). */
  same_category_500m: number | null;
  bus_stops_500m: number;
}

export interface ListingWithFacts extends RentListing { facts: ListingFacts; distance_m?: number }

export function listingFacts(ctx: AnalysisContext, l: RentListing, businessId: string | null): ListingFacts {
  const asg = assignPoint(ctx.boundaryIndex, l.lat, l.lng);
  const k = asg.analysis_khoroo_id ? ctx.khorooById.get(asg.analysis_khoroo_id) ?? null : null;
  const near = nearbyPois(ctx.pois, l.lat, l.lng, FACT_RADIUS_M);
  const kinds = getBusinessType(businessId)?.sameCategoryKinds ?? [];
  return {
    khoroo: k ? { id: k.id, name: k.name } : null,
    khoroo_ambiguous: asg.status === "ambiguous_boundary",
    households: k?.households ?? null,
    population: k?.population ?? null,
    same_category_500m: kinds.length ? near.filter((p) => kinds.includes(p.category)).length : null,
    bus_stops_500m: near.filter((p) => p.category === "bus_stop").length,
  };
}

export type ListingSort = "fit_desc" | "price_asc" | "same_category_asc" | "households_desc" | "area_desc";
export const SORT_LABEL: Record<ListingSort, string> = {
  fit_desc: "Таны оноо өндрөөс",
  price_asc: "Үнэ хямдаас",
  same_category_asc: "Ойрын ижил ангилал цөөнөөс",
  households_desc: "Хорооны өрх олноос",
  area_desc: "Талбай томоос",
};
export const isSort = (s: unknown): s is ListingSort => typeof s === "string" && s in SORT_LABEL;

/** Хэрэглэгчийн сонгосон баримтаар дараалуулна. Утга байхгүй зар хамгийн сүүлд.
 *  fit_desc-ийг клиент хэрэглэгчийн жингээр бодно (сервер жин мэдэхгүй) → энд үнээр. */
export function sortListings(items: ListingWithFacts[], by: ListingSort): ListingWithFacts[] {
  const val = (x: ListingWithFacts): number | null =>
    by === "price_asc" || by === "fit_desc" ? x.price_mnt
    : by === "same_category_asc" ? x.facts.same_category_500m
    : by === "households_desc" ? (x.facts.households == null ? null : -x.facts.households)
    : x.area_m2 == null ? null : -x.area_m2;
  return [...items].sort((a, b) => {
    const va = val(a), vb = val(b);
    if (va == null && vb == null) return a.id.localeCompare(b.id);
    if (va == null) return 1;
    if (vb == null) return -1;
    return va - vb || a.id.localeCompare(b.id);
  });
}

/** Сонгосон цэгээс радиус дотор байгаа зарууд, ойроос нь. */
export function listingsNear<T extends RentListing>(items: T[], lat: number, lng: number, radius: number): (T & { distance_m: number })[] {
  return items
    .map((l) => ({ ...l, distance_m: Math.round(haversineMeters(lat, lng, l.lat, l.lng)) }))
    .filter((l) => l.distance_m <= radius)
    .sort((a, b) => a.distance_m - b.distance_m);
}

export const priceLabel = (n: number | null) =>
  n == null ? "Үнэ тодорхойгүй" : n >= 1_000_000 ? `${(n / 1_000_000).toFixed(2).replace(/\.?0+$/, "")} сая ₮/сар` : `${n.toLocaleString("en-US").replace(/,/g, " ")} ₮/сар`;
