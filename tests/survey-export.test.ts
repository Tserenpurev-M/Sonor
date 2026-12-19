// 2026-12-19: асуумжийн тайланг хуулах (таб текст) ба Excel (.xlsx) татах
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildXlsx, crc32, xmlEscape } from "../lib/xlsx.ts";
import { RESPONSE_HEADERS, surveyFileName, surveyReportRows, surveyReportText, surveyResponseRows, surveyWorkbook, ubDateTime } from "../lib/surveyExport.ts";
import { QUESTION_ORDER, summarizeSurvey, type SurveyRow } from "../lib/survey.ts";

const base: Omit<SurveyRow, "id" | "created_at"> = {
  segment: "sme", business: "coffee", methods: ["visit", "maps"], before: "1_2d", after: "10_30m", reuse: "sure",
  productivity: 9, usefulness: 8, comment: null, consent: false, display_name: null, display_role: null, featured: false,
};
const rows: SurveyRow[] = [
  { ...base, id: 1, created_at: "2026-12-19T06:05:00Z", comment: "Цаг их хэмнэлээ & <гоё>", consent: true, display_name: "Анар", featured: true },
  { ...base, id: 2, created_at: "2026-12-18T01:00:00Z", segment: "large", business: null, methods: [], before: "3_7d", after: "1_2h", reuse: "likely", productivity: 7, usefulness: 10 },
];

/** Шахалтгүй ZIP-ийг central directory-гоор уншина (CRC шалгана). */
function unzip(b: Uint8Array): Map<string, string> {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let end = b.length - 22;
  assert.equal(v.getUint32(end, true), 0x06054b50, "end of central directory");
  const count = v.getUint16(end + 10, true);
  let p = v.getUint32(end + 16, true);
  const out = new Map<string, string>();
  for (let i = 0; i < count; i++) {
    assert.equal(v.getUint32(p, true), 0x02014b50);
    const crc = v.getUint32(p + 16, true), size = v.getUint32(p + 20, true), nlen = v.getUint16(p + 28, true), off = v.getUint32(p + 42, true);
    const name = new TextDecoder().decode(b.subarray(p + 46, p + 46 + nlen));
    assert.equal(v.getUint32(off, true), 0x04034b50, `local header ${name}`);
    const start = off + 30 + v.getUint16(off + 26, true) + v.getUint16(off + 28, true);
    const data = b.subarray(start, start + size);
    assert.equal(crc32(data), crc, `crc ${name}`);
    out.set(name, new TextDecoder().decode(data));
    p += 46 + nlen;
  }
  end = 0;
  return out;
}

