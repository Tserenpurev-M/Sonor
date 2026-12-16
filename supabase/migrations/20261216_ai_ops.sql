-- AI тайлбарын хяналт (AI policy, хичээл #16): зогсоох товч + аудит лог.
-- Төсөл: bairshil-feedback. RLS асаалттай, policy байхгүй → anon/authenticated юу ч хийж чадахгүй;
-- зөвхөн сервер secret түлхүүрээр (FEEDBACK_SUPABASE_SECRET_KEY) хандана.

create table if not exists public.app_settings (
  key        text primary key check (char_length(key) <= 64),
  value      jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.app_settings enable row level security;
comment on table public.app_settings is 'Sonor server-side switches (ai_reports_enabled = kill switch). Server secret key only.';
insert into public.app_settings (key, value) values ('ai_reports_enabled', 'true'::jsonb)
  on conflict (key) do nothing;

create table if not exists public.ai_report_log (
  id             bigint generated always as identity primary key,
  created_at     timestamptz not null default now(),
  status         text not null check (status in ('ai_generated','ai_unavailable','ai_rate_limited','ai_error','ai_rejected','ai_disabled')),
  model          text check (char_length(model) <= 64),
  business_type  text check (char_length(business_type) <= 32),
  location_count smallint not null check (location_count between 1 and 2),
  radius_m       integer not null check (radius_m between 1 and 10000),
  warning_count  smallint not null default 0 check (warning_count between 0 and 50),
  reason         text check (char_length(reason) <= 300),
  cached         boolean not null default false,
  duration_ms    integer not null default 0 check (duration_ms between 0 and 600000)
);
alter table public.ai_report_log enable row level security;
create index if not exists ai_report_log_created_at_idx on public.ai_report_log (created_at desc);
comment on table public.ai_report_log is 'Sonor AI report audit log: status and counts only. No IP, coordinates, user text or AI output. Server secret key only.';
