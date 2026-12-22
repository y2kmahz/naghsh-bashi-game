-- =====================================================================
-- نقاش‌باشی - مرحله ۴: تاریخچه‌ی دائمی + پنل مدیریت
-- بعد از فایل‌های ۱ تا ۳ اجرا کنید. اجرای دوباره بی‌خطر است.
-- =====================================================================
create table if not exists private.h_players (
  id uuid primary key default gen_random_uuid(), token_hash text not null unique,
  nickname text not null, first_seen timestamptz not null default now(), last_seen timestamptz not null default now());
create table if not exists private.h_rooms (
  id uuid primary key, code text not null, name text not null, is_public boolean not null,
  creator_id uuid, max_players int, created_at timestamptz not null, closed_at timestamptz);
create table if not exists private.h_room_players (
  live_id uuid primary key, room_id uuid not null, player_id uuid not null, nickname text not null,
  joined_at timestamptz not null, left_at timestamptz, kicked boolean not null default false);
create table if not exists private.h_games (
  id uuid primary key default gen_random_uuid(), room_id uuid not null, started_at timestamptz not null default now(),
  ended_at timestamptz, status text not null default 'playing', rounds_total int, rounds_played int not null default 0, categories text[]);
create table if not exists private.h_game_players (
  game_id uuid not null, player_id uuid not null, nickname text not null, score int not null default 0,
  primary key (game_id, player_id));
create table if not exists private.h_rounds (
  id uuid primary key, game_id uuid, room_id uuid not null, number int not null, painter_id uuid,
  word text, category text, created_at timestamptz not null default now(), started_at timestamptz, ended_at timestamptz);
create table if not exists private.h_solves (
  round_id uuid not null, player_id uuid not null, points int not null, created_at timestamptz not null default now(),
  primary key (round_id, player_id));
create table if not exists private.drawings (
  round_id uuid primary key, path text not null, size_bytes int not null, by_painter boolean not null,
  created_at timestamptz not null default now());
create table if not exists private.admin_fails (
  id boolean primary key default true check (id), fails int not null default 0, window_start timestamptz not null default now());
insert into private.admin_fails default values on conflict do nothing;

create index if not exists h_rp_room on private.h_room_players(room_id);
create index if not exists h_rp_player on private.h_room_players(player_id);
create index if not exists h_g_room on private.h_games(room_id);
create index if not exists h_g_start on private.h_games(started_at);
create index if not exists h_gp_player on private.h_game_players(player_id);
create index if not exists h_r_game on private.h_rounds(game_id);
create index if not exists h_r_room on private.h_rounds(room_id, number);
create index if not exists h_rooms_code on private.h_rooms(code);

alter table public.room_bans enable row level security;

-- یک تریگر برای همه‌ی رویدادها؛ خطای آرشیو هرگز بازی را متوقف نمی‌کند
create or replace function private.archive()
returns trigger language plpgsql security definer set search_path = public, private as $$
declare
  v_pid uuid;
  v_gid uuid;
