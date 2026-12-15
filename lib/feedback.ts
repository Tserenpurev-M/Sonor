// Хэрэглэгчийн санал хүсэлт: нэргүй. Нэр, имэйл, утас, IP, яг байршлын цэг ХАДГАЛАХГҮЙ.
// Хэрэглэгч санамсаргүй бичсэн имэйл/утасны дугаарыг хадгалахаас өмнө нууна.
import { getBusinessType } from "./businessTypes.ts";

export const FEEDBACK_KINDS = {
  idea: "Санал",
  bug: "Алдаа",
  critique: "Шүүмж",
} as const;
/** Төрөл бүрийн icon (components/Icon.tsx). «Алдаа» = анхааруулгын тойрог, цох биш. */
export const FEEDBACK_ICONS = { idea: "idea", bug: "alert", critique: "chat" } as const;
export type FeedbackKind = keyof typeof FEEDBACK_KINDS;
export const FEEDBACK_STATUSES = ["new", "done"] as const;
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];

export const MESSAGE_MIN = 3;
export const MESSAGE_MAX = 1000;

/** Санал илгээх үед хэрэглэгч юу харж байсан (алдааг давтаж олоход). Яг координат ОРОХГҮЙ. */
export interface FeedbackContext {
  business?: string;
  khoroo?: string;
  mode?: "cluster" | "gap";
  view?: "landing" | "list" | "detail";
  screen?: "phone" | "desktop";
}

export interface FeedbackInput { kind: FeedbackKind; message: string; context: FeedbackContext }

export interface FeedbackRow extends FeedbackInput {
  id: number;
  created_at: string;
  status: FeedbackStatus;
  resolved_at: string | null;
}

export const isKind = (k: unknown): k is FeedbackKind => typeof k === "string" && Object.hasOwn(FEEDBACK_KINDS, k);
export const isStatus = (s: unknown): s is FeedbackStatus => typeof s === "string" && (FEEDBACK_STATUSES as readonly string[]).includes(s);

const EMAIL = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}/gu;
// Монгол дугаар 8 оронтой, 5–9-өөр эхэлнэ (+976 угтвартай байж болно), дунд нь зай/зураас байж болно.
// 1/2-оор эхэлбэл нуухгүй — «2025-2026» гэх мэт он хадгалагдана.
const PHONE = /(?:\+?976[\s-]?)?(?<!\d)[5-9]\d{3}[\s-]?\d{4}(?!\d)/g;
export const HIDDEN = "[нуусан]";

/** Имэйл, утасны дугаарыг [нуусан] болгоно. */
export function maskPersonal(s: string): string {
  return s.replace(EMAIL, HIDDEN).replace(PHONE, HIDDEN);
}

export function cleanMessage(s: string): string {
  return s
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function cleanContext(raw: unknown): FeedbackContext {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const c: FeedbackContext = {};
  if (typeof o.business === "string" && getBusinessType(o.business)) c.business = o.business;
  if (typeof o.khoroo === "string" && /^[A-Z]{2,5}-\d{1,3}$/.test(o.khoroo)) c.khoroo = o.khoroo;
  if (o.mode === "cluster" || o.mode === "gap") c.mode = o.mode;
  if (o.view === "landing" || o.view === "list" || o.view === "detail") c.view = o.view;
  if (o.screen === "phone" || o.screen === "desktop") c.screen = o.screen;
  return c;
}

export type ParseResult =
  | { ok: true; value: FeedbackInput }
  | { ok: true; bot: true }
  | { ok: false; error: "invalid_kind" | "too_short" | "too_long" | "invalid" };

/** Клиентээс ирсэн бүх зүйлийг шалгана; зөвшөөрөгдсөн талбараас өөр юу ч хадгалагдахгүй. */
export function parseFeedback(raw: unknown): ParseResult {
  if (!raw || typeof raw !== "object") return { ok: false, error: "invalid" };
  const o = raw as Record<string, unknown>;
  // Бот хамгаалалт: хүнд харагдахгүй талбар бөглөгдсөн бол амжилттай мэт хариулаад хадгалахгүй
  if (typeof o.website === "string" && o.website.trim() !== "") return { ok: true, bot: true };
  if (!isKind(o.kind)) return { ok: false, error: "invalid_kind" };
  if (typeof o.message !== "string") return { ok: false, error: "invalid" };
  const message = maskPersonal(cleanMessage(o.message));
  if ([...message].length < MESSAGE_MIN) return { ok: false, error: "too_short" };
  if ([...message].length > MESSAGE_MAX) return { ok: false, error: "too_long" };
  return { ok: true, value: { kind: o.kind, message, context: cleanContext(o.context) } };
}

const KHOROO_DISTRICT: Record<string, string> = {
  BGD: "Баянгол", BZD: "Баянзүрх", CHD: "Чингэлтэй", SBD: "Сүхбаатар", SKHD: "Сонгинохайрхан",
  KHUD: "Хан-Уул", NAL: "Налайх", BH: "Багахангай", BN: "Багануур",
};

/** Админд харуулах: «BZD-11» → «Баянзүрх 11-р хороо». */
export function khorooLabel(id: string | undefined): string | null {
  if (!id) return null;
  const [d, n] = id.split("-");
  return KHOROO_DISTRICT[d] ? `${KHOROO_DISTRICT[d]} ${Number(n)}-р хороо` : id;
}
