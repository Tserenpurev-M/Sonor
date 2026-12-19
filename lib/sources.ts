// ӨГӨГДЛИЙН ЭХ СУРВАЛЖ, СТАТУС, ХЯЗГААРЛАЛТ — нэг газар.
// Утгууд: shared-evaluation/mvp-data-acceptance/mvp_data_contract.md болон population/poi/boundary
// verification audit-ууд. Баталгаагүй metadata = null. Огноо, URL ЗОХИОХГҮЙ.

export type VerificationStatus = "verified" | "conditional" | "not_verified" | "not_available";
export type LicenseStatus = "permitted" | "conditional" | "pending" | "restricted" | "unknown";

export interface SourceMetadata {
  layer: "population" | "worldpop" | "poi" | "buildings" | "boundary" | "rental" | "listings" | "footfall";
  label: string;                 // UI-д харагдах нэр
  /** Хэрэглэгчид зориулсан нэг мөр (аудит 12-14: цонх дотоод тэмдэглэл шиг байсан). Техникийн хэсэг нь limitations. */
  summary: string;
  source_name: string | null;
  source_url: string | null;
  source_version: string | null;
  retrieved_at: string | null;
  data_period: { label: string; start: string | null; end: string | null } | null;
  license: string | null;
  license_url: string | null;
  license_status: LicenseStatus;
  verification_status: VerificationStatus;
  limitations: string[];
}

export const POPULATION_SOURCE: SourceMetadata = {
  layer: "population",
  label: "Хүн ам, өрх, нас",
  summary: "Хороо бүрийн 2025 оны албан ёсны хүн ам, өрх, насны бүлэг. «Энэ хороонд … хүн» гэсэн тоо эндээс.",
  source_name: "Үндэсний статистикийн хороо (ҮСХ), 1212.mn нээлттэй API",
  source_url: "https://data.1212.mn/api/v1/mn/NSO/Population%2C%20household/1_Population%2C%20household/DT_NSO_0300_004V5.px",
  source_version: "DT_NSO_0300_004V5 (хүн ам), DT_NSO_0300_006V5 (өрх), DT_NSO_0300_067V2 (насны бүлэг)",
  // Анхны CSV таталтын event баталгаагүй (original_retrieved_at = null).
  // Доорх нь verification query-г татсан хугацаа (population-verification audit).
  retrieved_at: null,
  data_period: { label: "2025 он (жилийн)", start: "2025-01-01", end: "2025-12-31" },
  license: "CC BY 4.0",
  license_url: "https://creativecommons.org/licenses/by/4.0/",
  license_status: "conditional",
  verification_status: "verified",
  limitations: [
    "204 хорооны утга ҮСХ-ны 2 хүснэгттэй 204/204 яг таарсан (verification query: 2026-12-05T16:04:47Z). Анхны CSV-г татсан огноо баталгаагүй.",
    "Хорооны нийт дүн. Сонгосон цэгийн эргэн тойрны (радиусын) хүн ам биш.",
    "ҮСХ 2020–2024 оны хүн амын цувааг 2025 оны завсрын тооллогоор интерполяц хийж шинэчилсэн. Энд зөвхөн 2025 оныг харуулна; өмнөх онуудтай шууд бүү харьцуул.",
    "ҮСХ энэ бүтээгдэхүүнийг баталгаажуулаагүй, дэмжээгүй. Өгөгдлийг CC BY 4.0 нөхцлөөр иш татаж ашиглав.",
    "Хорооны локал ID (жишээ нь BZD-20) албан ёсны код биш.",
  ],
};

export const WORLDPOP_SOURCE: SourceMetadata = {
  layer: "worldpop",
  label: "Ойр орчмын хүн ам (1 км дотор)",
  summary: "100 м-ийн нүдээр тооцоолсон хүн амын зураг. «1 км дотор ≈ … хүн» болон онооны «хүн ам нягт» хэсэг эндээс.",
  source_name: "WorldPop R2025A v1 (constrained, 100 м), University of Southampton",
  source_url: "https://hub.worldpop.org/geodata/summary?id=74415",
  source_version: "R2025A v1, DOI 10.5258/SOTON/WP00839",
  retrieved_at: null,
  data_period: { label: "2025 он", start: "2025-01-01", end: "2025-12-31" },
  license: "CC BY 4.0",
  license_url: "https://creativecommons.org/licenses/by/4.0/",
  license_status: "permitted",
  verification_status: "conditional",
  limitations: [
    "Тооллого биш, загвараар тооцоолсон ойролцоо тоо. Хотын нийт дүн ҮСХ-оос +0.6%, 9 дүүргийн 7 нь ±10% дотор (Чингэлтэй +18%).",
    "Хороо бүрийн түвшинд зөрүү их (204-ийн 61 нь ±25%-иас их) — хорооны хил албан бус байгаатай холбоотой. Тиймээс зөвхөн цэгийн эргэн тойрны тойргийн тооцоонд ашигладаг.",
    "1 км тойрог хөрш хороодыг хамардаг тул хорооны ҮСХ-ны тооноос хэд дахин их гарч болно.",
  ],
};

