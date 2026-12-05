// AI тайлангийн өгөгдөл, prompt, mock хариу. AI ОНОО ТООЦОХГҮЙ — кодын тооцсон оноог тайлбарлана.

import { z } from "zod";
import type { Criteria, ScoredKhoroo } from "./scoring.ts";
import { getBusinessType, SEGMENTS } from "./businessTypes.ts";
import { VERDICT, metricQuestion, metricSentence, rating } from "./explain.ts";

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

/** AI-д өгөх баримтууд — зөвхөн эдгээрээс иш татна. Түлхүүр, утга нь энгийн хэлээр. */
export function buildFacts(s: ScoredKhoroo, total: number, c: Criteria) {
  const bt = getBusinessType(c.businessType);
  const k = s.khoroo;
  return {
    байршил: k.name,
    бизнес: bt.label,
    гол_үйлчлүүлэгч: SEGMENTS.find((x) => x.id === c.segment)!.label,
    сарын_түрээсийн_төсөв_төгрөг: c.budget,
    талбай_м2: c.areaM2,
    нийт_оноо_100_аас: Math.round(s.score),
    дүгнэлт: VERDICT[s.tier].word,
    байр: `хотын ${total} хорооноос ${s.rank}-р байр`,
    хүчин_зүйлс: s.metrics.map((m) => ({
      асуулт: metricQuestion(m.key, c.segment),
      үнэлгээ: rating(m.normalized).word,
      тайлбар: metricSentence(m, c.segment),
      бодит_баримт: m.normalized == null ? "МЭДЭЭЛЭЛ АЛГА" : m.rawLabel,
      ойролцоо_тооцоо: m.approx,
    })),
    түрээс: s.monthlyRent == null
      ? "түрээсийн үнийн мэдээлэл алга — төсөвт багтах эсэхийг ДҮГНЭХ БОЛОМЖГҮЙ"
      : { сарын_таамаг_төгрөг: Math.round(s.monthlyRent), төсвөөс_давсан: s.overBudget },
    дутуу_мэдээлэл: s.missing.map((m) => s.metrics.find((x) => x.key === m)!.label),
  };
}

export const SYSTEM_PROMPT = `Чи Улаанбаатарт бизнесийн байршил судалдаг туршлагатай зөвлөх.
Уншигч бол мэргэжлийн бус, жижиг бизнес эрхлэгч. Түүнд нэг хорооны МЭДЭЭЛЭЛ ба ТООЦООЛСОН ОНОО дээр үндэслэн товч SWOT тайлан бичнэ.

Хатуу дүрэм:
1. Зөвхөн <facts> доторх тоо, баримтаас иш тат. ШИНЭ ТОО ЗОХИОХГҮЙ: хувь, хүн ам, үнэ, зай, өрсөлдөгчийн нэр гэх мэт мэдээлэлд байхгүй зүйл бичихгүй.
2. Оноог өөрөө дахин тооцохгүй, өөрчлөхгүй.
3. "ойролцоо_тооцоо": true хүчин зүйлийг дурдвал "ойролцоо тооцоогоор" гэж тодорхой бич.
4. "МЭДЭЭЛЭЛ АЛГА" хүчин зүйлийн талаар таамаглахгүй; анхаарах зүйл (threats) хэсэгт "мэдээлэл дутуу, газар дээр нь шалгах хэрэгтэй" гэж дурдаж болно.
5. Энгийн, ярианы Монгол хэлээр бич. "percentile", "индекс", "нягтрал", "км²", "жин", "POI", "өгөгдөл", "proxy" зэрэг техник үг, англи үг, JSON түлхүүр БҮҮ хэрэглэ. Тоог "тайлбар" талбарт бичсэн шиг ("хотын хороодын 72 хувиас илүү хөл хөдөлгөөнтэй") ойлгомжтой хэлбэрээр хэрэглэ.
6. Хэсэг бүрд 1–3 богино өгүүлбэр, бизнес эрхлэгчид ямар ач холбогдолтойг нь хэл. recommendation = яг НЭГ өгүүлбэр, дараагийн хийх тодорхой алхам.`;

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

/** API түлхүүргүй / алдаа гарсан үед: мэдээллээс загвараар үүсгэсэн тайлан (demo унахгүй). */
export function mockReport(s: ScoredKhoroo, total: number, c: Criteria): Report {
  const bt = getBusinessType(c.businessType);
  const avail = s.metrics.filter((m) => m.normalized != null);
  const best = [...avail].sort((a, b) => b.normalized! - a.normalized!);
  const strong = best.filter((m) => m.normalized! >= 60).slice(0, 2);
  const weak = [...best].reverse().filter((m) => m.normalized! < 40).slice(0, 2);
  const line = (m: (typeof avail)[number]) =>
    `${m.label}: ${lower(metricSentence(m, c.segment)).replace(/\.$/, "")}${m.approx ? " (ойролцоо тооцоо)" : ""}.`;
  const missing = s.missing.map((m) => s.metrics.find((x) => x.key === m)!.label.toLowerCase());
  return {
    strengths: strong.length ? strong.map(line) : ["Онцгой давуу тал алга — ихэнх хүчин зүйл хотын дундажтай ойролцоо."],
    weaknesses: weak.length ? weak.map(line) : ["Хотын дунджаас мэдэгдэхүйц сул хүчин зүйл алга."],
    opportunities: [
      `Нийт ${Math.round(s.score)} оноо авч, хотын ${total} хорооноос ${s.rank}-р байрт орсон — «${bt.label}» нээхэд ${VERDICT[s.tier].word.toLowerCase()}.`,
    ],
    threats: [
      ...(s.overBudget ? [`Сарын түрээс ~${Math.round(s.monthlyRent!).toLocaleString("en-US")} ₮ болох тул таны төсвөөс давна.`] : []),
      ...(missing.length ? [`Дараах мэдээлэл дутуу: ${missing.join(", ")}. Газар дээр нь очиж шалгах хэрэгтэй.`] : []),
      ...(!s.overBudget && !missing.length ? ["Мэдээллээс томоохон бэрхшээл харагдахгүй байна; газар дээр нь очиж шалгаарай."] : []),
    ],
    recommendation: s.tier === "high"
      ? `Энэ хороог сонголтынхоо жагсаалтад оруулж, газар дээр нь очоод хүний урсгалыг өөрийн нүдээр шалгаарай.`
      : s.tier === "mid"
        ? `Энэ хороог нөөц сонголт болгож, дээд байрын хороодтой харьцуулж үзээрэй.`
        : `«${bt.label}» нээхэд энэ хороо харьцангуй сул тул дээд байрын хороодоос эхэлж судлаарай.`,
  };
}

const lower = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
