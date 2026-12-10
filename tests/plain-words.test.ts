// 2026-12-10 эцсийн шалгалт: аппын тэмдэг «Албан статистик / Тооцоолсон» болсон ч тайлан, тайлбар цонхонд
// «эхийн баримт», «загварчилсан» гэсэн хуучин үг үлдсэн байв. Хэрэглэгчид харагдах бүх текст нэг үгээр ярих ёстой.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CENTER_POINT, ctx } from "./helpers.ts";
import { analyzeLocation } from "../lib/analysis.ts";
import { buildDataSummary, buildReportInput, buildSourcesSection, SYSTEM_PROMPT } from "../lib/report.ts";

const OLD = /эхийн баримт|загварчилсан/i;

test("report sources and the no-AI summary use the same plain words as the app badges", () => {
  const a = analyzeLocation(ctx, CENTER_POINT, 1000, "coffee", 5);
  const input = buildReportInput([a], "coffee");
  const summary = JSON.stringify(buildDataSummary(input));
  for (const s of [...buildSourcesSection(), summary, JSON.stringify(input)]) assert.doesNotMatch(s, OLD, s.slice(0, 120));
});

test("AI is told to use the app's badge words, not jargon", () => {
  assert.match(SYSTEM_PROMPT, /Албан статистик/);
  assert.match(SYSTEM_PROMPT, /Тооцоолсон/);
});

test("method dialog has no old jargon", () => {
  assert.doesNotMatch(readFileSync("components/MethodDialog.tsx", "utf8").replace(/^\s*\/\/.*$/gm, ""), OLD);
});
