// /api/admin/ai-ийн логик: AI тайлбарын төлөв, сүүлийн 7 хоногийн лог, зогсоох товч.
// Санал хүсэлтийн админтай ижил нэвтрэлт (HttpOnly, SameSite=Strict cookie).
import { canAdmin } from "./adminAuth.ts";
import { envAiDisabled, summarizeLog } from "./aiOps.ts";
import type { Result } from "./feedbackService.ts";
import type { OpsStore } from "./server/opsStore.ts";

interface Auth { session: string | null; password: string | undefined; teamPassword?: string; store: OpsStore | null }

export const STATS_DAYS = 7;
const RECENT = 15;

export async function handleAiStatus(o: Auth & { keyConfigured: boolean; env?: Record<string, string | undefined>; now?: number }): Promise<Result> {
  if (!canAdmin(o.session, o.password, o.teamPassword)) return { status: 401, body: { error: "unauthorized" } };
  if (!o.store) return { status: 503, body: { error: "unavailable" } };
  try {
    const since = new Date((o.now ?? Date.now()) - STATS_DAYS * 86_400_000).toISOString();
    const [adminEnabled, rows] = await Promise.all([o.store.getAiEnabled(), o.store.listLog(since)]);
    const envOff = envAiDisabled(o.env);
    return {
      status: 200,
      body: {
        admin_enabled: adminEnabled !== false,
        env_disabled: envOff,
        key_configured: o.keyConfigured,
        // Хэрэглэгч яг одоо Claude-ын тайлбар авч байгаа эсэх
        live: o.keyConfigured && !envOff && adminEnabled !== false,
        stats: summarizeLog(rows, STATS_DAYS),
        recent: rows.slice(0, RECENT),
      },
    };
  } catch {
    return { status: 502, body: { error: "store_failed" } };
  }
}

export async function handleAiToggle(raw: unknown, o: Auth): Promise<Result> {
  if (!canAdmin(o.session, o.password, o.teamPassword)) return { status: 401, body: { error: "unauthorized" } };
  if (!o.store) return { status: 503, body: { error: "unavailable" } };
  const enabled = (raw as { enabled?: unknown } | null)?.enabled;
  if (typeof enabled !== "boolean") return { status: 400, body: { error: "invalid" } };
  try {
    await o.store.setAiEnabled(enabled);
    console.info(`[ai-switch] admin set AI reports ${enabled ? "ON" : "OFF"}`);
    return { status: 200, body: { ok: true, admin_enabled: enabled } };
  } catch {
    return { status: 502, body: { error: "store_failed" } };
  }
}
