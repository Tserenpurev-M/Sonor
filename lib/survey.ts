// «Байршил тодорхойлох сайтын хэрэглээний дараах асуумж» (Tsepu 12-19, Demo Day).
// Асуултын үг нь Tsepu-гийн бичсэнээр (өөрчлөхгүй). Нэмэлт: хэрэглэгчийн төрөл, өмнө нь яаж судалдаг байсан, сэтгэгдэл.
// Нэр, албан тушаалыг ЗӨВХӨН хэрэглэгч «нүүр хуудсанд харуулахыг зөвшөөрнө» гэж чагталсан үед хадгална.
// Имэйл, утас, IP, байршлын цэг хадгалахгүй.
import { cleanMessage, maskPersonal } from "./feedback.ts";

export interface Option { id: string; label: string }

export const SEGMENTS = [
  { id: "sme", label: "Жижиг, дунд бизнес эрхлэгч" },
  { id: "large", label: "Том байгууллага" },
] as const satisfies readonly Option[];
export type Segment = (typeof SEGMENTS)[number]["id"];

/** Нэмэлт асуулт: өмнө нь байршлын мэдээллийг хэрхэн цуглуулдаг байсан (олныг сонгоно). */
export const METHODS = [
  { id: "visit", label: "Биечлэн очиж, хүний урсгал ажигладаг" },
  { id: "people", label: "Танил, брокер, түрээслэгчээс асуудаг" },
  { id: "ads", label: "Зарын сайтаас (unegui г.м.) хайдаг" },
  { id: "maps", label: "Google Maps, газрын зургаас хардаг" },
  { id: "stats", label: "Статистик, судалгааны тайлан уншдаг" },
  { id: "intuition", label: "Туршлага, мэдрэмжээрээ шийддэг" },
] as const satisfies readonly Option[];
export type Method = (typeof METHODS)[number]["id"];

/** Хариултын «ойролцоо цаг» — тайлан дээр өмнө/дараа харьцуулахад. 1 ажлын өдөр = 8 цаг, 1 долоо хоног = 5 ажлын өдөр. */
export interface TimeOption extends Option { hours: number }

export const BEFORE: readonly TimeOption[] = [
  { id: "lt1h", label: "1 цагаас бага", hours: 0.5 },
  { id: "1_3h", label: "1–3 цаг", hours: 2 },
  { id: "3_5h", label: "3–5 цаг", hours: 4 },
  { id: "1_2d", label: "1–2 өдөр", hours: 12 },
  { id: "3_7d", label: "3–7 хоног", hours: 40 },
  { id: "gt7d", label: "7 хоногоос дээш", hours: 60 },
];
export const AFTER: readonly TimeOption[] = [
  { id: "lt10m", label: "10 минутаас бага", hours: 5 / 60 },
  { id: "10_30m", label: "10–30 минут", hours: 20 / 60 },
  { id: "30_60m", label: "30–60 минут", hours: 45 / 60 },
  { id: "1_2h", label: "1–2 цаг", hours: 1.5 },
  { id: "2_5h", label: "2–5 цаг", hours: 3.5 },
  { id: "gt5h", label: "5 цагаас дээш", hours: 6 },
];
/** Асуулт 3, 4: 1–10 оноо (Tsepu 12-19 засвар: сонголт биш, оноо). 10 = хамгийн их. */
export const SCALE_MIN = 1, SCALE_MAX = 10;
/** «Өндөр» гэж тооцох доод оноо (тайлангийн хувь). */
export const SCALE_HIGH = 8;
export const REUSE: readonly Option[] = [
  { id: "sure", label: "Тийм, заавал ашиглана" },
  { id: "likely", label: "Ашиглах магадлал өндөр" },
  { id: "unsure", label: "Сайн мэдэхгүй байна" },
  { id: "unlikely", label: "Ашиглах магадлал бага" },
  { id: "no", label: "Дахин ашиглахгүй" },
];

