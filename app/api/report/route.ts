// POST /api/report  { khorooId, criteria }  →  ReportResponse
// Оноог СЕРВЕР дээр дахин тооцно (клиентийн илгээсэн тоонд итгэхгүй), AI зөвхөн тайлбарлана.
// ANTHROPIC_API_KEY байхгүй эсвэл алдаа гарвал mock тайлан буцаана — demo унахгүй.

import Anthropic from "@anthropic-ai/sdk";
import raw from "@/data/khoroo.json";
import { scoreAll, type Criteria } from "@/lib/scoring";
import { BUSINESS_TYPES, SEGMENTS } from "@/lib/businessTypes";
import type { KhorooData } from "@/lib/types";
import {
  ReportSchema, REPORT_JSON_SCHEMA, SYSTEM_PROMPT, buildFacts, findUnverifiedNumbers, mockReport, userPrompt,
  type ReportResponse,
} from "@/lib/report";

const data = raw as unknown as KhorooData;
const MODEL = "claude-sonnet-5-5";
const cache = new Map<string, ReportResponse>(); // demo үеэр ижил асуултыг дахин төлөхгүй

function parseBody(b: unknown): { khorooId: string; criteria: Criteria } | null {
  const o = b as { khorooId?: unknown; criteria?: Partial<Criteria> };
  const c = o?.criteria;
  if (typeof o?.khorooId !== "string" || !c) return null;
  if (!BUSINESS_TYPES.some((x) => x.id === c.businessType) || !SEGMENTS.some((x) => x.id === c.segment)) return null;
  const budget = Number(c.budget), areaM2 = Number(c.areaM2);
  if (!Number.isFinite(budget) || !Number.isFinite(areaM2) || areaM2 <= 0) return null;
  return { khorooId: o.khorooId, criteria: { businessType: c.businessType!, segment: c.segment!, budget, areaM2 } };
}

export async function POST(req: Request) {
  const body = parseBody(await req.json().catch(() => null));
  if (!body) return Response.json({ error: "Буруу хүсэлт" }, { status: 400 });

  const scored = scoreAll(data.khoroos, body.criteria);
  const s = scored.find((x) => x.khoroo.id === body.khorooId);
  if (!s) return Response.json({ error: "Хороо олдсонгүй" }, { status: 404 });

  const key = JSON.stringify(body);
  const hit = cache.get(key);
  if (hit) return Response.json(hit);

  const facts = buildFacts(s, scored.length, body.criteria);
  const mock = (reason: string): ReportResponse => ({
    report: mockReport(s, scored.length, body.criteria), source: "mock", reason, unverifiedNumbers: [],
  });

  if (!process.env.ANTHROPIC_API_KEY) return Response.json(mock("ANTHROPIC_API_KEY тохируулаагүй"));

  try {
    const client = new Anthropic();
    const res = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 4000,
      // Claude татгалзвал (refusal) өөр загвар автоматаар үргэлжлүүлнэ
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SYSTEM_PROMPT,
      output_config: { effort: "low", format: { type: "json_schema", schema: REPORT_JSON_SCHEMA } },
      messages: [{ role: "user", content: userPrompt(facts) }],
    });
    if (res.stop_reason === "refusal") return Response.json(mock("AI татгалзсан"));
    if (res.stop_reason === "max_tokens") return Response.json(mock("AI хариу тасарсан"));
    const text = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    const parsed = ReportSchema.safeParse(JSON.parse(text));
    if (!parsed.success) return Response.json(mock("AI хариуны бүтэц буруу"));

    const out: ReportResponse = {
      report: parsed.data, source: "ai", unverifiedNumbers: findUnverifiedNumbers(parsed.data, facts),
    };
    cache.set(key, out);
    return Response.json(out);
  } catch (e) {
    const reason =
      e instanceof Anthropic.AuthenticationError ? "API түлхүүр буруу"
      : e instanceof Anthropic.RateLimitError ? "AI хязгаарт хүрсэн"
      : e instanceof Anthropic.APIError ? `AI алдаа (${e.status ?? "сүлжээ"})`
      : e instanceof SyntaxError ? "AI хариу JSON биш"
      : "Тодорхойгүй алдаа";
    console.error("[report]", reason, e instanceof Error ? e.message : e);
    return Response.json(mock(reason));
  }
}
