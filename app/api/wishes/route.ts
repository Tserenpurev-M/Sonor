// POST /api/wishes { category, other_text?, note?, lat+lng | khoroo } → зөвхөн хорооны код хадгална, координатыг хаяна.
import { clientKey } from "@/lib/rateLimit";
import { createSurveyLimits, handleWish } from "@/lib/surveyService";
import { surveyStoreFromEnv } from "@/lib/server/surveyStore";
import { knownKhoroo, resolveKhoroo } from "@/lib/server/resolveKhoroo";

const limits = createSurveyLimits();

export async function POST(req: Request) {
  const raw = await req.json().catch(() => null);
  const r = await handleWish(raw, { ip: clientKey(req.headers), store: surveyStoreFromEnv(), limits, resolveKhoroo, knownKhoroo });
  return Response.json(r.body, { status: r.status, headers: r.headers });
}
