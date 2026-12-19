// POST /api/survey — хэрэглээний дараах асуумж. IP-г зөвхөн санах ойд хязгаар тоолоход ашиглана.
import { clientKey } from "@/lib/rateLimit";
import { createSurveyLimits, handleSurvey } from "@/lib/surveyService";
import { surveyStoreFromEnv } from "@/lib/server/surveyStore";

const limits = createSurveyLimits();

export async function POST(req: Request) {
  const raw = await req.json().catch(() => null);
  const r = await handleSurvey(raw, { ip: clientKey(req.headers), store: surveyStoreFromEnv(), limits });
  return Response.json(r.body, { status: r.status, headers: r.headers });
}
