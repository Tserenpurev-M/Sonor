// GET /api/admin/survey → бүх хариулт + тайлан; PATCH { id, featured } → нүүр хуудсанд харуулах/нуух. Зөвхөн админ.
// PUT { id, comment, name, role } → нүүрний сэтгэгдлийн бичвэр засах (зөвхөн үндсэн админ; эх бичвэр хадгалагдана).
// DELETE { id } → хариулт устгах (зөвхөн үндсэн админ).
import { ADMIN_COOKIE, readCookie } from "@/lib/adminAuth";
import { handleAdminDeleteSurvey, handleAdminEditSurvey, handleAdminFeature, handleAdminSurvey } from "@/lib/surveyService";
import { surveyStoreFromEnv } from "@/lib/server/surveyStore";

const auth = (req: Request) => ({ session: readCookie(req.headers.get("cookie"), ADMIN_COOKIE), password: process.env.FEEDBACK_ADMIN_PASSWORD, teamPassword: process.env.FEEDBACK_TEAM_PASSWORD, store: surveyStoreFromEnv() });
const noStore = { "cache-control": "no-store" };

export async function GET(req: Request) {
  const r = await handleAdminSurvey(auth(req));
  return Response.json(r.body, { status: r.status, headers: noStore });
}

export async function PATCH(req: Request) {
  const r = await handleAdminFeature(await req.json().catch(() => null), auth(req));
  return Response.json(r.body, { status: r.status, headers: noStore });
}

export async function PUT(req: Request) {
  const r = await handleAdminEditSurvey(await req.json().catch(() => null), auth(req));
  return Response.json(r.body, { status: r.status, headers: noStore });
}

export async function DELETE(req: Request) {
  const r = await handleAdminDeleteSurvey(await req.json().catch(() => null), auth(req));
  return Response.json(r.body, { status: r.status, headers: noStore });
}
