// Админ нэвтрэлт: нэг нууц үг (FEEDBACK_ADMIN_PASSWORD). Нэвтэрсний дараа HttpOnly cookie-д
// «дуусах хугацаа.HMAC» хадгална — нууц үг өөрөө cookie-д ОРОХГҮЙ. Нууц үг солигдвол бүх session хүчингүй.
import { createHmac, createHash, timingSafeEqual } from "node:crypto";

export const ADMIN_COOKIE = "bairshil_admin";
export const SESSION_MS = 8 * 60 * 60 * 1000;
export const MIN_PASSWORD_LENGTH = 12;

const digest = (s: string) => createHash("sha256").update(s, "utf8").digest();
const sign = (password: string, exp: number) => createHmac("sha256", password).update(`admin:${exp}`).digest("base64url");

/** Тогтмол хугацаат харьцуулалт (нууц үгийг тэмдэгт тэмдэгтээр таахаас хамгаална). */
export function passwordMatches(given: unknown, password: string | undefined): boolean {
  if (typeof given !== "string" || !password || password.length < MIN_PASSWORD_LENGTH) return false;
  return timingSafeEqual(digest(given), digest(password));
}

export function createSession(password: string, now = Date.now()): string {
  const exp = now + SESSION_MS;
  return `${exp}.${sign(password, exp)}`;
}

export function verifySession(token: string | undefined | null, password: string | undefined, now = Date.now()): boolean {
  if (!token || !password || password.length < MIN_PASSWORD_LENGTH) return false;
  const [expStr, sig] = token.split(".");
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp <= now || exp > now + SESSION_MS || !sig) return false;
  const want = Buffer.from(sign(password, exp));
  const got = Buffer.from(sig);
  return want.length === got.length && timingSafeEqual(want, got);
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
