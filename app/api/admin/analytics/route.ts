// GET /api/admin/analytics?days=7|30 → нэргүй хэрэглээний хураангуй. Зөвхөн нэвтэрсэн админ (cookie).
import { ADMIN_COOKIE, readCookie } from "@/lib/adminAuth";
import { handleAnalytics } from "@/lib/eventsService";
import { eventStoreFromEnv } from "@/lib/server/eventStore";
import { getContext } from "@/lib/server/context";

export async function GET(req: Request) {
  const names = Object.fromEntries(getContext().khoroos.map((k) => [k.id, k.name]));
  const r = await handleAnalytics({
    session: readCookie(req.headers.get("cookie"), ADMIN_COOKIE),
    password: process.env.FEEDBACK_ADMIN_PASSWORD,
    teamPassword: process.env.FEEDBACK_TEAM_PASSWORD,
    store: eventStoreFromEnv(),
    days: Number(new URL(req.url).searchParams.get("days")),
    names,
  });
  return Response.json(r.body, { status: r.status, headers: { "cache-control": "no-store" } });
}
