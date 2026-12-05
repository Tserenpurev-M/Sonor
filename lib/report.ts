// AI тайлангийн өгөгдөл, prompt, mock хариу. AI ОНОО ТООЦОХГҮЙ — кодын тооцсон оноог тайлбарлана.

import { z } from "zod";
import type { Criteria, ScoredKhoroo } from "./scoring.ts";
import { getBusinessType, SEGMENTS } from "./businessTypes.ts";

export const ReportSchema = z.object({
  strengths: z.array(z.string()),
  weaknesses: z.array(z.string()),
  opportunities: z.array(z.string()),
  threats: z.array(z.string()),
  recommendation: z.string(),
});
export type Report = z.infer<typeof ReportSchema>;

// Structured outputs-д өгөх JSON schema (zod-оос гараар хөрвүүлсэн — энгийн тул)
export const REPORT_JSON_SCHEMA = {
  type: "object",
  properties: {
    strengths: { type: "array", items: { type: "string" } },
    weaknesses: { type: "array", items: { type: "string" } },
    opportunities: { type: "array", items: { type: "string" } },
    threats: { type: "array", items: { type: "string" } },
    recommendation: { type: "string" },
  },
  required: ["strengths", "weaknesses", "opportunities", "threats", "recommendation"],
  additionalProperties: false,
} as const;

export interface ReportResponse {
  report: Report;
  source: "ai" | "mock";
  reason?: string;            // mock болсон шалтгаан
  unverifiedNumbers: string[]; // өгөгдөлд байхгүй тоо (AI зохиосон байж болзошгүй)
}

/** AI-д өгөх баримтууд — зөвхөн эдгээрээс иш татна. */
export function buildFacts(s: ScoredKhoroo, total: number, c: Criteria) {
  const bt = getBusinessType(c.businessType);
  const k = s.khoroo;
  return {
    байршил: k.name,
    бизнес: bt.label,
    зорилтот_хэрэглэгч: SEGMENTS.find((x) => x.id === c.segment)!.label,
    сарын_төсөв_төгрөг: c.budget,
    талбай_м2: c.areaM2,
    нийт_оноо_0_100: s.score,
    эрэмбэ: `${s.rank} / ${total}`,
    хорооны_талбай_км2: k.area_km2,
    үзүүлэлтүүд: s.metrics.map((m) => ({
      нэр: m.label,
      бодит_утга: m.normalized == null ? "ӨГӨГДӨЛГҮЙ" : m.rawLabel,
      хотын_дундах_байр_0_100: m.normalized,
      жин_хувь: Math.round(m.weight * 100),
      ойролцоо_тооцоо: m.approx,
    })),
    POI_тоо_хороонд: k.poi,
    түрээс: s.monthlyRent == null
      ? "түрээсийн зарын өгөгдөл алга — төсөвт багтах эсэхийг ДҮГНЭХ БОЛОМЖГҮЙ"
      : { сарын_тооцоо_төгрөг: Math.round(s.monthlyRent), төсвөөс_давсан: s.overBudget },
    дутуу_өгөгдөл: s.missing.map((m) => s.metrics.find((x) => x.key === m)!.label),
  };
}

export const SYSTEM_PROMPT = `Чи Улаанбаатарт бизнесийн байршил судалдаг туршлагатай шинжээч.
Хэрэглэгчид өгөгдсөн нэг хорооны ӨГӨГДӨЛ ба КОДООР ТООЦСОН ОНОО дээр үндэслэн товч SWOT тайлан бичнэ.

Хатуу дүрэм:
1. Зөвхөн <facts> доторх тоо, баримтаас иш тат. ШИНЭ ТОО ЗОХИОХГҮЙ: хувь, хүн ам, үнэ, зай, өрсөлдөгчийн нэр гэх мэт өгөгдөлд байхгүй зүйл бичихгүй.
2. Оноог өөрөө дахин тооцохгүй, өөрчлөхгүй.
3. "ойролцоо_тооцоо": true үзүүлэлтийг дурдвал "ойролцоо тооцоогоор" гэж тодорхой бич.
4. "ӨГӨГДӨЛГҮЙ" үзүүлэлтийн талаар таамаглахгүй; харин эрсдэл/сул тал хэсэгт "өгөгдөл дутуу" гэж дурдаж болно.
5. Хэл: энгийн, ойлгомжтой Монгол хэл. Англи үг, тэмдэглэгээ (JSON түлхүүр гэх мэт) текстэд бүү оруул.
6. Хэсэг бүрт 2–3 богино өгүүлбэр. recommendation = яг НЭГ өгүүлбэр, тодорхой зөвлөмж.`;

