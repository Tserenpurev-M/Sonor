// GET /api/admin/wishes → хүслийн жагсаалт + хороо × үйлчилгээний нэгтгэл. Зөвхөн админ.
import { ADMIN_COOKIE, readCookie } from "@/lib/adminAuth";
import { handleAdminWishes } from "@/lib/surveyService";
import { surveyStoreFromEnv } from "@/lib/server/surveyStore";

export async function GET(req: Request) {
  const r = await handleAdminWishes({ session: readCookie(req.headers.get("cookie"), ADMIN_COOKIE), password: process.env.FEEDBACK_ADMIN_PASSWORD, store: surveyStoreFromEnv() });
  return Response.json(r.body, { status: r.status, headers: { "cache-control": "no-store" } });
}