export const CHOICE_QUESTIONS = [
  { key: "before", n: 1, text: "Та өмнө нь бизнесийн байршил судлахад дунджаар хэр хугацаа зарцуулдаг байсан бэ?", options: BEFORE },
  { key: "after", n: 2, text: "Манай сайтыг ашигласны дараа байршил судлахад дунджаар хэр хугацаа зарцуулсан бэ?", options: AFTER },
  { key: "reuse", n: 5, text: "Та цаашид бизнесийн байршил судлахдаа энэ сайтыг дахин ашиглах уу?", options: REUSE },
] as const;
export const SCALE_QUESTIONS = [
  { key: "productivity", n: 3, text: "Сайтыг ашигласнаар байршил судлах үйл явцын бүтээмж хэр хэмжээгээр нэмэгдсэн гэж та үнэлж байна вэ?", low: "Огт нэмэгдээгүй", high: "Маш их нэмэгдсэн" },
  { key: "usefulness", n: 4, text: "Сайтын мэдээлэл, функцүүд таны байршил сонгох шийдвэр гаргалтад хэр хэрэгтэй байсан бэ?", low: "Огт хэрэггүй", high: "Маш хэрэгтэй" },
] as const;
export type ChoiceKey = (typeof CHOICE_QUESTIONS)[number]["key"];
export type ScaleKey = (typeof SCALE_QUESTIONS)[number]["key"];
/** Маягт дээрх дараалал 1→5. */
export const QUESTION_ORDER = [CHOICE_QUESTIONS[0], CHOICE_QUESTIONS[1], SCALE_QUESTIONS[0], SCALE_QUESTIONS[1], CHOICE_QUESTIONS[2]] as const;

export const COMMENT_MAX = 600;
export const NAME_MAX = 60;
export const ROLE_MAX = 80;

export interface SurveyInput {
  segment: Segment;
  business: string | null;
  methods: Method[];
  before: string; after: string; reuse: string;
  productivity: number; usefulness: number;
  comment: string | null;
  consent: boolean;
  display_name: string | null;
  display_role: string | null;
}

export interface SurveyRow extends SurveyInput {
  id: number; created_at: string; featured: boolean;
  /** Үндсэн админы засвар (Tsepu 12-21). null/байхгүй = засваргүй → эх бичвэр. Эх баганууд өөрчлөгдөхгүй. */
  comment_edited?: string | null;
  display_name_edited?: string | null;
  display_role_edited?: string | null;
  edited_at?: string | null;
}

/** Засвар хадгалах утга: null = эх рүү буцаах. */
export interface TestimonialEdit { comment_edited: string | null; display_name_edited: string | null; display_role_edited: string | null }

/** Нүүр хуудсанд харагдах хэсэг (админ «Нүүрэнд харуулах» дарсан, хэрэглэгч зөвшөөрсөн). */
export interface Testimonial { id: number; comment: string; name: string | null; role: string | null; segment: Segment }

const has = (opts: readonly Option[], v: unknown): v is string => typeof v === "string" && opts.some((o) => o.id === v);
export const isScore = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= SCALE_MIN && (v as number) <= SCALE_MAX;
const BUSINESS_IDS = ["coffee", "restaurant", "retail", "office_service", "other"];

/** Нэг мөр болгож цэвэрлэнэ, имэйл/утсыг нууна, урт хэтэрвэл null биш — алдаа. */
function shortText(v: unknown, max: number): string | null | false {
  if (v == null || v === "") return null;
  if (typeof v !== "string") return false;
  const s = maskPersonal(cleanMessage(v).replace(/\s+/g, " "));
  if (!s) return null;
  return [...s].length > max ? false : s;
}

export type SurveyParse =
  | { ok: true; value: SurveyInput }
  | { ok: true; bot: true }
  | { ok: false; error: "invalid" | "missing" | "too_long" };

