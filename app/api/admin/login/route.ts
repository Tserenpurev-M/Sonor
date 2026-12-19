// POST /api/admin/login { password } → HttpOnly session cookie (үндсэн эсвэл багийн админ). GET → { role }. DELETE → гарах.
import { clientKey } from "@/lib/rateLimit";
import { ADMIN_COOKIE, clearCookie, readCookie, sessionCookie } from "@/lib/adminAuth";
import { createFeedbackLimits, handleLogin, handleWhoAmI } from "@/lib/feedbackService";

const limits = createFeedbackLimits();
const isHttps = (req: Request) => new URL(req.url).protocol === "https:" || req.headers.get("x-forwarded-proto") === "https";

export async function POST(req: Request) {
  const raw = await req.json().catch(() => null);
  const r = handleLogin(raw, { ip: clientKey(req.headers), password: process.env.FEEDBACK_ADMIN_PASSWORD, teamPassword: process.env.FEEDBACK_TEAM_PASSWORD, limits });
  const headers = new Headers(r.headers);
  if (r.token) headers.append("set-cookie", sessionCookie(r.token, isHttps(req)));
  return Response.json(r.body, { status: r.status, headers });
}

export async function GET(req: Request) {
  const r = handleWhoAmI({ session: readCookie(req.headers.get("cookie"), ADMIN_COOKIE), password: process.env.FEEDBACK_ADMIN_PASSWORD, teamPassword: process.env.FEEDBACK_TEAM_PASSWORD });
  return Response.json(r.body, { status: r.status, headers: { "cache-control": "no-store" } });
}

export async function DELETE(req: Request) {
  return Response.json({ ok: true }, { headers: { "set-cookie": clearCookie(isHttps(req)) } });
}