test("xlsx: valid stored zip with workbook, styles and one sheet per tab; text is escaped", () => {
  assert.equal(crc32(new TextEncoder().encode("123456789")), 0xcbf43926, "standard CRC-32 check value");
  const files = unzip(buildXlsx([
    { name: "Тайлан", rows: [["Гарчиг"], ["a < b & c", 3, null, "ӨөҮү"]], bold: [0] },
    { name: "Тайлан", rows: [[1]] },
    { name: "x/y:z*?[very long name that goes past thirty one]", rows: [] },
  ]));
  for (const f of ["[Content_Types].xml", "_rels/.rels", "xl/workbook.xml", "xl/_rels/workbook.xml.rels", "xl/styles.xml", "xl/worksheets/sheet1.xml", "xl/worksheets/sheet2.xml", "xl/worksheets/sheet3.xml"]) assert.ok(files.has(f), f);
  const wb = files.get("xl/workbook.xml")!;
  assert.match(wb, /name="Тайлан"/);
  assert.equal((wb.match(/name="Тайлан/g) ?? []).length, 2);
  assert.doesNotMatch(wb, /name="Тайлан" sheetId="2"/, "duplicate sheet names are made unique");
  assert.match(wb, /name="x y z   very long name that goe"/, "forbidden chars replaced, cut to 31 chars");
  assert.match(wb, /name="Тайлан 2"/);
  const s1 = files.get("xl/worksheets/sheet1.xml")!;
  assert.match(s1, /<c r="A1" t="inlineStr" s="1">/);
  assert.match(s1, /a &lt; b &amp; c/);
  assert.match(s1, /<c r="B2" s="2"><v>3<\/v><\/c>/, "numbers stay numbers");
  assert.match(s1, /<c r="D2"[^>]*><is><t xml:space="preserve">ӨөҮү</);
  assert.doesNotMatch(s1, /C2/, "empty cells are skipped");
  assert.equal(xmlEscape("a\u0001b\u000bc\td"), "abc\td", "control characters XML forbids are dropped");
});

test("survey report: verbatim question text, time hero, distributions with %", () => {
  const t = surveyReportRows(summarizeSurvey(rows), "Бүгд", new Date("2026-12-19T06:00:00Z"));
  const text = surveyReportText(t);
  for (const q of QUESTION_ORDER) assert.ok(text.includes(`${q.n}. ${q.text}`), `question ${q.n} verbatim`);
  assert.match(text, /^Шүүлт\tБүгд$/m);
  assert.match(text, /^Гаргасан огноо\t2026-12-19 14:00$/m, "Ulaanbaatar time");
  assert.match(text, /^Нийт\t2$/m);
  assert.match(text, /^Жижиг, дунд бизнес эрхлэгч\t1$/m);
  assert.match(text, /^Сонорын өмнө \(медиан\)\t26 цаг$/m, "median of 12 h and 40 h");
  assert.match(text, /^Дахин ашиглана \(заавал \/ магадлал өндөр\)\t100%$/m);
  assert.match(text, /^Тийм, заавал ашиглана\t1\t50%$/m);
  assert.match(text, /^10 оноо\t1\t50%$/m);
  assert.match(text, /^Биечлэн очиж, хүний урсгал ажигладаг\t1\t50%$/m);
  assert.doesNotMatch(text, /\t$/m, "no trailing tabs");
  assert.ok(t.bold.includes(0));
  const empty = surveyReportText(surveyReportRows(summarizeSurvey([]), "Бүгд"));
  assert.match(empty, /^Сонорын өмнө \(медиан\)\t—$/m, "no answers → dashes, no NaN");
  assert.doesNotMatch(empty, /NaN|undefined|null/);
});

test("survey responses sheet: one row per answer, oldest first, labels not ids", () => {
  const r = surveyResponseRows(rows);
  assert.equal(r.length, 2);
  assert.equal(r[0].length, RESPONSE_HEADERS.length);
  assert.deepEqual(r[0].slice(0, 9), [1, "2026-12-18 09:00", "Том байгууллага", "", "3–7 хоног", "1–2 цаг", 7, 10, "Ашиглах магадлал өндөр"]);
  assert.equal(r[1][3], "Кофе шоп");
  assert.equal(r[1][9], "Биечлэн очиж, хүний урсгал ажигладаг; Google Maps, газрын зургаас хардаг");
  assert.deepEqual(r[1].slice(10), ["Цаг их хэмнэлээ & <гоё>", "Тийм", "Анар", "", "Тийм"]);
  const files = unzip(surveyWorkbook(rows, "Бүгд"));
  assert.match(files.get("xl/workbook.xml")!, /name="Тайлан".*name="Хариултууд"/);
  assert.match(files.get("xl/worksheets/sheet2.xml")!, /Цаг их хэмнэлээ &amp; &lt;гоё&gt;/);
  assert.equal(ubDateTime("2026-12-19T17:30:00Z"), "2026-12-20 01:30");
  assert.equal(surveyFileName(new Date("2026-12-19T17:30:00Z")), "sonor-asuumj-2026-12-20.xlsx");
});

test("admin survey UI has «Тайлан хуулах» and «Excel татах», disabled without answers", () => {
  const ui = readFileSync("components/AdminSurvey.tsx", "utf8");
  assert.match(ui, /Тайлан хуулах/);
  assert.match(ui, /Excel татах/);
  assert.equal((ui.match(/disabled=\{!rows\.length\}/g) ?? []).length, 2);
});