export function parseSurvey(raw: unknown): SurveyParse {
  if (!raw || typeof raw !== "object") return { ok: false, error: "invalid" };
  const o = raw as Record<string, unknown>;
  if (typeof o.website === "string" && o.website.trim() !== "") return { ok: true, bot: true };
  if (!has(SEGMENTS, o.segment)) return { ok: false, error: "missing" };
  for (const q of CHOICE_QUESTIONS) if (!has(q.options, o[q.key])) return { ok: false, error: "missing" };
  for (const q of SCALE_QUESTIONS) if (!isScore(o[q.key])) return { ok: false, error: "missing" };
  const methods = Array.isArray(o.methods) ? [...new Set(o.methods.filter((m): m is Method => has(METHODS, m)))] : [];
  let comment: string | null = null;
  if (o.comment != null && o.comment !== "") {
    if (typeof o.comment !== "string") return { ok: false, error: "invalid" };
    const c = maskPersonal(cleanMessage(o.comment));
    if ([...c].length > COMMENT_MAX) return { ok: false, error: "too_long" };
    comment = c || null;
  }
  const consent = o.consent === true && comment != null;
  const name = consent ? shortText(o.display_name, NAME_MAX) : null;
  const role = consent ? shortText(o.display_role, ROLE_MAX) : null;
  if (name === false || role === false) return { ok: false, error: "too_long" };
  return {
    ok: true,
    value: {
      segment: o.segment as Segment,
      business: typeof o.business === "string" && BUSINESS_IDS.includes(o.business) ? o.business : null,
      methods,
      before: o.before as string, after: o.after as string,
      productivity: o.productivity as number, usefulness: o.usefulness as number, reuse: o.reuse as string,
      comment, consent, display_name: name, display_role: role,
    },
  };
}

// ── Тайлан ─────────────────────────────────────────────────────────────────

const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

export interface Dist { id: string; label: string; n: number }
export interface ScaleStat { mean: number | null; median: number | null; high_share: number | null; dist: number[] /* index 0 = 1 оноо … 9 = 10 оноо */ }
export interface SurveySummary {
  n: number;
  segments: Record<Segment, number>;
  /** Нэг хүний ойролцоо цаг: өмнө ба дараа (медиан, дундаж), хэмнэлт. */
  time: { before_median: number | null; after_median: number | null; before_mean: number | null; after_mean: number | null; saved_mean: number | null; faster_x: number | null; faster_share: number | null };
  dist: Record<ChoiceKey, Dist[]>;
  scale: Record<ScaleKey, ScaleStat>;
  methods: Dist[];
  /** «Заавал / магадлал өндөр» хувь. */
  reuse_top2: number | null;
}

const hoursOf = (opts: readonly TimeOption[], id: string) => opts.find((o) => o.id === id)?.hours ?? null;
const share = (n: number, of: number) => (of ? Math.round((n / of) * 100) : null);
const round1 = (x: number | null) => (x == null ? null : Math.round(x * 10) / 10);

export function summarizeSurvey(rows: Pick<SurveyRow, "segment" | "methods" | ChoiceKey | ScaleKey>[]): SurveySummary {
  const n = rows.length;
  const segments = { sme: 0, large: 0 } as Record<Segment, number>;
  for (const r of rows) if (r.segment in segments) segments[r.segment]++;
  const before: number[] = [], after: number[] = [], saved: number[] = [];
  let faster = 0;
  for (const r of rows) {
    const b = hoursOf(BEFORE, r.before), a = hoursOf(AFTER, r.after);
    if (b == null || a == null) continue;
    before.push(b); after.push(a); saved.push(b - a);
    if (a < b) faster++;
  }
  const bm = median(before), am = median(after);
  const dist = Object.fromEntries(CHOICE_QUESTIONS.map((q) => [q.key, q.options.map((o) => ({ id: o.id, label: o.label, n: rows.filter((r) => r[q.key] === o.id).length }))])) as Record<ChoiceKey, Dist[]>;
  const scale = Object.fromEntries(SCALE_QUESTIONS.map((q) => {
    const xs = rows.map((r) => r[q.key]).filter(isScore);
    const d = Array.from({ length: SCALE_MAX }, (_, i) => xs.filter((x) => x === i + 1).length);
    return [q.key, { mean: round1(mean(xs)), median: median(xs), high_share: share(xs.filter((x) => x >= SCALE_HIGH).length, xs.length), dist: d }];
  })) as Record<ScaleKey, ScaleStat>;
  return {
    n, segments,
    time: {
      before_median: bm, after_median: am, before_mean: mean(before), after_mean: mean(after), saved_mean: mean(saved),
      faster_x: bm != null && am ? Math.round(bm / am) : null,
      faster_share: share(faster, before.length),
    },
    dist, scale,
    methods: METHODS.map((m) => ({ id: m.id, label: m.label, n: rows.filter((r) => r.methods?.includes(m.id)).length })),
    reuse_top2: share(dist.reuse[0].n + dist.reuse[1].n, n),
  };
}

