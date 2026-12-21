// 2026-12-21: нүүрний сэтгэгдлийг ЗӨВХӨН үндсэн админ (Tsepu) засна; хэрэглэгчийн эх бичвэр хэзээ ч өөрчлөгдөхгүй.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isEdited, parseTestimonialEdit, shownText, toTestimonial, type SurveyRow } from "../lib/survey.ts";
import { handleAdminEditSurvey, handleTestimonials } from "../lib/surveyService.ts";
import { createSession } from "../lib/adminAuth.ts";
import { supabaseSurveyStore, type SurveyStore } from "../lib/server/surveyStore.ts";

const PW = "correct-horse-battery";
const TPW = "team-admin-password-42";

const base = (o: Partial<SurveyRow> = {}): SurveyRow => ({
  id: 1, created_at: "2026-12-20T00:00:00Z", segment: "sme", business: null, methods: [], before: "1_2d", after: "10_30m",
  productivity: 9, usefulness: 8, reuse: "sure", comment: "сайт их хэрэгтэй байсан, баярлалаа", consent: true,
  display_name: "бат", display_role: null, featured: true, ...o,
});

function mem(rows: SurveyRow[]) {
  const store: SurveyStore = {
    async insertSurvey() {}, async listSurveys() { return rows; },
    async setFeatured() { return null; },
    async listFeatured() { return rows.filter((r) => r.featured && r.consent && r.comment); },
    async getSurvey(id) { return rows.find((x) => x.id === id) ?? null; },
    async setEdit(id, edit) { const r = rows.find((x) => x.id === id && x.consent); if (!r) return null; Object.assign(r, edit); return r; },
    async insertWish() {}, async listWishes() { return []; },
    async deleteSurvey() { return false; }, async deleteWish() { return false; },
  };
  return store;
}
const owner = () => ({ session: createSession(PW), password: PW, teamPassword: TPW });
const team = () => ({ session: createSession(TPW, Date.now(), "team"), password: PW, teamPassword: TPW });

test("landing shows the edit, falls back to the original; original never touched", async () => {
  const rows = [base()];
  const store = mem(rows);
  const r = await handleAdminEditSurvey({ id: 1, comment: "Сайт их хэрэгтэй байсан. Баярлалаа!", name: "Бат", role: "" }, { ...owner(), store });
  assert.equal(r.status, 200);
  assert.equal(rows[0].comment, "сайт их хэрэгтэй байсан, баярлалаа", "original kept");
  assert.equal(rows[0].display_name, "бат", "original name kept");
  const t = (await handleTestimonials(store)).body as { items: { comment: string; name: string }[] };
  assert.equal(t.items[0].comment, "Сайт их хэрэгтэй байсан. Баярлалаа!");
  assert.equal(t.items[0].name, "Бат");
  // эх рүү буцаах
  const back = await handleAdminEditSurvey({ id: 1, comment: null, name: null, role: null }, { ...owner(), store });
  assert.equal(back.status, 200);
  assert.ok(!isEdited(rows[0]));
  assert.equal(toTestimonial(rows[0])!.comment, "сайт их хэрэгтэй байсан, баярлалаа");
});

test("only the owner can edit: team → 403, guest → 401, nothing stored", async () => {
  const rows = [base()];
  const store = mem(rows);
  assert.equal((await handleAdminEditSurvey({ id: 1, comment: "X" }, { ...team(), store })).status, 403);
  assert.equal((await handleAdminEditSurvey({ id: 1, comment: "X" }, { session: null, password: PW, teamPassword: TPW, store })).status, 401);
  assert.equal((await handleAdminEditSurvey({ id: 1, comment: "X" }, { session: "forged.sig", password: PW, teamPassword: TPW, store })).status, 401);
  assert.ok(!isEdited(rows[0]));
});

test("edit rules: no invented name/role, no consent → 409, empty comment / too long → 400, unchanged → null", () => {
  assert.deepEqual(parseTestimonialEdit({ role: "Захирал" }, base()), { ok: false, error: "no_original" }, "user wrote no role");
  assert.deepEqual(parseTestimonialEdit({ comment: "Сайн" }, base({ consent: false, featured: false, display_name: null })), { ok: false, error: "no_original" });
  assert.deepEqual(parseTestimonialEdit({ comment: "   " }, base()), { ok: false, error: "empty_comment" });
  assert.deepEqual(parseTestimonialEdit({ comment: "я".repeat(601) }, base()), { ok: false, error: "too_long" });
  assert.deepEqual(parseTestimonialEdit({ name: "Б".repeat(61) }, base()), { ok: false, error: "too_long" });
  assert.deepEqual(parseTestimonialEdit({ comment: 5 }, base()), { ok: false, error: "invalid" });
  const same = parseTestimonialEdit({ comment: "  сайт их хэрэгтэй байсан, баярлалаа ", name: "бат" }, base());
  assert.ok(same.ok && same.value.comment_edited === null && same.value.display_name_edited === null, "unchanged = no edit");
  const nm = parseTestimonialEdit({ name: "  Бат   Болд " }, base());
  assert.ok(nm.ok && nm.value.display_name_edited === "Бат Болд", "name collapsed to one line");
});

test("http status: missing row 404, bad id 400", async () => {
  const store = mem([base()]);
  assert.equal((await handleAdminEditSurvey({ id: 99, comment: "X" }, { ...owner(), store })).status, 404);
  assert.equal((await handleAdminEditSurvey({ id: "x", comment: "X" }, { ...owner(), store })).status, 400);
  assert.equal((await handleAdminEditSurvey({ id: 1, role: "Захирал" }, { ...owner(), store })).status, 409);
});

test("shownText ignores an edit whose original is gone; admin UI gates the button on the owner", () => {
  assert.equal(shownText(base({ display_role: null, display_role_edited: "Захирал" })).role, null);
  const ui = readFileSync(new URL("../components/AdminFeedback.tsx", import.meta.url), "utf8");
  assert.match(ui, /canEdit=\{isOwner\}/);
});

test("supabase store: PATCH writes only the *_edited columns + edited_at, filtered by consent", async () => {
  const calls: { url: string; init: RequestInit }[] = [];
  const f = (async (url: string, init: RequestInit) => { calls.push({ url, init }); return new Response("[]", { status: 200 }); }) as unknown as typeof fetch;
  const s = supabaseSurveyStore("https://x.supabase.co", "sb_secret_x", f);
  await s.setEdit(7, { comment_edited: "Сайн", display_name_edited: null, display_role_edited: null });
  const c = calls[0];
  assert.equal(c.init.method, "PATCH");
  assert.match(c.url, /survey_responses\?id=eq\.7&consent=eq\.true$/);
  const body = JSON.parse(String(c.init.body));
  assert.deepEqual(Object.keys(body).sort(), ["comment_edited", "display_name_edited", "display_role_edited", "edited_at"]);
  assert.ok(body.edited_at);
  await s.setEdit(7, { comment_edited: null, display_name_edited: null, display_role_edited: null });
  assert.equal(JSON.parse(String(calls[1].init.body)).edited_at, null, "revert clears edited_at");
});
