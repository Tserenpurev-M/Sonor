// Асуумж (survey_responses) ба хүслийн жагсаалт (wishes) — Supabase «bairshil-feedback».
// RLS асаалттай, policy байхгүй → зөвхөн сервер secret түлхүүрээр (FEEDBACK_SUPABASE_*).
import type { SurveyInput, SurveyRow, TestimonialEdit } from "../survey.ts";
import type { WishInput, WishRow } from "../wish.ts";

export interface SurveyStore {
  insertSurvey(row: SurveyInput): Promise<void>;
  listSurveys(): Promise<SurveyRow[]>;
  setFeatured(id: number, featured: boolean): Promise<SurveyRow | null>;
  getSurvey(id: number): Promise<SurveyRow | null>;
  /** Үндсэн админы засвар (эх баганыг өөрчлөхгүй). Зөвшөөрөлгүй / алга → null. */
  setEdit(id: number, edit: TestimonialEdit): Promise<SurveyRow | null>;
  /** Нүүр хуудсанд: зөвшөөрсөн + админ сонгосон. */
  listFeatured(limit?: number): Promise<SurveyRow[]>;
  insertWish(row: WishInput): Promise<void>;
  listWishes(): Promise<WishRow[]>;
  /** true = устгасан, false = ийм id алга. */
  deleteSurvey(id: number): Promise<boolean>;
  deleteWish(id: number): Promise<boolean>;
}

export function supabaseSurveyStore(url: string, key: string, fetchImpl: typeof fetch = fetch): SurveyStore {
  const root = `${url.replace(/\/+$/, "")}/rest/v1`;
  const headers: Record<string, string> = { apikey: key, "content-type": "application/json" };
  if (!key.startsWith("sb_")) headers.authorization = `Bearer ${key}`;
  const call = async (path: string, init: RequestInit) => {
    const r = await fetchImpl(`${root}${path}`, { ...init, headers: { ...headers, ...(init.headers as Record<string, string>) }, cache: "no-store" });
    if (!r.ok) throw new Error(`supabase ${r.status}`);
    return r;
  };
  const insert = async (table: string, row: unknown) => { await call(`/${table}`, { method: "POST", headers: { prefer: "return=minimal" }, body: JSON.stringify(row) }); };
  const list = async <T>(table: string, extra: Record<string, string> = {}): Promise<T[]> => {
    const q = new URLSearchParams({ select: "*", order: "created_at.desc", limit: "2000", ...extra });
    return (await call(`/${table}?${q}`, { method: "GET" })).json();
  };
  const remove = async (table: string, id: number) => {
    const rows: unknown[] = await (await call(`/${table}?id=eq.${Math.trunc(id)}`, { method: "DELETE", headers: { prefer: "return=representation" } })).json();
    return rows.length > 0;
  };
  return {
    insertSurvey: (row) => insert("survey_responses", row),
    listSurveys: () => list<SurveyRow>("survey_responses"),
    listFeatured: (limit = 30) => list<SurveyRow>("survey_responses", { featured: "eq.true", consent: "eq.true", comment: "not.is.null", limit: String(limit) }),
    async setFeatured(id, featured) {
      const rows: SurveyRow[] = await (await call(`/survey_responses?id=eq.${Math.trunc(id)}&consent=eq.true`, {
        method: "PATCH", headers: { prefer: "return=representation" }, body: JSON.stringify({ featured }),
      })).json();
      return rows[0] ?? null;
    },
    async getSurvey(id) {
      const rows = await list<SurveyRow>("survey_responses", { id: `eq.${Math.trunc(id)}`, limit: "1" });
      return rows[0] ?? null;
    },
    async setEdit(id, edit) {
      const edited = edit.comment_edited || edit.display_name_edited || edit.display_role_edited;
      const rows: SurveyRow[] = await (await call(`/survey_responses?id=eq.${Math.trunc(id)}&consent=eq.true`, {
        method: "PATCH", headers: { prefer: "return=representation" },
        body: JSON.stringify({ ...edit, edited_at: edited ? new Date().toISOString() : null }),
      })).json();
      return rows[0] ?? null;
    },
    insertWish: (row) => insert("wishes", row),
    listWishes: () => list<WishRow>("wishes"),
    deleteSurvey: (id) => remove("survey_responses", id),
    deleteWish: (id) => remove("wishes", id),
  };
}

export function surveyStoreFromEnv(): SurveyStore | null {
  const url = process.env.FEEDBACK_SUPABASE_URL, key = process.env.FEEDBACK_SUPABASE_SECRET_KEY;
  return url && key ? supabaseSurveyStore(url, key) : null;
}
