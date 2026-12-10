// ӨГӨГДЛИЙН ТӨЛӨВ — тоо бүрийн хажууд «энэ тоо хаанаас, ямар итгэлтэй вэ» гэдгийг хэлнэ.
// Багийн «Байршил өгөгдлийн судалгаа» хүснэгтийн төлөвүүд: Эхийн баримт / Загварчилсан /
// Газар дээр хэмжсэн / Таамаг / Дутуу / Зөрүүтэй. Дүрэм: 0 = шалгаад олдоогүй бодит тоо, хоосон = мэдээлэл дутуу.
// «Газар дээр хэмжсэн»-ийг баг тооллого хийтэл ХЭРЭГЛЭХГҮЙ.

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
  | "population" | "households" | "radius_population" | "age" | "density" | "activity" | "similar" | "low_competition" | "bus_access" | "budget";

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
    status: "modeled", source: "ҮСХ өрх ÷ хорооны талбай", as_of: "2025 он", url: NSO.url,
    note: "Талбайг албан бус хилээс тооцсон.",
  },
  activity: { status: "source", ...OSM },
  low_competition: { status: "source", ...OSM },
  bus_access: { status: "source", ...OSM },
  similar: {
    status: "modeled", source: "Logistic regression (5-fold CV)", as_of: "2025 он", url: null,
    note: "Ижил бизнес бүртгэлтэй хороодтой төстэй байдлын магадлал.",
  },
  budget: { status: "source", source: "Түрээсийн зар", as_of: "зар шалгасан өдөр", url: null, note: null },
};

export function factStatus(key: FactKey, value: number | null | undefined): FactStatus {
  const b = BASE[key];
  const s: FactStatus = { ...b, note: b.note ?? null };
  return value == null ? { ...s, status: "missing" } : s;
}
