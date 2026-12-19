// GET /api/admin/ai → AI тайлбарын төлөв + сүүлийн 7 хоногийн лог; PATCH { enabled } → зогсоох товч.
// Зөвхөн нэвтэрсэн админ (cookie). SameSite=Strict cookie тул өөр сайтаас PATCH илгээх боломжгүй.
import { ADMIN_COOKIE, readCookie } from "@/lib/adminAuth";
import { handleAiStatus, handleAiToggle } from "@/lib/aiAdminService";
import { opsStoreFromEnv } from "@/lib/server/opsStore";

const auth = (req: Request) => ({
  session: readCookie(req.headers.get("cookie"), ADMIN_COOKIE),
  password: process.env.FEEDBACK_ADMIN_PASSWORD,
  teamPassword: process.env.FEEDBACK_TEAM_PASSWORD,
  store: opsStoreFromEnv(),
});
const noStore = { "cache-control": "no-store" };

export async function GET(req: Request) {
  const r = await handleAiStatus({ ...auth(req), keyConfigured: !!process.env.ANTHROPIC_API_KEY });
  return Response.json(r.body, { status: r.status, headers: noStore });
}

export async function PATCH(req: Request) {
  const raw = await req.json().catch(() => null);
  const r = await handleAiToggle(raw, auth(req));
  return Response.json(r.body, { status: r.status, headers: noStore });
}
