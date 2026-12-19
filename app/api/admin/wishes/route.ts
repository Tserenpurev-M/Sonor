// GET /api/admin/wishes → хүслийн жагсаалт + хороо × үйлчилгээний нэгтгэл. Зөвхөн админ.
// DELETE { id } → хүсэл устгах (зөвхөн үндсэн админ).
import { ADMIN_COOKIE, readCookie } from "@/lib/adminAuth";
import { handleAdminDeleteWish, handleAdminWishes } from "@/lib/surveyService";
import { surveyStoreFromEnv } from "@/lib/server/surveyStore";

const auth = (req: Request) => ({ session: readCookie(req.headers.get("cookie"), ADMIN_COOKIE), password: process.env.FEEDBACK_ADMIN_PASSWORD, teamPassword: process.env.FEEDBACK_TEAM_PASSWORD, store: surveyStoreFromEnv() });
const noStore = { "cache-control": "no-store" };

export async function GET(req: Request) {
  const r = await handleAdminWishes(auth(req));
  return Response.json(r.body, { status: r.status, headers: noStore });
}

export async function DELETE(req: Request) {
  const r = await handleAdminDeleteWish(await req.json().catch(() => null), auth(req));
  return Response.json(r.body, { status: r.status, headers: noStore });
}
