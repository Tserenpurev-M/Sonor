// GET /api/admin/feedback?kind=&status= → саналуудын жагсаалт; PATCH { id, status } → шийдсэн/шинэ; DELETE { id } → устгах (зөвхөн үндсэн админ).
// Зөвхөн нэвтэрсэн админ (cookie). SameSite=Strict cookie тул өөр сайтаас PATCH илгээх боломжгүй.
import { ADMIN_COOKIE, readCookie } from "@/lib/adminAuth";
import { handleAdminDelete, handleAdminList, handleAdminUpdate } from "@/lib/feedbackService";
import { feedbackStoreFromEnv } from "@/lib/server/feedbackStore";

const auth = (req: Request) => ({
  session: readCookie(req.headers.get("cookie"), ADMIN_COOKIE),
  password: process.env.FEEDBACK_ADMIN_PASSWORD,
  teamPassword: process.env.FEEDBACK_TEAM_PASSWORD,
  store: feedbackStoreFromEnv(),
});
const noStore = { "cache-control": "no-store" };

export async function GET(req: Request) {
  const r = await handleAdminList(new URL(req.url).searchParams, auth(req));
  return Response.json(r.body, { status: r.status, headers: noStore });
}

export async function PATCH(req: Request) {
  const raw = await req.json().catch(() => null);
  const r = await handleAdminUpdate(raw, auth(req));
  return Response.json(r.body, { status: r.status, headers: noStore });
}

export async function DELETE(req: Request) {
  const r = await handleAdminDelete(await req.json().catch(() => null), auth(req));
  return Response.json(r.body, { status: r.status, headers: noStore });
}
