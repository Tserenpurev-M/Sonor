// Санал хүсэлтийн хадгалалт: тусдаа Supabase төсөл «bairshil-feedback» (public.feedback).
// Хүснэгт RLS-тэй, policy байхгүй → anon/authenticated юу ч хийж чадахгүй; зөвхөн сервер secret түлхүүрээр.
// Түлхүүрүүд: FEEDBACK_SUPABASE_URL, FEEDBACK_SUPABASE_SECRET_KEY (хуучин .env-ийн SUPABASE_*-тай холихгүйн тулд тусдаа нэр).
import type { FeedbackInput, FeedbackKind, FeedbackRow, FeedbackStatus } from "../feedback.ts";

export interface FeedbackStore {
  insert(row: FeedbackInput): Promise<void>;
  list(f: { kind?: FeedbackKind; status?: FeedbackStatus; limit?: number }): Promise<FeedbackRow[]>;
  setStatus(id: number, status: FeedbackStatus): Promise<FeedbackRow | null>;
  /** true = устгасан, false = ийм id алга. */
  remove(id: number): Promise<boolean>;
}

export class StoreError extends Error {}

export function supabaseFeedbackStore(url: string, key: string, fetchImpl: typeof fetch = fetch): FeedbackStore {
  const base = `${url.replace(/\/+$/, "")}/rest/v1/feedback`;
  // Шинэ төрлийн (sb_secret_…) түлхүүр зөвхөн apikey толгойд; хуучин JWT service_role бол Bearer мөн.
  const headers: Record<string, string> = { apikey: key, "content-type": "application/json" };
  if (!key.startsWith("sb_")) headers.authorization = `Bearer ${key}`;

  const call = async (path: string, init: RequestInit) => {
    const r = await fetchImpl(`${base}${path}`, { ...init, headers: { ...headers, ...(init.headers as Record<string, string>) }, cache: "no-store" });
    if (!r.ok) throw new StoreError(`supabase ${r.status}`);
    return r;
  };

  return {
    async insert(row) {
      await call("", { method: "POST", headers: { prefer: "return=minimal" }, body: JSON.stringify(row) });
    },
    async list({ kind, status, limit = 200 }) {
      const q = new URLSearchParams({ select: "*", order: "created_at.desc", limit: String(Math.min(Math.max(1, limit), 500)) });
      if (kind) q.set("kind", `eq.${kind}`);
      if (status) q.set("status", `eq.${status}`);
      return (await call(`?${q}`, { method: "GET" })).json();
    },
    async setStatus(id, status) {
      const body = { status, resolved_at: status === "done" ? new Date().toISOString() : null };
      const rows: FeedbackRow[] = await (await call(`?id=eq.${Math.trunc(id)}`, {
        method: "PATCH", headers: { prefer: "return=representation" }, body: JSON.stringify(body),
      })).json();
      return rows[0] ?? null;
    },
    async remove(id) {
      const rows: unknown[] = await (await call(`?id=eq.${Math.trunc(id)}`, { method: "DELETE", headers: { prefer: "return=representation" } })).json();
      return rows.length > 0;
    },
  };
}

/** Тохируулаагүй бол null — маягт «түр ажиллахгүй» гэж үнэнээр хэлнэ. */
export function feedbackStoreFromEnv(): FeedbackStore | null {
  const url = process.env.FEEDBACK_SUPABASE_URL, key = process.env.FEEDBACK_SUPABASE_SECRET_KEY;
  return url && key ? supabaseFeedbackStore(url, key) : null;
}
