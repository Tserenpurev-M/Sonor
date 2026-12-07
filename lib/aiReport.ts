// AI тайлан үүсгэх (Anthropic SDK). Сервер талд л ажиллана — API түлхүүр клиент рүү гарахгүй.
// Түлхүүргүй, алдаатай, эсвэл хамгаалалтын шалгалтад тэнцээгүй үед AI тайлан БУЦААХГҮЙ —
// зөвхөн «AI биш» гэж шошголсон өгөгдлийн хураангуй өгнө.

import Anthropic from "@anthropic-ai/sdk";
import {
  AI_SECTIONS_JSON_SCHEMA, AiSectionsSchema, DATA_SUMMARY_LABEL, SYSTEM_PROMPT, buildDataSummary, buildSourcesSection,
  findGuardrailViolations, findUnverifiedNumbers, userPrompt, type ReportInput, type ReportResponse, type ReportStatus,
} from "./report.ts";

export const MODEL = "claude-sonnet-5-5";

/** Туршилтад орлуулах боломжтой хамгийн бага client интерфэйс. */
export interface MessagesClient {
  beta: { messages: { create: (params: Record<string, unknown>) => Promise<unknown> } };
}

interface MinimalMessage {
  stop_reason: string | null;
  content: { type: string; text?: string }[];
}

export const fallbackReport = (input: ReportInput, status: Exclude<ReportStatus, "ai_generated">, reason: string, warnings: string[] = []): ReportResponse => ({
  status, ai_report: null, data_summary: buildDataSummary(input), data_summary_label: DATA_SUMMARY_LABEL, reason, model: null, warnings,
});

export function buildRequest(input: ReportInput) {
  return {
    model: MODEL,
    max_tokens: 8000,
    // Claude татгалзвал (refusal) серверт өөр загвар үргэлжлүүлнэ
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: SYSTEM_PROMPT,
    output_config: { effort: "medium", format: { type: "json_schema", schema: AI_SECTIONS_JSON_SCHEMA } },
    messages: [{ role: "user", content: userPrompt(input) }],
  };
}

export async function generateReport(
  input: ReportInput,
  opts: { apiKey: string | undefined; client?: MessagesClient },
): Promise<ReportResponse> {
  if (!opts.apiKey && !opts.client) {
    return fallbackReport(input, "ai_unavailable", "AI үйлчилгээ тохируулаагүй байна (серверт API түлхүүр алга).");
  }
  const client: MessagesClient = opts.client ?? (new Anthropic({ apiKey: opts.apiKey }) as unknown as MessagesClient);
  try {
    const res = (await client.beta.messages.create(buildRequest(input))) as MinimalMessage;
    if (res.stop_reason === "refusal") return fallbackReport(input, "ai_error", "AI хүсэлтийг татгалзсан.");
    if (res.stop_reason === "max_tokens") return fallbackReport(input, "ai_error", "AI хариу тасарсан.");
    const text = res.content.flatMap((b) => (b.type === "text" && b.text ? [b.text] : [])).join("");
    const parsed = AiSectionsSchema.safeParse(JSON.parse(text));
    if (!parsed.success) return fallbackReport(input, "ai_error", "AI хариуны бүтэц буруу.");

    const violations = findGuardrailViolations(parsed.data);
    if (violations.length) {
      return fallbackReport(input, "ai_rejected", `AI хариу хамгаалалтын шалгалтад тэнцээгүй (${violations.join(", ")}). Харуулаагүй.`);
    }
    const unverified = findUnverifiedNumbers(parsed.data, input);
    return {
      status: "ai_generated",
      ai_report: { ...parsed.data, SOURCES_AND_REFERENCES: buildSourcesSection() },
      data_summary: null,
      data_summary_label: null,
      reason: null,
      model: MODEL,
      warnings: unverified.length ? [`Өгөгдөлд байхгүй тоо илэрсэн: ${unverified.join(", ")}. Найдахаасаа өмнө шалгана уу.`] : [],
    };
  } catch (e) {
    const reason =
      e instanceof Anthropic.AuthenticationError ? "AI API түлхүүр хүчингүй."
      : e instanceof Anthropic.RateLimitError ? "AI хязгаарт хүрсэн. Түр хүлээгээд дахин оролдоно уу."
      : e instanceof Anthropic.APIConnectionError ? "AI үйлчилгээтэй холбогдож чадсангүй."
      : e instanceof Anthropic.APIError ? `AI алдаа (${e.status ?? "тодорхойгүй"}).`
      : e instanceof SyntaxError ? "AI хариу JSON биш."
      : "Тодорхойгүй алдаа.";
    console.error("[report]", reason, e instanceof Error ? e.message : e);
    return fallbackReport(input, "ai_error", reason);
  }
}