/** 0.5 → «30 мин», 12 → «12 цаг», 1.5 → «1.5 цаг». */
export function hoursLabel(h: number | null): string {
  if (h == null) return "—";
  if (h < 1) return `${Math.round(h * 60)} мин`;
  const r = Math.round(h * 10) / 10;
  return `${String(r).replace(/\.0$/, "")} цаг`;
}

export const segmentLabel = (s: string) => SEGMENTS.find((x) => x.id === s)?.label ?? s;
export const optionLabel = (key: ChoiceKey, id: string) => CHOICE_QUESTIONS.find((q) => q.key === key)?.options.find((o) => o.id === id)?.label ?? id;
export const methodLabel = (id: string) => METHODS.find((m) => m.id === id)?.label ?? id;

/** Нүүрэнд харагдах бичвэр: засвар байвал засвар, үгүй бол хэрэглэгчийн эх бичвэр. */
export function shownText(r: SurveyRow): { comment: string | null; name: string | null; role: string | null } {
  return {
    comment: r.comment ? (r.comment_edited || r.comment) : null,
    name: r.display_name ? (r.display_name_edited || r.display_name) : null,
    role: r.display_role ? (r.display_role_edited || r.display_role) : null,
  };
}
export const isEdited = (r: SurveyRow) => !!(r.comment_edited || r.display_name_edited || r.display_role_edited);

export function toTestimonial(r: SurveyRow): Testimonial | null {
  if (!r.featured || !r.consent || !r.comment) return null;
  const t = shownText(r);
  return { id: r.id, comment: t.comment!, name: t.name, role: t.role, segment: r.segment };
}

export type EditParse = { ok: true; id: number; value: TestimonialEdit } | { ok: false; error: "invalid" | "too_long" | "no_original" | "empty_comment" };

/**
 * Үндсэн админы засвар шалгана. Талбар бүр: эх бичвэртэй ижил эсвэл хоосон → null (эх рүү буцна).
 * Нэр/албан тушаалыг зөвхөн хэрэглэгч бичсэн бол засна — нэр зохиож нэмэхгүй.
 * Сэтгэгдлийг хоосон болгох боломжгүй (нуух бол «Нүүрнээс хасах»).
 */
export function parseTestimonialEdit(raw: unknown, row: SurveyRow): EditParse {
  if (!raw || typeof raw !== "object") return { ok: false, error: "invalid" };
  const o = raw as Record<string, unknown>;
  if (!row.consent || !row.comment) return { ok: false, error: "no_original" };
  const field = (v: unknown, original: string | null, max: number, oneLine: boolean): string | null | "invalid" | "too_long" | "no_original" => {
    if (v == null) return null;
    if (typeof v !== "string") return "invalid";
    let s = cleanMessage(v);
    if (oneLine) s = s.replace(/\s+/g, " ");
    if (!s || s === original) return null;
    if (original == null) return "no_original";
    return [...s].length > max ? "too_long" : s;
  };
  if (typeof o.comment === "string" && cleanMessage(o.comment) === "") return { ok: false, error: "empty_comment" };
  const c = field(o.comment, row.comment, COMMENT_MAX, false);
  const n = field(o.name, row.display_name, NAME_MAX, true);
  const r = field(o.role, row.display_role, ROLE_MAX, true);
  for (const x of [c, n, r]) if (x === "invalid" || x === "too_long" || x === "no_original") return { ok: false, error: x };
  return { ok: true, id: row.id, value: { comment_edited: c, display_name_edited: n, display_role_edited: r } };
}
