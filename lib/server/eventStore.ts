// Хэрэглээний статистикийн хадгалалт — Supabase «bairshil-feedback», public.site_events (RLS, policy-гүй → зөвхөн secret түлхүүр).
import type { EventRow, SiteEvent } from "../analytics.ts";

export interface EventStore {
  insert(rows: SiteEvent[]): Promise<void>;
  /** sinceIso-оос хойшхи бүх мөр (Supabase нэг хүсэлтэд 1000 мөр л өгдөг тул хуудаслана), max хүртэл. */
  list(sinceIso: string, max?: number): Promise<EventRow[]>;
}

const PAGE = 1000;
const COLS = "created_at,session,event,business,price_level,khoroo,via,ref,device";

export function supabaseEventStore(url: string, key: string, fetchImpl: typeof fetch = fetch): EventStore {
  const base = `${url.replace(/\/+$/, "")}/rest/v1/site_events`;
  const headers: Record<string, string> = { apikey: key, "content-type": "application/json" };
  if (!key.startsWith("sb_")) headers.authorization = `Bearer ${key}`;
  const call = async (q: string, init: RequestInit) => {
    const r = await fetchImpl(`${base}${q}`, { ...init, headers: { ...headers, ...(init.headers as Record<string, string>) }, cache: "no-store" });
    if (!r.ok) throw new Error(`supabase ${r.status}`);
    return r;
  };
  return {
    async insert(rows) {
      if (rows.length) await call("", { method: "POST", headers: { prefer: "return=minimal" }, body: JSON.stringify(rows) });
    },
    async list(sinceIso, max = 50_000) {
      const out: EventRow[] = [];
      for (let offset = 0; offset < max; offset += PAGE) {
        const q = new URLSearchParams({ select: COLS, created_at: `gte.${sinceIso}`, order: "created_at.asc,id.asc", limit: String(PAGE), offset: String(offset) });
        const page: EventRow[] = await (await call(`?${q}`, { method: "GET" })).json();
        out.push(...page);
        if (page.length < PAGE) break;
      }
      return out;
    },
  };
}

export function eventStoreFromEnv(): EventStore | null {
  const url = process.env.FEEDBACK_SUPABASE_URL, key = process.env.FEEDBACK_SUPABASE_SECRET_KEY;
  return url && key ? supabaseEventStore(url, key) : null;
}
