// ӨГӨГДЛИЙН ТӨЛӨВ — тоо бүрийн хажууд «энэ тоо хаанаас, ямар итгэлтэй вэ» гэдгийг хэлнэ.
// Багийн «Байршил өгөгдлийн судалгаа» хүснэгтийн төлөвүүд: Эхийн баримт / Загварчилсан /
// Газар дээр хэмжсэн / Таамаг / Дутуу / Зөрүүтэй. Дүрэм: 0 = шалгаад олдоогүй бодит тоо, хоосон = мэдээлэл дутуу.
// «Газар дээр хэмжсэн»-ийг баг тооллого хийтэл ХЭРЭГЛЭХГҮЙ.

import type { IconName } from "./icons.ts";
import { POPULATION_SOURCE } from "./sources.ts";

export type DataStatus = "source" | "modeled" | "measured" | "assumption" | "missing" | "conflict";

export const STATUS_LABEL: Record<DataStatus, string> = {
  source: "Эхийн баримт",
  modeled: "Загварчилсан",
  measured: "Газар дээр хэмжсэн",
  assumption: "Таамаг",
  missing: "Дутуу",
  conflict: "Зөрүүтэй",
};

export const STATUS_HELP: Record<DataStatus, string> = {
  source: "Албан ёсны эсвэл нээлттэй эх сурвалжаас шууд авсан тоо.",
  modeled: "Эх баримтаас тооцоолж гаргасан (томьёо, статистик загвар). Шууд хэмжсэн биш.",
  measured: "Манай баг газар дээр очиж тоолсон.",
  assumption: "Хэрэглэгчийн оруулсан эсвэл туршлагаас гаргасан таамаг. Баталгаагүй.",
  missing: "Мэдээлэл алга. 0 гэсэн үг биш.",
  conflict: "Эх сурвалжууд хоорондоо зөрсөн.",
};

export type FactKey =
  | "population" | "households" | "radius_population" | "age" | "density" | "activity" | "similar" | "low_competition" | "bus_access" | "spending" | "value_market" | "budget";

export interface FactStatus {
  status: DataStatus;
  source: string;
  as_of: string;
  url: string | null;
  note: string | null;
}

const NSO = { source: "ҮСХ (1212.mn)", as_of: "2025 он", url: POPULATION_SOURCE.source_url };
const OSM = {
  source: "OpenStreetMap",
  as_of: "татсан огноо хадгалагдаагүй",
  url: "https://www.openstreetmap.org/copyright",
  note: "Сайн дурынхны бүртгэл — бүх газрыг хамарсан бүрэн биш.",
};

const BASE: Record<FactKey, Omit<FactStatus, "note"> & { note?: string | null }> = {
  population: { status: "source", ...NSO },
  radius_population: {
    status: "modeled", source: "WorldPop 2025 (100 м)", as_of: "2025 он", url: "https://hub.worldpop.org/geodata/summary?id=74415",
    note: "Хиймэл дагуул, барилгын байршлаас загвараар тооцсон. Дүүргийн түвшинд ҮСХ-тай ±10% орчим таардаг; жижиг талбайд зөрүү их байж болно.",
  },
  age: {
    status: "source", source: "ҮСХ (1212.mn), DT_NSO_0300_067V2", as_of: "2025 он",
    url: "https://data.1212.mn/pxweb/mn/NSO/NSO__Population%2C%20household__1_Population%2C%20household/DT_NSO_0300_067V2.px/",
  },
  households: { status: "source", ...NSO },
  density: {
    status: "modeled", source: "WorldPop 2025 (100 м)", as_of: "2025 он", url: "https://hub.worldpop.org/geodata/summary?id=74415",
    note: "Хорооны гол цэгээс 1 км дотор амьдардаг хүний тооцоо.",
  },
  activity: { status: "source", ...OSM },
  low_competition: { status: "source", ...OSM },
  bus_access: { status: "source", ...OSM },
  similar: {
    status: "modeled", source: "Манай статистик загвар (204 хорооны мэдээллээр)", as_of: "2025 он", url: null,
    note: "Энэ төрлийн бизнес олонтой хороодтой хэр төстэйг харуулна. Аргачлалыг «Оноо хэрхэн бодогддог вэ?» хэсгээс үзнэ үү.",
  },
  spending: {
    status: "modeled", source: "OpenStreetMap барилга (Geofabrik)", as_of: "2026-12-15", url: "https://www.openstreetmap.org/copyright",
    note: "Орлогын шууд хэмжүүр биш: 1 км доторх барилгад гэр хорооллын байшин хэр их эзэлж байгаагаас тооцсон. Чинээлэг ба энгийн орон сууцыг ялгахгүй.",
  },
  value_market: {
    status: "modeled", source: "OpenStreetMap барилга (Geofabrik)", as_of: "2026-12-15", url: "https://www.openstreetmap.org/copyright",
    note: "Худалдан авах чадварын урвуу: гэр хорооллын байшин их байх тусам өндөр. Орлогын шууд хэмжүүр биш.",
  },
  budget: { status: "source", source: "Түрээсийн зар", as_of: "зар шалгасан өдөр", url: null, note: null },
};