/** Population verification query-ийн хугацаа — анхны татлагаас ТУСДАА. */
export const POPULATION_VERIFICATION_QUERY_AT = "2026-12-05T16:04:47.173507Z";

export const POI_SOURCE: SourceMetadata = {
  layer: "poi",
  label: "Ойр орчмын газрууд",
  summary: "Нээлттэй газрын зураг (OpenStreetMap)-т бүртгэлтэй кафе, дэлгүүр, буудал зэрэг 7 407 газар. Бүх газар бүртгэгдээгүй.",
  source_name: "OpenStreetMap via Overpass",
  source_url: null,       // аль Overpass endpoint ашигласны log байхгүй
  source_version: null,
  retrieved_at: null,     // татсан огноо, OSM snapshot тодорхойгүй
  data_period: null,
  license: "ODbL 1.0 — © OpenStreetMap contributors",
  license_url: "https://www.openstreetmap.org/copyright",
  license_status: "conditional",
  verification_status: "conditional",
  limitations: [
    "OSM-д сайн дурынхны бүртгэсэн, сонгосон 11 ангиллын 7,407 цэг. Улаанбаатарын бүх бизнес, байгууллагын бүрэн жагсаалт биш.",
    "2026-12-05 гэхэд татаж апп-д оруулсан (git түүх). OSM-ийн яг хувилбар хадгалагдаагүй. Demo Day-ийн дараа дахин татаж огноог тэмдэглэнэ.",
    "617 цэг нэргүй (8.33%). Устгаагүй, «Нэргүй» гэж харуулна.",
    "Яг ижил координаттай 6 хос, 10 м доторх олон хос бий (audit: 483; бүрэн тооллогоор: 921). Давхардал гэж батлагдаагүй тул устгаагүй.",
    "Цэгийн тоо нь хүний урсгал, эрэлт, борлуулалтыг илэрхийлэхгүй. Ойр байгаа газар бүр өрсөлдөгч биш.",
  ],
};

export const BUILDINGS_SOURCE: SourceMetadata = {
  layer: "buildings",
  label: "Барилгын бүтэц (худалдан авах чадвар)",
  summary: "Хороо бүрийн 1 км тойрогт гэр хорооллын байшин ба орон сууц, оффисын барилгын харьцаа. «Худалдан авах чадвар» сонголтод ашиглана.",
  source_name: "OpenStreetMap барилга (Geofabrik mongolia-latest)",
  source_url: "https://download.geofabrik.de/asia/mongolia.html",
  source_version: "2026-12-15",
  retrieved_at: "2026-12-16",
  data_period: { label: "OSM 2026-12-15", start: null, end: "2026-12-15" },
  license: "ODbL 1.0 — © OpenStreetMap contributors",
  license_url: "https://www.openstreetmap.org/copyright",
  license_status: "conditional",
  verification_status: "conditional",
  limitations: [
    "Орлого, худалдан авах чадварын ШУУД хэмжүүр биш. Чинээлэг ба энгийн орон сууцыг ялгахгүй — орон сууцны үнийн нээлттэй өгөгдөл олдоогүй.",
    "Гэр хорооллын байшин = OSM-д house/detached/hut/ger гэж тэмдэглэсэн, эсвэл 150 м²-аас бага, 2-оос доош давхар барилга. Давхар тэмдэглээгүй бол талбайгаар тооцсон.",
    "УБ-ын 291 815 барилгаас 3 856-д л давхрын тоо бүртгэлтэй. 1 км-т 30-аас цөөн барилгатай 12 хороонд «мэдээлэл алга».",
    "pipeline/living.py-аар дахин бодно.",
  ],
};

export const BOUNDARY_SOURCE: SourceMetadata = {
  layer: "boundary",
  label: "Хорооны хил",
  summary: "Олон нийтийн бэлтгэсэн, албан бус хил. Хоёр хорооны хил давхацсан цэгт апп хороог өөрөө сонгуулна.",
  source_name: "Tuvshin-Level/khoroo-map (олон нийтийн бэлтгэсэн, албан бус)",
  source_url: "https://raw.githubusercontent.com/Tuvshin-Level/khoroo-map/821ba8379d404790900bb07bf61771f4ae7abfb7/khoroos.json",
  source_version: "commit 821ba8379d404790900bb07bf61771f4ae7abfb7",
  retrieved_at: null,
  data_period: null,
  license: "0BSD (repo) — геометрийн эх эрх баталгаагүй",
  license_url: null,
  license_status: "unknown",
  verification_status: "conditional",
  limitations: [
    "Албан ёсны засаг захиргааны хил БИШ. Хууль, кадастрын дүгнэлтэд ашиглахгүй.",
    "1 м²-аас их давхцалтай 162 хос полигон бий. Давхцсан бүсэд цэгийг аль нэг хороонд автоматаар оноохгүй.",
    "Нийслэлийн хилтэй харьцуулахад 16.95 км² хамрагдаагүй, 11.46 км² гадуур гарсан.",
  ],
};

