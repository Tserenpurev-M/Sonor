// /admin «Асуумжийн тайлан»-г гаргах: «Тайлан хуулах» (таб-аар тусгаарласан текст — Excel/Sheets-д наахад багана болно,
// чат руу наахад уншигдана) ба «Excel татах» (.xlsx: «Тайлан» + «Хариултууд» хуудас). Асуултын үг Tsepu-гийнхаар.
import { getBusinessType } from "./businessTypes.ts";
import {
  CHOICE_QUESTIONS, QUESTION_ORDER, SCALE_HIGH, SCALE_MAX, SEGMENTS,
  hoursLabel, methodLabel, optionLabel, segmentLabel, summarizeSurvey,
  type SurveyRow, type SurveySummary,
} from "./survey.ts";
import { buildXlsx, type Cell } from "./xlsx.ts";

const ubTime = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ulaanbaatar", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false });
/** «2026-12-19 14:05» (Улаанбаатарын цаг) — Excel огноо гэж танина. */
export const ubDateTime = (d: Date | string) => ubTime.format(new Date(d));

const pct = (n: number, of: number) => `${of ? Math.round((n / of) * 100) : 0}%`;
const orDash = (v: number | null, suffix = "") => (v == null ? "—" : `${v}${suffix}`);
const isChoice = (key: string) => CHOICE_QUESTIONS.some((q) => q.key === key);

export interface ReportTable { rows: Cell[][]; bold: number[] }

/** Тайлангийн хүснэгт: [үзүүлэлт, утга, хувь/нэгж]. filterLabel = «Бүгд» / сегментийн нэр. */
export function surveyReportRows(s: SurveySummary, filterLabel: string, now = new Date()): ReportTable {
  const rows: Cell[][] = [], bold: number[] = [];
  const add = (r: Cell[], isBold = false) => { if (isBold) bold.push(rows.length); rows.push(r); };
  const t = s.time;

  add(["Сонор — хэрэглээний дараах асуумжийн тайлан"], true);
  add(["Шүүлт", filterLabel]);
  add(["Гаргасан огноо", ubDateTime(now)]);
  add([]);
  add(["Хариулт", "Хүн"], true);
  add(["Нийт", s.n]);
  for (const g of SEGMENTS) add([g.label, s.segments[g.id]]);
  add([]);
  add(["Байршил судлахад зарцуулах хугацаа · нэг хүн", "Утга"], true);
  add(["Сонорын өмнө (медиан)", hoursLabel(t.before_median)]);
  add(["Сонорын дараа (медиан)", hoursLabel(t.after_median)]);
  add(["Хэр хурдан", t.faster_x != null && t.faster_x > 1 ? `≈${t.faster_x}× хурдан` : "—"]);
  add(["Нэг хүн дунджаар хэмнэсэн", hoursLabel(t.saved_mean)]);
  add(["Өмнөхөөсөө хурдан судалсан", orDash(t.faster_share, "%")]);
  add(["Дахин ашиглана (заавал / магадлал өндөр)", orDash(s.reuse_top2, "%")]);
  add(["Тооцоо: хариултын завсрын дундаж (жишээ нь «1–3 цаг» = 2 цаг, «1–2 өдөр» = 12 цаг; 1 ажлын өдөр = 8 цаг)."]);

  for (const q of QUESTION_ORDER) {
    add([]);
    add([`${q.n}. ${q.text}`], true);
    if (isChoice(q.key)) {
      add(["Хариулт", "Хүн", "%"], true);
      for (const d of s.dist[q.key as keyof SurveySummary["dist"]]) add([d.label, d.n, pct(d.n, s.n)]);
    } else {
      const st = s.scale[q.key as keyof SurveySummary["scale"]];
      const answered = st.dist.reduce((a, b) => a + b, 0);
      add(["Дундаж оноо", orDash(st.mean, `/${SCALE_MAX}`)]);
      add(["Медиан оноо", orDash(st.median, `/${SCALE_MAX}`)]);
      add([`${SCALE_HIGH}–${SCALE_MAX} оноо өгсөн`, orDash(st.high_share, "%")]);
      add(["Оноо", "Хүн", "%"], true);
      st.dist.forEach((n, i) => add([`${i + 1} оноо`, n, pct(n, answered)]));
    }
  }

  add([]);
  add(["Өмнө нь мэдээллээ хэрхэн цуглуулдаг байсан (олныг сонгоно; хувь нь нийт хариулснаас)"], true);
  add(["Арга", "Хүн", "%"], true);
  for (const m of [...s.methods].sort((a, b) => b.n - a.n)) add([m.label, m.n, pct(m.n, s.n)]);
  return { rows, bold };
}

/** Санах ой руу хуулах текст: мөр бүр нэг мөр, баганууд таб-аар. */
export const surveyReportText = (t: ReportTable) =>
  t.rows.map((r) => r.map((c) => (c == null ? "" : String(c))).join("\t").replace(/\t+$/, "")).join("\n");

export const RESPONSE_HEADERS = [
  "№", "Огноо (УБ)", "Хэрэглэгчийн төрөл", "Бизнесийн төрөл",
  "1. Өмнөх хугацаа", "2. Сонорын дараах хугацаа", "3. Бүтээмж (1–10)", "4. Хэрэгтэй байдал (1–10)", "5. Дахин ашиглах",
  "Өмнө нь хэрхэн цуглуулдаг байсан", "Сэтгэгдэл", "Нийтлэхийг зөвшөөрсөн", "Нэр", "Албан тушаал", "Нүүрэнд харагдаж байна",
] as const;

/** Хариулт бүр нэг мөр (хуучнаас шинэ рүү). */
export function surveyResponseRows(rows: SurveyRow[]): Cell[][] {
  return [...rows].sort((a, b) => a.created_at.localeCompare(b.created_at)).map((r, i) => [
    i + 1, ubDateTime(r.created_at), segmentLabel(r.segment), r.business ? getBusinessType(r.business)?.label ?? r.business : "",
    optionLabel("before", r.before), optionLabel("after", r.after), r.productivity, r.usefulness, optionLabel("reuse", r.reuse),
    (r.methods ?? []).map(methodLabel).join("; "), r.comment ?? "", r.consent ? "Тийм" : "Үгүй",
    r.display_name ?? "", r.display_role ?? "", r.featured ? "Тийм" : "Үгүй",
  ]);
}

export function surveyWorkbook(rows: SurveyRow[], filterLabel: string, now = new Date()): Uint8Array {
  const report = surveyReportRows(summarizeSurvey(rows), filterLabel, now);
  return buildXlsx([
    { name: "Тайлан", rows: report.rows, bold: report.bold, widths: [62, 18, 10] },
    { name: "Хариултууд", rows: [[...RESPONSE_HEADERS], ...surveyResponseRows(rows)], bold: [0], widths: [5, 17, 24, 18, 16, 18, 10, 12, 24, 40, 50, 12, 16, 18, 12] },
  ]);
}

export const surveyFileName = (now = new Date()) => `sonor-asuumj-${ubDateTime(now).slice(0, 10)}.xlsx`;
