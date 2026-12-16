// AI хяналтын хадгалалт — санал хүсэлттэй ижил Supabase төсөл «bairshil-feedback».
//   public.app_settings  — зогсоох товчны төлөв (key = "ai_reports_enabled")
//   public.ai_report_log — тайлан бүрийн төлөв/тоо (хувийн мэдээлэлгүй)
// Хоёр хүснэгт RLS-тэй, policy байхгүй → зөвхөн сервер secret түлхүүрээр хандана.
import { AI_SWITCH_KEY, type AiLogEntry, type AiLogRow } from "../aiOps.ts";

export interface OpsStore {
  getAiEnabled(): Promise<boolean | null>;
  setAiEnabled(enabled: boolean): Promise<void>;
  insertLog(row: AiLogRow): Promise<void>;
  listLog(sinceIso: string, limit?: number): Promise<AiLogEntry[]>;
}

export class OpsStoreError extends Error {}

export function supabaseOpsStore(url: string, key: string, fetchImpl: typeof fetch = fetch): OpsStore {
  const base = `${url.replace(/\/+$/, "")}/rest/v1`;
  const headers: Record<string, string> = { apikey: key, "content-type": "application/json" };
  if (!key.startsWith("sb_")) headers.authorization = `Bearer ${key}`;

  const call = async (path: string, init: RequestInit) => {
    const r = await fetchImpl(`${base}${path}`, { ...init, headers: { ...headers, ...(init.headers as Record<string, string>) }, cache: "no-store" });
    if (!r.ok) throw new OpsStoreError(`supabase ${r.status}`);
    return r;
  };

  return {
    async getAiEnabled() {
      const rows: { value: unknown }[] = await (await call(`/app_settings?key=eq.${AI_SWITCH_KEY}&select=value`, { method: "GET" })).json();
      const v = rows[0]?.value;
      return typeof v === "boolean" ? v : null;
    },
    async setAiEnabled(enabled) {
      await call("/app_settings?on_conflict=key", {
        method: "POST",
        headers: { prefer: "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({ key: AI_SWITCH_KEY, value: enabled, updated_at: new Date().toISOString() }),
      });
    },
    async insertLog(row) {
      await call("/ai_report_log", { method: "POST", headers: { prefer: "return=minimal" }, body: JSON.stringify(row) });
    },
    async listLog(sinceIso, limit = 2000) {
      const q = new URLSearchParams({
        select: "*", order: "created_at.desc", created_at: `gte.${sinceIso}`, limit: String(Math.min(Math.max(1, limit), 5000)),
      });
      return (await call(`/ai_report_log?${q}`, { method: "GET" })).json();
    },
  };
}

/** Санал хүсэлтийн сантай ижил env. Тохируулаагүй бол null — товч ба лог идэвхгүй, AI хэвээр ажиллана. */
export function opsStoreFromEnv(): OpsStore | null {
  const url = process.env.FEEDBACK_SUPABASE_URL, key = process.env.FEEDBACK_SUPABASE_SECRET_KEY;
  return url && key ? supabaseOpsStore(url, key) : null;
}