export const RENTAL_SOURCE: SourceMetadata = {
  layer: "rental",
  label: "Түрээсийн дундаж үнэ",
  summary: "Одоогоор байхгүй.",
  source_name: null, source_url: null, source_version: null, retrieved_at: null, data_period: null,
  license: null, license_url: null, license_status: "unknown",
  verification_status: "not_available",
  limitations: ["Хорооны түрээсийн дундаж үнэ тооцох хангалттай зар байхгүй. Цөөн жишээ зарыг (дээр) дундаж болгон ашиглахгүй."],
};

export const LISTINGS_SOURCE: SourceMetadata = {
  layer: "listings",
  label: "Түрээсийн зар (unegui.mn)",
  summary: "Апп зар хадгалдаггүй — товч дарахад unegui.mn дээрх тухайн хороо (зарим газар дүүрэг) хайлтыг нээнэ.",
  source_name: "unegui.mn — хорооны шууд хайлтын холбоос; баг шалгасан зарын холбоос, үнэ, талбай",
  source_url: "https://www.unegui.mn/l-hdlh/l-hdlh-treesllne/",
  source_version: null,
  retrieved_at: null,
  data_period: { label: "Баг шалгаснаас хойш 14 хоног", start: null, end: null },
  license: "unegui.mn-ийн өмч. Зөвхөн холбоос ба товч мэдээлэл; утас, нэр, зураг хадгалахгүй",
  license_url: null,
  license_status: "pending",
  verification_status: "conditional",
  limitations: [
    "«unegui.mn дээрх идэвхтэй зар» холбоос unegui-ийн тухайн хорооны хайлтыг шууд нээнэ — зарууд үргэлж тухайн мөчийнх.",
    "unegui.mn манай скриптийг хаасан (Cloudflare 403) тул зарыг апп дотор автоматаар татахгүй. Хаалтыг тойрохгүй.",
    "Апп дотор зөвхөн баг unegui дээр идэвхтэй гэж шалгасан зар гарна. 14 хоногийн дотор дахин шалгаагүй зар автоматаар нуугдана.",
    "Хорооны хаяг unegui дээр дүүрэг бүрт өөр бичигддэг (2026-12-10 шалгасан). Баянзүрхийн ихэнх хороонд хорооны шүүлт unegui дээр ажилладаггүй тул дүүрэг бүхэлдээ; Налайх, Багахангайд хот бүхэлдээ нээгдэнэ — товч дээр үүнийг бичнэ.",
  ],
};

export const FOOTFALL_SOURCE: SourceMetadata = {
  layer: "footfall",
  label: "Хүний урсгал",
  summary: "Одоогоор хэмжээгүй. Тооцоолуур таны оруулсан тоо дээр л бодно.",
  source_name: null, source_url: null, source_version: null, retrieved_at: null, data_period: null,
  license: null, license_url: null, license_status: "unknown",
  verification_status: "not_available",
  limitations: ["Газар дээр тоолсон хүний урсгалын өгөгдөл байхгүй. POI-ийн тооноос хүний урсгал таамаглахгүй."],
};

export const ALL_SOURCES = [POPULATION_SOURCE, WORLDPOP_SOURCE, POI_SOURCE, BUILDINGS_SOURCE, BOUNDARY_SOURCE, LISTINGS_SOURCE, RENTAL_SOURCE, FOOTFALL_SOURCE];

/** Байхгүй үзүүлэлтүүд — тайлан болон UI-д `not_available` гэж харуулна. */
export const UNAVAILABLE_INDICATORS = [
  "Бодит түрээсийн үнэ",
  "Бодит хүний урсгал (footfall)",
  "Бизнесийн орлого",
  "Борлуулалтын таамаг",
  "Хэрэглэгчийн худалдан авах чадвар, зарлага",
] as const;

/** Аргачлалын хязгаарлалт (тайлан, UI). */
export const METHOD_LIMITATIONS = [
  "Зайг хоёр цэгийн хоорондох шулуун (haversine) зайгаар тооцсон. Явган болон машины замын зай биш.",
  "POI нь OSM-ийн сонгосон 11 ангилал. Бүрэн бус, шинэчлэгдсэн огноо тодорхойгүй.",
  "Хорооны хил албан бус. Давхцсан бүсэд хороог хэрэглэгч өөрөө сонгоно.",
  "Хүн ам, өрх нь хорооны 2025 оны нийт дүн. Сонгосон цэгийн ойр орчны хүн ам нь WorldPop-ын тооцоолсон ойролцоо тоо.",
  "Бизнесийн ангиллыг POI ангилалтай холбохдоо зөвхөн шууд тохирох ангиллыг харуулсан. «Ижил ангилал» гэдэг нь өрсөлдөгч гэсэн үг биш.",
] as const;
