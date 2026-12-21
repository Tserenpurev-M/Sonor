-- Нүүр хуудасны сэтгэгдлийг үндсэн админ (зөвхөн Tsepu) засах (Tsepu 12-21): үгийн алдаа, том/жижиг үсэг.
-- Хэрэглэгчийн эх бичвэр (comment, display_name, display_role) ХЭЗЭЭ Ч өөрчлөгдөхгүй — засвар тусдаа баганад.
-- null = засваргүй → эх бичвэр харагдана. Нүүр хуудас: *_edited ?? эх.
alter table public.survey_responses
  add column if not exists comment_edited      text check (char_length(comment_edited) <= 600),
  add column if not exists display_name_edited text check (char_length(display_name_edited) <= 60),
  add column if not exists display_role_edited text check (char_length(display_role_edited) <= 80),
  add column if not exists edited_at           timestamptz;
-- Нэр/албан тушаалыг зөвхөн хэрэглэгч өөрөө бичсэн бол засна (нэр зохиож нэмэхгүй).
alter table public.survey_responses drop constraint if exists survey_responses_edit_needs_original;
alter table public.survey_responses add constraint survey_responses_edit_needs_original check (
  (comment_edited is null or (consent and comment is not null)) and
  (display_name_edited is null or display_name is not null) and
  (display_role_edited is null or display_role is not null)
);
