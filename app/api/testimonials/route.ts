// GET /api/testimonials → нүүр хуудасны урсдаг сэтгэгдэл (хэрэглэгч зөвшөөрсөн + админ сонгосон). 5 мин CDN кэш.
import { handleTestimonials } from "@/lib/surveyService";
import { surveyStoreFromEnv } from "@/lib/server/surveyStore";

export async function GET() {
  const r = await handleTestimonials(surveyStoreFromEnv());
  return Response.json(r.body, { status: r.status, headers: { "cache-control": "public, s-maxage=300, stale-while-revalidate=600" } });
}