begin
  begin
    if tg_table_name = 'rooms' then
      if tg_op = 'INSERT' then
        insert into h_rooms (id, code, name, is_public, max_players, created_at)
        values (new.id, new.code, new.name, new.is_public, new.max_players, new.created_at) on conflict do nothing;
      elsif tg_op = 'DELETE' then
        update h_rooms set closed_at = now() where id = old.id;
        update h_games set status = 'aborted', ended_at = now() where room_id = old.id and status = 'playing';
      elsif old.status = 'waiting' and new.status = 'playing' then
        insert into h_games (room_id, rounds_total, rounds_played, categories)
        values (new.id, new.rounds_total, new.round_number, new.categories) returning id into v_gid;
        insert into h_game_players (game_id, player_id, nickname, score)
        select v_gid, h.id, p.nickname, p.score from players p join h_players h on h.token_hash = p.token_hash
         where p.room_id = new.id on conflict do nothing;
      elsif old.status = 'playing' and new.status = 'waiting' then
        update h_games set ended_at = now(), rounds_played = new.round_number,
               status = case when coalesce((new.last_result->>'round')::int, 0) >= rounds_total then 'completed' else 'aborted' end
         where room_id = new.id and status = 'playing';
      end if;

    elsif tg_table_name = 'players' then
      if tg_op = 'INSERT' then
        insert into h_players as h (token_hash, nickname) values (new.token_hash, new.nickname)
        on conflict (token_hash) do update set nickname = excluded.nickname, last_seen = now()
        returning h.id into v_pid;
        insert into h_room_players (live_id, room_id, player_id, nickname, joined_at)
        values (new.id, new.room_id, v_pid, new.nickname, new.joined_at) on conflict do nothing;
        update h_rooms set creator_id = v_pid where id = new.room_id and creator_id is null;
        insert into h_game_players (game_id, player_id, nickname)
        select id, v_pid, new.nickname from h_games where room_id = new.room_id and status = 'playing'
        on conflict (game_id, player_id) do update set nickname = excluded.nickname;
      elsif tg_op = 'DELETE' then
        update h_room_players set left_at = now() where live_id = old.id;
        update h_players set last_seen = greatest(last_seen, old.last_seen) where token_hash = old.token_hash;
      elsif old.score is distinct from new.score then
        update h_game_players gp set score = new.score from h_games g, h_players h
         where g.room_id = new.room_id and g.status = 'playing' and gp.game_id = g.id
           and h.token_hash = new.token_hash and gp.player_id = h.id;
        update h_players set last_seen = now() where token_hash = new.token_hash;
      end if;

    elsif tg_table_name = 'room_bans' then
      update h_room_players set kicked = true where live_id in
        (select id from players where room_id = new.room_id and token_hash = new.token_hash);

    elsif tg_table_name = 'rounds' then
      if tg_op = 'INSERT' then
        select id into v_gid from h_games where room_id = new.room_id and status = 'playing' order by started_at desc limit 1;
        select h.id into v_pid from players p join h_players h on h.token_hash = p.token_hash where p.id = new.painter_id;
        insert into h_rounds (id, game_id, room_id, number, painter_id)
        values (new.id, v_gid, new.room_id, new.number, v_pid) on conflict do nothing;
        update h_games set rounds_played = new.number where id = v_gid;
      elsif tg_op = 'UPDATE' then
        update h_rounds set word = new.word, category = new.category, started_at = new.started_at where id = new.id;
      else
        update h_rounds set ended_at = now() where id = old.id;
      end if;

    elsif tg_table_name = 'guesses' and new.is_correct then
      select h.id into v_pid from players p join h_players h on h.token_hash = p.token_hash where p.id = new.player_id;
      insert into h_solves (round_id, player_id, points) values (new.round_id, v_pid, new.points) on conflict do nothing;
      update h_players set last_seen = now() where id = v_pid;
    end if;
  exception when others then
    raise warning 'archive failed (% %): %', tg_table_name, tg_op, sqlerrm;
  end;
  return null;
end $$;

drop trigger if exists h_arch on public.rooms;
create trigger h_arch after insert or delete or update of status on public.rooms for each row execute function private.archive();
drop trigger if exists h_arch on public.players;
create trigger h_arch after insert or delete or update of score on public.players for each row execute function private.archive();
drop trigger if exists h_arch on public.room_bans;
create trigger h_arch after insert on public.room_bans for each row execute function private.archive();
drop trigger if exists h_arch on public.rounds;
create trigger h_arch after insert or delete or update of word on public.rounds for each row execute function private.archive();
drop trigger if exists h_arch on public.guesses;
create trigger h_arch after insert on public.guesses for each row execute function private.archive();

-- اتاق‌ها و بازیکنانِ حاضر در لحظه‌ی نصب
insert into private.h_rooms (id, code, name, is_public, max_players, created_at)
  select id, code, name, is_public, max_players, created_at from public.rooms on conflict do nothing;
insert into private.h_players (token_hash, nickname, first_seen, last_seen)
  select distinct on (token_hash) token_hash, nickname, joined_at, last_seen from public.players order by token_hash, joined_at
  on conflict do nothing;
insert into private.h_room_players (live_id, room_id, player_id, nickname, joined_at)
  select p.id, p.room_id, h.id, p.nickname, p.joined_at from public.players p join private.h_players h using (token_hash)
  on conflict do nothing;

-- ---------------- توابع مدیریتی (فقط service_role) ----------------
create or replace function public.admin_gate(p_ok boolean)
returns boolean language plpgsql security definer set search_path = public, private as $$
declare f admin_fails;
begin
  select * into f from admin_fails for update;
  if f.window_start < now() - interval '15 minutes' then
    update admin_fails set fails = 0, window_start = now() where id returning * into f;
  end if;
  if f.fails >= 20 then return false; end if;
  if not p_ok then update admin_fails set fails = fails + 1 where id; end if;
  return p_ok;
end $$;

create or replace function public.drawing_slot(p_code text, p_token text, p_number int)
returns jsonb language sql security definer set search_path = public, private as $$
  select jsonb_build_object('round_id', r.id, 'is_painter', r.painter_id = h.id,
           'by_painter', d.by_painter, 'size', d.size_bytes, 'path', d.path,
           'month', to_char(r.created_at, 'YYYY/MM'))
    from h_rounds r
    join h_rooms m on m.id = r.room_id and m.code = p_code
    join h_players h on h.token_hash = private.hash_token(p_token)
    left join drawings d on d.round_id = r.id
   where r.number = p_number and coalesce(r.ended_at, now()) > now() - interval '10 minutes'
     and exists (select 1 from h_room_players x where x.room_id = r.room_id and x.player_id = h.id)
   order by r.created_at desc limit 1;
