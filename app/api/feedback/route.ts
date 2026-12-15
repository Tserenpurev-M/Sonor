// POST /api/feedback  { kind, message, context?, website? } → нэргүй санал хүсэлт хадгална.
// IP-г зөвхөн санах ойд хязгаар тоолоход ашиглана, хадгалахгүй.
import { clientKey } from "@/lib/rateLimit";
import { createFeedbackLimits, handleFeedback } from "@/lib/feedbackService";
import { feedbackStoreFromEnv } from "@/lib/server/feedbackStore";

const limits = createFeedbackLimits();

export async function POST(req: Request) {
  const raw = await req.json().catch(() => null);
  const r = await handleFeedback(raw, { ip: clientKey(req.headers), store: feedbackStoreFromEnv(), limits });
  return Response.json(r.body, { status: r.status, headers: r.headers });
}