export function factStatus(key: FactKey, value: number | null | undefined): FactStatus {
  const b = BASE[key];
  const s: FactStatus = { ...b, note: b.note ?? null };
  return value == null ? { ...s, status: "missing" } : s;
}

// ── Хэрэглэгчид харагдах шошго ─────────────────────────────────────────
// Дээрх төлөв нь өгөгдлийн багийн ангилал. Хэрэглэгчид «хаанаас ирсэн тоо вэ» гэдгийг энгийнээр хэлнэ
// (2026-12-10 PO туршилт: «Эхийн баримт», «Загварчилсан» гэдгийг хүмүүс ойлгосонгүй).

export type BadgeKind = "official" | "map" | "listing" | "estimate" | "yours" | "counted" | "missing" | "conflict";

export interface Badge {
  kind: BadgeKind;
  label: string;
  icon: IconName;
  /** Нэг өгүүлбэр: энэ тоо юу вэ, хэр итгэж болох вэ. */
  meaning: string;
}

export const BADGE: Record<BadgeKind, Omit<Badge, "kind">> = {
  official: { label: "Албан статистик", icon: "chart", meaning: "Үндэсний статистикийн хорооны албан ёсны тоо. Хамгийн найдвартай." },
  map: { label: "Газрын зургаас", icon: "map", meaning: "OpenStreetMap нээлттэй газрын зурагт бүртгэгдсэн газруудыг тоолсон. Газар бүгд бүртгэгдээгүй тул бодит тоо үүнээс их байж болно." },
  listing: { label: "Зараас", icon: "listing", meaning: "Түрээсийн зарт бичсэн мэдээлэл. Зар шинэчлэгдэхэд өөрчлөгдөнө." },
  estimate: { label: "Тооцоолсон", icon: "approx", meaning: "Шууд тоолоогүй, бусад мэдээллээс тооцоолж гаргасан ойролцоо тоо. Чиглэл харахад тохиромжтой, яг тоо биш." },
  yours: { label: "Таны оруулсан", icon: "pencil", meaning: "Таны өөрийн оруулсан тоо дээр бодсон. Тоо тань өөрчлөгдвөл хариу өөрчлөгдөнө." },
  counted: { label: "Газар дээр тоолсон", icon: "check", meaning: "Манай баг газар дээр нь очиж тоолсон." },
  missing: { label: "Мэдээлэл алга", icon: "minus", meaning: "Энэ үзүүлэлтийн мэдээлэл одоогоор алга. 0 гэсэн үг биш." },
  conflict: { label: "Эх сурвалж зөрсөн", icon: "warning", meaning: "Хоёр эх сурвалжийн тоо хоорондоо зөрсөн тул болгоомжтой хандана уу." },
};

export function badgeKind(key: FactKey | "calculator", value: number | null | undefined): BadgeKind {
  if (key === "calculator") return "yours";
  const s = factStatus(key, value);
  if (s.status === "missing") return "missing";
  if (s.status === "modeled") return "estimate";
  if (s.status === "assumption") return "yours";
  if (s.status === "measured") return "counted";
  if (s.status === "conflict") return "conflict";
  if (key === "budget") return "listing";
  return s.source.startsWith("OpenStreetMap") ? "map" : "official";
}

export function factBadge(key: FactKey | "calculator", value: number | null | undefined): Badge {
  const kind = badgeKind(key, value);
  return { kind, ...BADGE[kind] };
}
