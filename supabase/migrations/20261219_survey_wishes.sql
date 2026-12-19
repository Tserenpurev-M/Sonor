-- Хэрэглээний дараах асуумж + хүслийн жагсаалт (Tsepu 12-19, Demo Day). Төсөл: bairshil-feedback.
-- RLS асаалттай, policy байхгүй → зөвхөн сервер secret түлхүүрээр (FEEDBACK_SUPABASE_SECRET_KEY).
-- Хадгалахгүй: IP, координат, имэйл, утас. Нэр/албан тушаал зөвхөн consent = true үед.

create table if not exists public.survey_responses (
  id            bigint generated always as identity primary key,
  created_at    timestamptz not null default now(),
  segment       text not null check (segment in ('sme','large')),
  business      text check (business in ('coffee','restaurant','retail','office_service','other')),
  methods       text[] not null default '{}' check (methods <@ array['visit','people','ads','maps','stats','intuition']::text[]),
  before        text not null check (before in ('lt1h','1_3h','3_5h','1_2d','3_7d','gt7d')),
  after         text not null check (after in ('lt10m','10_30m','30_60m','1_2h','2_5h','gt5h')),
  productivity  smallint not null check (productivity between 1 and 10),
  usefulness    smallint not null check (usefulness between 1 and 10),
  reuse         text not null check (reuse in ('sure','likely','unsure','unlikely','no')),
  comment       text check (char_length(comment) <= 600),
  consent       boolean not null default false,
  display_name  text check (char_length(display_name) <= 60),
  display_role  text check (char_length(display_role) <= 80),
  featured      boolean not null default false,
  check (consent or (display_name is null and display_role is null and not featured)),
  check (not featured or comment is not null)
);
alter table public.survey_responses enable row level security;
create index if not exists survey_responses_created_at_idx on public.survey_responses (created_at desc);
comment on table public.survey_responses is 'Sonor post-use survey. Name/role only with consent; featured = shown on landing. No IP, coordinates, email or phone. Server secret key only.';

create table if not exists public.wishes (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  category    text not null check (category in ('coffee','restaurant','grocery','pharmacy','kindergarten','fitness','beauty','clinic','kids','laundry','bank','repair','other')),
  other_text  text check (char_length(other_text) <= 60),
  note        text check (char_length(note) <= 300),
  khoroo      text not null check (khoroo ~ '^[A-Z]{2,5}-[0-9]{2}$'),
  how         text not null check (how in ('gps','manual'))
);
alter table public.wishes enable row level security;
create index if not exists wishes_created_at_idx on public.wishes (created_at desc);
comment on table public.wishes is 'Sonor wishlist: missing services per khoroo. Khoroo code only, never coordinates. Server secret key only.';
