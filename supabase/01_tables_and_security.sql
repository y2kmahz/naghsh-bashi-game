-- =====================================================================
-- نقاش‌باشی - مرحله ۱: ساخت جدول‌ها و سیاست‌های امنیتی (RLS)
-- این فایل را در Supabase > SQL Editor اجرا کنید.
-- =====================================================================

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- جدول‌ها
-- ---------------------------------------------------------------------
create table if not exists public.words (
  id    serial primary key,
  word  text not null unique
);

create table if not exists public.rooms (
  id            uuid primary key default gen_random_uuid(),
  code          text not null unique,
  name          text not null,
  is_public     boolean not null default true,
  status        text not null default 'waiting' check (status in ('waiting', 'playing')),
  round_number  int not null default 0,
  last_result   jsonb,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table if not exists public.players (
  id          uuid primary key default gen_random_uuid(),
  room_id     uuid not null references public.rooms(id) on delete cascade,
  nickname    text not null check (char_length(nickname) between 2 and 16),
  token_hash  text not null,             -- فقط هش شناسه‌ی موقت ذخیره می‌شود
  score       int not null default 0,
  last_seen   timestamptz not null default now(),
  joined_at   timestamptz not null default now(),
  unique (room_id, token_hash)
);

create table if not exists public.rounds (
  id               uuid primary key default gen_random_uuid(),
  room_id          uuid not null references public.rooms(id) on delete cascade,
  number           int not null,
  painter_id       uuid not null references public.players(id) on delete cascade,
  status           text not null check (status in ('choosing', 'drawing')),
  candidates       text[] not null,      -- ۱۰ کلمه‌ی پیشنهادی (فقط نقاش می‌بیند)
  word             text,                 -- کلمه‌ی انتخاب‌شده (هرگز به حدس‌زننده نمی‌رسد)
  choose_deadline  timestamptz,
  started_at       timestamptz,
  ends_at          timestamptz,
  created_at       timestamptz not null default now()
);

create table if not exists public.guesses (
  id          bigserial primary key,
  round_id    uuid not null references public.rounds(id) on delete cascade,
  player_id   uuid not null references public.players(id) on delete cascade,
  content     text not null,
  is_correct  boolean not null default false,
  created_at  timestamptz not null default now()
);

create index if not exists players_room_idx  on public.players(room_id);
create index if not exists players_seen_idx  on public.players(last_seen);
create index if not exists rounds_room_idx   on public.rounds(room_id);
create index if not exists guesses_round_idx on public.guesses(round_id, id);

-- ---------------------------------------------------------------------
-- امنیت: RLS روشن و هیچ سیاستی برای کاربران ناشناس تعریف نمی‌شود.
-- یعنی مرورگر به‌هیچ‌وجه مستقیم نمی‌تواند از جدول‌ها بخواند یا در آن‌ها بنویسد.
-- تمام دسترسی‌ها فقط از طریق توابع امنِ فایل ۳ (RPC) انجام می‌شود.
-- ---------------------------------------------------------------------
alter table public.words    enable row level security;
alter table public.rooms    enable row level security;
alter table public.players  enable row level security;
alter table public.rounds   enable row level security;
alter table public.guesses  enable row level security;

alter table public.words    force row level security;
alter table public.rooms    force row level security;
alter table public.players  force row level security;
alter table public.rounds   force row level security;
alter table public.guesses  force row level security;

revoke all on public.words, public.rooms, public.players, public.rounds, public.guesses
  from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