export function userPrompt(facts: object) {
  return `<facts>\n${JSON.stringify(facts, null, 2)}\n</facts>\n\nДээрх өгөгдлөөр SWOT тайлан ба нэг өгүүлбэр зөвлөмж бич.`;
}

/** Хариултад өгөгдөлд байхгүй тоо байгаа эсэхийг шалгана (≥2 оронтой тоонууд). */
export function findUnverifiedNumbers(report: Report, facts: object): string[] {
  const norm = (x: string) => x.replace(/[\s, ]/g, "");
  const factText = norm(JSON.stringify(facts));
  const factNums = new Set((factText.match(/\d+(?:\.\d+)?/g) ?? []).flatMap((n) => [n, String(Math.round(Number(n)))]));
  const text = [...report.strengths, ...report.weaknesses, ...report.opportunities, ...report.threats, report.recommendation].join(" ");
  const found = (text.replace(/(\d)[\s, ](?=\d{3}\b)/g, "$1").match(/\d+(?:[.,]\d+)?/g) ?? [])
    .map((n) => n.replace(",", "."))
    .filter((n) => n.replace(".", "").length >= 2);
  return [...new Set(found.filter((n) => !factNums.has(n) && !factNums.has(String(Math.round(Number(n))))))];
}

/** API түлхүүргүй / алдаа гарсан үед: өгөгдлөөс загвараар үүсгэсэн тайлан (demo унахгүй). */
export function mockReport(s: ScoredKhoroo, total: number, c: Criteria): Report {
  const bt = getBusinessType(c.businessType);
  const avail = s.metrics.filter((m) => m.normalized != null);
  const best = [...avail].sort((a, b) => b.normalized! - a.normalized!);
  const strong = best.filter((m) => m.normalized! >= 60).slice(0, 2);
  const weak = [...best].reverse().filter((m) => m.normalized! < 40).slice(0, 2);
  const line = (m: (typeof avail)[number]) => `${m.label}: ${m.rawLabel}, хотын дундах байр ${m.normalized}/100${m.approx ? " (ойролцоо тооцоо)" : ""}.`;
  const missing = s.missing.map((m) => s.metrics.find((x) => x.key === m)!.label);
  return {
    strengths: strong.length ? strong.map(line) : ["Онцгой давуу үзүүлэлт алга — бүх үзүүлэлт хотын дундажтай ойролцоо."],
    weaknesses: weak.length ? weak.map(line) : ["Хотын доод хэсэгт орсон үзүүлэлт алга."],
    opportunities: [
      `Нийт оноо ${s.score}/100, ${total} хорооноос ${s.rank}-р байр — ${s.tier === "high" ? `${bt.label}-д тохиромжтой дээд гуравны нэгт` : s.tier === "mid" ? "дунд түвшинд" : "доод гуравны нэгт"} орж байна.`,
    ],
    threats: [
      ...(s.overBudget ? [`Тооцоолсон сарын түрээс ${Math.round(s.monthlyRent!).toLocaleString("en-US")} ₮ нь төсвөөс давна.`] : []),
      ...(missing.length ? [`Өгөгдөл дутуу: ${missing.join(", ")} — эдгээрийг газар дээр шалгах шаардлагатай.`] : []),
      ...(!s.overBudget && !missing.length ? ["Томоохон эрсдэл өгөгдлөөс харагдахгүй байна; газар дээр нь очиж шалгана уу."] : []),
    ],
    recommendation: s.tier === "high"
      ? `${s.khoroo.name}-г богино жагсаалтад оруулж, газар дээр нь хүний урсгалыг тоолж баталгаажуулахыг зөвлөж байна.`
      : s.tier === "mid"
        ? `${s.khoroo.name}-г нөөц сонголт болгон авч, дээд эрэмбийн хороодтой харьцуулж үзэхийг зөвлөж байна.`
        : `${s.khoroo.name} нь ${bt.label}-д харьцангуй сул тул дээд эрэмбийн хороонуудаас эхэлж судлахыг зөвлөж байна.`,
  };
}
