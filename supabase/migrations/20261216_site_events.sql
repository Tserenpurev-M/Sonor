-- Сайтын нэргүй хэрэглээний статистик (/admin). Төсөл: bairshil-feedback.
-- Хадгалахгүй: нэр, IP, координат, cookie, user-agent. session = табын sessionStorage-ийн санамсаргүй 16 hex.
-- RLS асаалттай, policy байхгүй → зөвхөн сервер secret түлхүүрээр (FEEDBACK_SUPABASE_SECRET_KEY) хандана.

create table if not exists public.site_events (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  session     text not null check (session ~ '^[0-9a-f]{16}$'),
  event       text not null check (event in ('visit','business','price','place_open','compare','ai_report','rent_click')),
  business    text check (char_length(business) <= 32),
  price_level text check (price_level in ('low','mid','high')),
  khoroo      text check (khoroo ~ '^[A-Z]{1,5}-[0-9]{2}$'),
  via         text check (via in ('list','map','gps')),
  ref         text check (char_length(ref) <= 64),
  device      text check (device in ('mobile','desktop'))
);
alter table public.site_events enable row level security;
create index if not exists site_events_created_at_idx on public.site_events (created_at desc);
comment on table public.site_events is 'Sonor anonymous usage events for /admin. No IP, coordinates, cookies or user-agent. Server secret key only.';
