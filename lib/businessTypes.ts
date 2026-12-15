// Бизнесийн ангилал (MVP). Оноо, жин, төсөв БАЙХГҮЙ — ангилал нь зөвхөн
// ойр орчмын жагсаалтад «ижил ангиллын бүртгэл»-ийг тодруулахад ашиглагдана.
// sameCategoryKinds: OSM tag-ийн одоо байгаа 11 ангиллаас ШУУД тохирохыг л заана (pipeline/poi.py).
// Шууд тохирох ангилал байхгүй бол хоосон — шинэ mapping зохиохгүй.

import type { IconName } from "./icons.ts";
import type { PoiKind } from "./types.ts";

export interface BusinessType {
  id: string;
  label: string;
  icon: IconName;
  sameCategoryKinds: PoiKind[];
  /** Ижил ангиллын тайлбар — юуг тоолсныг ил тод хэлнэ. */
  sameCategoryNote: string;
}

export const BUSINESS_TYPES: BusinessType[] = [
  {
    id: "coffee", label: "Кофе шоп", icon: "coffee", sameCategoryKinds: ["cafe"],
    sameCategoryNote: "OSM amenity=cafe (кафе, кофе шоп хамт)",
  },
  {
    id: "restaurant", label: "Ресторан", icon: "restaurant", sameCategoryKinds: ["restaurant"],
    sameCategoryNote: "OSM amenity=restaurant, fast_food, food_court",
  },
  {
    id: "retail", label: "Жижиглэн худалдаа", icon: "retail", sameCategoryKinds: ["grocery", "mall"],
    sameCategoryNote: "Зөвхөн хүнсний дэлгүүр, худалдааны төв. Бусад төрлийн дэлгүүр OSM-ийн энэ багцад ороогүй",
  },
  {
    id: "office_service", label: "Оффис, үйлчилгээ", icon: "office", sameCategoryKinds: ["office", "salon"],
    sameCategoryNote: "OSM office=* ба гоо сайхны салон. Бусад үйлчилгээ энэ багцад ороогүй",
  },
  {
    id: "other", label: "Бусад", icon: "tag", sameCategoryKinds: [],
    sameCategoryNote: "Шууд тохирох OSM ангилал байхгүй",
  },
];

export function getBusinessType(id: string | null | undefined): BusinessType | null {
  return BUSINESS_TYPES.find((b) => b.id === id) ?? null;
}

/** POI ангиллын нэр — хэрэглэгчид харагдана */
export const POI_LABEL: Record<PoiKind, string> = {
  cafe: "Кафе, кофе шоп", restaurant: "Ресторан, түргэн хоол", grocery: "Хүнсний дэлгүүр", salon: "Гоо сайхны салон",
  university: "Их, дээд сургууль", school: "Сургууль, цэцэрлэг", mall: "Худалдааны төв", hospital: "Эмнэлэг",
  office: "Оффис", bus_stop: "Автобусны буудал", tourism: "Зочид буудал, музей, үзвэр",
};

/** POI бүлэг. OSM tag нь хувийн/төрийн гэдгийг ялгадаггүй тул «холимог» бүлгийг ил тод тэмдэглэнэ. */
export type PoiGroup = "commerce" | "institution" | "mixed";
export const POI_GROUP: Record<PoiKind, PoiGroup> = {
  cafe: "commerce", restaurant: "commerce", grocery: "commerce", salon: "commerce", mall: "commerce",
  bus_stop: "institution", school: "institution", university: "institution", hospital: "institution",
  office: "mixed", tourism: "mixed",
};
export const POI_GROUP_LABEL: Record<PoiGroup, { label: string; note: string }> = {
  commerce: { label: "Худалдаа, үйлчилгээ", note: "Кафе, ресторан, дэлгүүр, салон, худалдааны төв" },
  institution: { label: "Нийтийн байгууламж, байгууллага", note: "Буудал, сургууль, эмнэлэг. Төрийн эсвэл хувийн эсэхийг OSM ялгаагүй" },
  mixed: { label: "Холимог", note: "Оффис, зочид буудал, музей. Бизнес эсэх нь бичлэг бүрээр өөр" },
};
