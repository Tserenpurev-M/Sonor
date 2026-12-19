// Админ нэвтрэлт: хоёр түвшин (Tsepu 12-19).
//   FEEDBACK_ADMIN_PASSWORD → «owner» = үндсэн админ (зөвхөн Tsepu): бүх үйлдэл + УСТГАХ. Session: «дуусах.HMAC».
//   FEEDBACK_TEAM_PASSWORD  → «team»  = багийн админ: устгахаас бусад бүх үйлдэл. Session: «team.дуусах.HMAC».
// Түвшин бүр өөр түлхүүр + өөр мессежээр гарын үсэг зурна. Нууц үг өөрөө cookie-д ОРОХГҮЙ.
// Нэг түвшний нууц үг солигдвол зөвхөн тэр түвшний session хүчингүй болно.
import { createHmac, createHash, timingSafeEqual } from "node:crypto";

export const ADMIN_COOKIE = "bairshil_admin";
export const SESSION_MS = 8 * 60 * 60 * 1000;
export const MIN_PASSWORD_LENGTH = 12;

const digest = (s: string) => createHash("sha256").update(s, "utf8").digest();
export type AdminRole = "owner" | "team";
const TEAM_PREFIX = "team.";
// owner-ийн мессеж «admin:» хэвээр — өмнө нэвтэрсэн session-ууд хүчинтэй үлдэнэ
const sign = (password: string, exp: number, role: AdminRole = "owner") =>
  createHmac("sha256", password).update(`${role === "owner" ? "admin" : "team"}:${exp}`).digest("base64url");

/** Тогтмол хугацаат харьцуулалт (нууц үгийг тэмдэгт тэмдэгтээр таахаас хамгаална). */
export function passwordMatches(given: unknown, password: string | undefined): boolean {
  if (typeof given !== "string" || !password || password.length < MIN_PASSWORD_LENGTH) return false;
  return timingSafeEqual(digest(given), digest(password));
}

export function createSession(password: string, now = Date.now(), role: AdminRole = "owner"): string {
  const exp = now + SESSION_MS;
  const tok = `${exp}.${sign(password, exp, role)}`;
  return role === "team" ? TEAM_PREFIX + tok : tok;
}

function checkToken(tok: string, password: string | undefined, role: AdminRole, now: number): boolean {
  if (!password || password.length < MIN_PASSWORD_LENGTH) return false;
  const parts = tok.split(".");
  if (parts.length !== 2) return false;
  const [expStr, sig] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp <= now || exp > now + SESSION_MS || !sig) return false;
  const want = Buffer.from(sign(password, exp, role));
  const got = Buffer.from(sig);
  return want.length === got.length && timingSafeEqual(want, got);
}

/** Зөвхөн ҮНДСЭН админы (owner) session. Багийн session энд үргэлж false. */
export function verifySession(token: string | undefined | null, password: string | undefined, now = Date.now()): boolean {
  if (!token || token.startsWith(TEAM_PREFIX)) return false;
  return checkToken(token, password, "owner", now);
}

/** Session-ий түвшин: "owner" | "team" | null (нэвтрээгүй / хугацаа дууссан / нууц үг солигдсон). */
export function sessionRole(token: string | undefined | null, password: string | undefined, teamPassword: string | undefined, now = Date.now()): AdminRole | null {
  if (!token) return null;
  if (token.startsWith(TEAM_PREFIX)) return checkToken(token.slice(TEAM_PREFIX.length), teamPassword, "team", now) ? "team" : null;
  return checkToken(token, password, "owner", now) ? "owner" : null;
}

/** Админы үйлдэл (унших, нүүрэнд гаргах, AI товч, «Шийдсэн»): owner эсвэл team. */
export const canAdmin = (token: string | undefined | null, password: string | undefined, teamPassword: string | undefined, now = Date.now()) =>
  sessionRole(token, password, teamPassword, now) !== null;

/** Устгах үйлдлийн хамгаалалт: owner → null (зөвшөөрнө), team → 403 owner_only, бусад → 401. */
export function ownerDenied(token: string | null, password: string | undefined, teamPassword: string | undefined): { status: number; body: Record<string, unknown> } | null {
  const role = sessionRole(token, password, teamPassword);
  if (role === "owner") return null;
  return role === "team" ? { status: 403, body: { error: "owner_only" } } : { status: 401, body: { error: "unauthorized" } };
}

export function readCookie(header: string | null, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}

export function sessionCookie(token: string, secure: boolean): string {
  return `${ADMIN_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_MS / 1000}${secure ? "; Secure" : ""}`;
}

export function clearCookie(secure: boolean): string {
  return `${ADMIN_COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure ? "; Secure" : ""}`;
}