$$;

create or replace function public.drawing_save(p_round uuid, p_path text, p_size int, p_painter boolean)
returns void language sql security definer set search_path = public, private as $$
  insert into drawings (round_id, path, size_bytes, by_painter) values (p_round, p_path, p_size, p_painter)
  on conflict (round_id) do update set path = excluded.path, size_bytes = excluded.size_bytes, by_painter = excluded.by_painter;
$$;

create or replace function public.drawing_path(p_round uuid)
returns text language sql security definer set search_path = public, private as $$
  select path from drawings where round_id = p_round;
$$;

create or replace function public.drawing_delete(p_round uuid)
returns void language sql security definer set search_path = public, private as $$
  delete from drawings where round_id = p_round;
$$;

create or replace function public.admin_data(
  p_view text, p_id uuid default null, p_q text default '', p_status text default '',
  p_from date default null, p_to date default null, p_page int default 0)
returns jsonb language plpgsql security definer set search_path = public, private as $$
declare
  v jsonb;
  q text := '%' || replace(replace(replace(coalesce(p_q, ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';
  off int := greatest(coalesce(p_page, 0), 0) * 50;
  t_from timestamptz := p_from::timestamp at time zone 'Asia/Tehran';
  t_to timestamptz := (p_to + 1)::timestamp at time zone 'Asia/Tehran';
  unit text := case when p_status in ('week', 'month') then p_status else 'day' end;
begin
  perform private.cleanup(true);

  if p_view = 'dashboard' then
    select jsonb_build_object(
      'stats', jsonb_build_object(
        'players', (select count(*) from h_players),
        'online', (select count(distinct token_hash) from players where private.is_active(last_seen, away_since)),
        'active_24h', (select count(*) from h_players where last_seen > now() - interval '24 hours'
                        or token_hash in (select token_hash from players)),
        'games', (select count(*) from h_games),
        'playing', (select count(*) from h_games where status = 'playing'),
        'public_rooms', (select count(*) from h_rooms where is_public),
        'private_rooms', (select count(*) from h_rooms where not is_public),
        'drawings', (select count(*) from drawings),
        'bytes', (select coalesce(sum(size_bytes), 0) from drawings)),
      'chart', (select coalesce(jsonb_agg(jsonb_build_object('date', d, 'count', n) order by d), '[]') from (
                  select date_trunc(unit, started_at at time zone 'Asia/Tehran')::date d, count(*) n
                    from h_games group by 1 order by 1 desc limit 30) c)) into v;

  elsif p_view = 'players' then
    select coalesce(jsonb_agg(x), '[]') into v from (
      select h.id, h.nickname, h.first_seen, h.last_seen,
             (select count(*) from h_game_players g where g.player_id = h.id) games,
             (select coalesce(sum(score), 0) from h_game_players g where g.player_id = h.id) score
        from h_players h
       where (h.nickname ilike q or exists (select 1 from h_room_players a where a.player_id = h.id and a.nickname ilike q))
         and (t_from is null or h.last_seen >= t_from) and (t_to is null or h.first_seen < t_to)
       order by h.last_seen desc limit 50 offset off) x;

  elsif p_view = 'player' then
    select jsonb_build_object(
      'player', (select to_jsonb(h) - 'token_hash' from h_players h where id = p_id),
      'aliases', (select jsonb_agg(distinct nickname) from h_room_players where player_id = p_id),
      'performance', jsonb_build_object(
        'games', (select count(*) from h_game_players where player_id = p_id),
        'total_score', (select coalesce(sum(score), 0) from h_game_players where player_id = p_id),
        'wins', (select count(*) from h_game_players m join h_games g on g.id = m.game_id and g.status = 'completed'
                  where m.player_id = p_id and m.score > 0
                    and m.score = (select max(score) from h_game_players where game_id = g.id)),
        'correct_guesses', (select count(*) from h_solves where player_id = p_id),
        'painted', (select count(*) from h_rounds where painter_id = p_id)),
      'games', (select coalesce(jsonb_agg(x), '[]') from (
          select g.id, g.started_at, g.status, m.code, me.score
            from h_game_players me join h_games g on g.id = me.game_id join h_rooms m on m.id = g.room_id
           where me.player_id = p_id order by g.started_at desc limit 200) x),
      'coplayers', (select coalesce(jsonb_agg(x), '[]') from (
          select o.player_id id, h.nickname, count(*) games
            from h_game_players me join h_game_players o on o.game_id = me.game_id and o.player_id <> p_id
            join h_players h on h.id = o.player_id
           where me.player_id = p_id group by 1, 2 order by 3 desc limit 100) x)) into v;

  elsif p_view = 'rooms' then
    select coalesce(jsonb_agg(x), '[]') into v from (
      select m.id, m.code, m.name, m.is_public, m.created_at,
             (select nickname from h_room_players a where a.room_id = m.id and a.player_id = m.creator_id order by joined_at limit 1) creator,
             case when m.closed_at is not null then 'closed' else coalesce(l.status, 'closed') end status,
             (select jsonb_agg(distinct nickname) from h_room_players a where a.room_id = m.id) players
        from h_rooms m left join rooms l on l.id = m.id
       where (m.code ilike q or m.name ilike q or exists (select 1 from h_room_players a where a.room_id = m.id and a.nickname ilike q))
         and (coalesce(p_status, '') = '' or p_status = case when m.closed_at is not null then 'closed' else coalesce(l.status, 'closed') end
              or p_status = case when m.is_public then 'public' else 'private' end)
         and (t_from is null or m.created_at >= t_from) and (t_to is null or m.created_at < t_to)
       order by m.created_at desc limit 50 offset off) x;

  elsif p_view = 'room' then
    select jsonb_build_object(
      'room', (select jsonb_build_object('code', code, 'name', name, 'is_public', is_public, 'created_at', created_at, 'closed_at', closed_at) from h_rooms where id = p_id),
      'players', (select coalesce(jsonb_agg(x order by x.joined_at), '[]') from (
          select player_id id, nickname, joined_at, left_at, kicked from h_room_players where room_id = p_id) x),
      'games', (select coalesce(jsonb_agg(x), '[]') from (
          select id, started_at, ended_at, status from h_games where room_id = p_id order by started_at) x)) into v;

  elsif p_view = 'games' then
    select coalesce(jsonb_agg(x), '[]') into v from (
      select g.id, m.code, g.started_at, g.ended_at, g.status, g.rounds_played,
             (select jsonb_agg(nickname order by score desc) from h_game_players a where a.game_id = g.id) players
        from h_games g join h_rooms m on m.id = g.room_id
       where (m.code ilike q or exists (select 1 from h_game_players a where a.game_id = g.id and a.nickname ilike q))
         and (coalesce(p_status, '') = '' or g.status = p_status)
         and (t_from is null or g.started_at >= t_from) and (t_to is null or g.started_at < t_to)
       order by g.started_at desc limit 50 offset off) x;

  elsif p_view = 'game' then
    select jsonb_build_object(
      'game', (select to_jsonb(g) || jsonb_build_object('code', m.code) from h_games g join h_rooms m on m.id = g.room_id where g.id = p_id),
      'players', (select coalesce(jsonb_agg(x), '[]') from (
          select player_id id, nickname, score, rank() over (order by score desc) as rank
            from h_game_players where game_id = p_id order by score desc) x),
      'rounds', (select coalesce(jsonb_agg(x order by x.number), '[]') from (
          select r.id, r.number, r.word, r.category, r.started_at, r.ended_at,
                 (select nickname from h_game_players a where a.game_id = p_id and a.player_id = r.painter_id) painter,
                 (select jsonb_agg(jsonb_build_object('nickname', a.nickname, 'points', s.points) order by s.created_at)
                    from h_solves s join h_game_players a on a.game_id = p_id and a.player_id = s.player_id
                   where s.round_id = r.id) solvers,
                 d.size_bytes
            from h_rounds r left join drawings d on d.round_id = r.id where r.game_id = p_id) x)) into v;

  elsif p_view = 'drawings' then
    select coalesce(jsonb_agg(x), '[]') into v from (
      select d.round_id id, d.size_bytes, d.created_at, m.code, r.word, h.nickname painter
        from drawings d join h_rounds r on r.id = d.round_id join h_rooms m on m.id = r.room_id
        left join h_players h on h.id = r.painter_id
       where (m.code ilike q or coalesce(r.word, '') ilike q
              or exists (select 1 from h_room_players a where a.room_id = r.room_id and a.player_id = r.painter_id and a.nickname ilike q))
         and (t_from is null or d.created_at >= t_from) and (t_to is null or d.created_at < t_to)
       order by case when p_status = 'size' then d.size_bytes end desc, d.created_at desc limit 50 offset off) x;
  end if;
  return v;
end $$;

do $$
declare f text;
begin
  foreach f in array array['admin_gate(boolean)', 'drawing_slot(text,text,int)', 'drawing_save(uuid,text,int,boolean)',
    'drawing_path(uuid)', 'drawing_delete(uuid)', 'admin_data(text,uuid,text,text,date,date,int)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;

insert into storage.buckets (id, name, public, allowed_mime_types)
values ('drawings', 'drawings', false, array['image/svg+xml']) on conflict (id) do nothing;
