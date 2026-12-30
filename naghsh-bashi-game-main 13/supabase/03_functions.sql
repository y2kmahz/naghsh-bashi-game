-- =====================================================================
-- نقاش‌باشی - مرحله ۳: توابع سمت سرور (منطق بازی و امنیت)
-- بعد از فایل‌های ۱ و ۲ اجرا کنید (اجرای دوباره کاملاً بی‌خطر است).
--
-- تمام منطق حساس اینجاست: انتخاب کلمه، بررسی حدس، امتیاز و تعویض نوبت.
-- مرورگر فقط این توابع را صدا می‌زند و هرگز کلمه‌ی درست را دریافت نمی‌کند.
-- هویت بازیکن = یک شناسه‌ی موقت تصادفی (توکن) که فقط هش آن ذخیره می‌شود.
-- =====================================================================

-- نسخه‌های قدیمی (امضای آن‌ها عوض شده است)
drop function if exists private.cleanup();
drop function if exists private.hash_password(text, text);
drop function if exists private.finish_round(uuid, uuid);
drop function if exists public.list_public_rooms();
drop function if exists public.create_room(text, text, text, boolean);
drop function if exists public.create_room(text, text, text, boolean, text);
drop function if exists public.create_room(text, text, text, boolean, text, int);
drop function if exists public.join_room(text, text, text);
drop function if exists public.join_room(text, text, text, text);
drop function if exists public.start_game(text, text);
drop function if exists public.start_game(text, text, int);

-- ---------------------------------------------------------------------
-- توابع کمکی خصوصی (از بیرون قابل‌فراخوانی نیستند)
-- ---------------------------------------------------------------------
create or replace function private.hash_token(p_token text)
returns text language sql immutable as $$
  select encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex');
$$;

-- یکسان‌سازی متن فارسی برای مقایسه‌ی حدس: ی/ک عربی، فاصله، نیم‌فاصله، اعراب
create or replace function private.normalize_fa(t text)
returns text language sql immutable as $$
  select regexp_replace(
    translate(lower(coalesce(t, '')), 'يكۀةإأآ', 'یکههااا'),
    '[\s\u200c\u200d\u200e\u200f\u064B-\u065F\u0640]', '', 'g');
$$;

-- فاصله‌ی ویرایشی (برای پیام «نزدیک شدی»)
create or replace function private.lev(a text, b text)
returns int language plpgsql immutable as $$
declare
  la int := char_length(a);
  lb int := char_length(b);
  prev int[];
  cur int[];
  i int;
  j int;
  cost int;
begin
  if la = 0 then return lb; end if;
  if lb = 0 then return la; end if;
  prev := array(select generate_series(0, lb));
  for i in 1..la loop
    cur := array[i];
    for j in 1..lb loop
      cost := case when substr(a, i, 1) = substr(b, j, 1) then 0 else 1 end;
      cur := cur || least(prev[j + 1] + 1, cur[j] + 1, prev[j] + cost);
    end loop;
    prev := cur;
  end loop;
  return prev[lb + 1];
end;
$$;

-- «آنلاین» یعنی در ۴۰ ثانیه‌ی گذشته به سرور سر زده و تب را نبسته است
create or replace function private.is_active(p_last_seen timestamptz, p_away timestamptz)
returns boolean language sql stable as $$
  select p_away is null and p_last_seen > now() - interval '40 seconds';
$$;

-- میزبان: اولین بازیکنِ آنلاین به ترتیب ورود (اگر کسی آنلاین نبود، اولین ورودی)
create or replace function private.host_of(p_room_id uuid)
returns uuid
language sql
stable
as $$
  select id from players
   where room_id = p_room_id
   order by private.is_active(last_seen, away_since) desc, seq
   limit 1;
$$;

-- پاکسازی: حذف بازیکنان غایب و اتاق‌های خالی.
-- برای کم‌کردن بار، بدون force حداکثر هر ۳ ثانیه یک بار اجرا می‌شود.
create or replace function private.cleanup(p_force boolean default false)
returns void
language plpgsql
as $$
begin
  if p_force then
    update private.cleanup_state set last_run = now();
  else
    update private.cleanup_state set last_run = now() where last_run < now() - interval '3 seconds';
    if not found then return; end if;
  end if;

  delete from private.join_fails where window_start < now() - interval '10 minutes';

  -- تب بسته‌شده: اگر ۱۵ ثانیه برنگشت، بازیکن رفته حساب می‌شود (رفرش صفحه این را لغو می‌کند)
  delete from players where away_since is not null and away_since < now() - interval '15 seconds';

  -- مهلت غیبت: در لابی ۱۰ دقیقه (تا سازنده بتواند در مسنجر کد را بفرستد و برگردد)،
  -- در بازی ۲ دقیقه (تا جای بازیکن رفته آزاد شود)
  update rooms r
     set empty_since = s.t
    from (select p.room_id,
                 max(p.last_seen) + (case when rr.status = 'waiting' then interval '10 minutes' else interval '120 seconds' end) as t
            from players p join rooms rr on rr.id = p.room_id
           group by p.room_id, rr.status
          having max(p.last_seen) < now() - (case when rr.status = 'waiting' then interval '10 minutes' else interval '120 seconds' end)) s
   where r.id = s.room_id and r.empty_since is null;

  delete from players p
   using rooms r
   where r.id = p.room_id
     and p.last_seen < now() - (case when r.status = 'waiting' then interval '10 minutes' else interval '120 seconds' end);

  -- اتاقی که کمتر از دو بازیکن دارد، بازی در جریان ندارد و به لابی برمی‌گردد
  delete from rounds r
   where (select count(*) from players p where p.room_id = r.room_id) < 2;

  update rooms r
     set status = 'waiting', game_over = (r.round_number > 0), updated_at = now()
   where r.status = 'playing'
     and (select count(*) from players p where p.room_id = r.id) < 2;

  -- شمارش معکوس ۲۰ ثانیه‌ای: شروع وقتی اتاق خالی می‌شود، توقف وقتی بازیکنی برگردد
  update rooms r set empty_since = now()
   where r.empty_since is null
     and not exists (select 1 from players p where p.room_id = r.id);

  update rooms r set empty_since = null
   where r.empty_since is not null
     and exists (select 1 from players p where p.room_id = r.id);

  delete from rooms r
   where r.empty_since is not null
     and r.empty_since < now() - interval '20 seconds'
     and not exists (select 1 from players p where p.room_id = r.id);
end;
$$;

-- نفر بعدی در چرخه‌ی نوبت (فقط بازیکنان آنلاین): کوچک‌ترین seq بزرگ‌تر از نقاش قبلی، وگرنه اولین نفر
create or replace function private.next_painter(p_room_id uuid)
returns uuid
language plpgsql
as $$
declare
  v_turn bigint;
  v      uuid;
begin
  select turn_seq into v_turn from rooms where id = p_room_id;

  select id into v from players
   where room_id = p_room_id and seq > coalesce(v_turn, 0) and private.is_active(last_seen, away_since)
   order by seq limit 1;
  if v is null then
    select id into v from players
     where room_id = p_room_id and private.is_active(last_seen, away_since)
     order by seq limit 1;
  end if;
  if v is null then
    select id into v from players where room_id = p_room_id and seq > coalesce(v_turn, 0) order by seq limit 1;
  end if;
  if v is null then
    select id into v from players where room_id = p_room_id order by seq limit 1;
  end if;
  return v;
end;
$$;

create or replace function private.start_round(p_room_id uuid, p_painter_id uuid)
returns void
language plpgsql
as $$
declare
  v_num   int;
  v_words text[];
  v_used  text[];
  v_cats  text[];
begin
  delete from rounds where room_id = p_room_id;

  select used_words, categories into v_used, v_cats from rooms where id = p_room_id;

  -- ۱۰ کلمه‌ی تصادفی از دسته‌های انتخابی میزبان که در این بازی هنوز استفاده نشده‌اند
  select array_agg(w.word) into v_words
    from (select word from words
           where (cardinality(coalesce(v_cats, '{}')) = 0 or category = any (v_cats))
             and not (word = any (coalesce(v_used, '{}')))
           order by random() limit 10) w;

  if coalesce(array_length(v_words, 1), 0) < 10 then
    update rooms set used_words = '{}' where id = p_room_id;
    select array_agg(w.word) into v_words
      from (select word from words
             where (cardinality(coalesce(v_cats, '{}')) = 0 or category = any (v_cats))
             order by random() limit 10) w;
  end if;

  if v_words is null then
    select array_agg(w.word) into v_words from (select word from words order by random() limit 10) w;
  end if;

  update rooms
     set round_number = round_number + 1,
         status = 'playing',
         turn_seq = (select seq from players where id = p_painter_id),
         updated_at = now()
   where id = p_room_id
  returning round_number into v_num;

  insert into rounds (room_id, number, painter_id, status, candidates, choose_deadline)
  values (p_room_id, v_num, p_painter_id, 'choosing', v_words, now() + interval '25 seconds');
end;
$$;

-- شروع مرحله‌ی کشیدن با کلمه‌ی انتخاب‌شده
create or replace function private.begin_drawing(p_round_id uuid, p_word text)
returns void
language plpgsql
as $$
begin
  update rounds
     set status = 'drawing',
         word = p_word,
         category = (select category from words where word = p_word),
         started_at = now(),
         ends_at = now() + interval '90 seconds'
   where id = p_round_id;

  update rooms
     set used_words = array_append(used_words, p_word)
   where id = (select room_id from rounds where id = p_round_id);
end;
$$;

-- شروع دور بعد با نقاشِ نوبت بعدی؛ اگر کمتر از دو نفر باشند به لابی برمی‌گردد
create or replace function private.start_next(p_room_id uuid)
returns void
language plpgsql
as $$
begin
  if (select count(*) from players where room_id = p_room_id) < 2 then
    delete from rounds where room_id = p_room_id;
    update rooms
       set status = 'waiting', game_over = (round_number > 0), updated_at = now()
     where id = p_room_id;
    return;
  end if;
  perform private.start_round(p_room_id, private.next_painter(p_room_id));
end;
$$;

create or replace function private.solved_count(p_round_id uuid)
returns int
language sql
stable
as $$
  select count(distinct player_id)::int from guesses where round_id = p_round_id and is_correct;
$$;

-- حدس‌زننده‌های آنلاین این دور: کل و کسانی که هنوز درست حدس نزده‌اند
create or replace function private.guesser_counts(p_round_id uuid, out total int, out pending int)
language sql
stable
as $$
  select count(*)::int,
         (count(*) filter (where not exists (
            select 1 from guesses g where g.round_id = r.id and g.player_id = p.id and g.is_correct)))::int
    from rounds r
    join players p on p.room_id = r.room_id
   where r.id = p_round_id
     and p.id <> r.painter_id
     and private.is_active(p.last_seen, p.away_since);
$$;

-- راهنمایی: به‌مرور حرف‌هایی از کلمه آشکار می‌شود (هر ۲۵ ثانیه یک حرف، حداکثر یک‌سوم حرف‌ها)
create or replace function private.make_hint(p_word text, p_round_id uuid, p_started timestamptz)
returns jsonb
language plpgsql
stable
as $$
declare
  chars    text[] := regexp_split_to_array(coalesce(p_word, ''), '');
  zwnj     text := chr(8204);
  n        int := 0;
  k        int;
  idxs     int[];
  revealed int[];
  i        int;
  out      jsonb := '[]'::jsonb;
begin
  if p_word is null then return null; end if;

  select array_agg(g order by md5(p_round_id::text || g::text)), count(*)::int
    into idxs, n
    from generate_subscripts(chars, 1) g
   where chars[g] <> ' ' and chars[g] <> zwnj;

  k := least(floor(n / 3.0)::int, floor(extract(epoch from (now() - coalesce(p_started, now()))) / 25)::int);
  if k < 0 then k := 0; end if;
  revealed := case when k > 0 then idxs[1:k] else '{}'::int[] end;

  for i in 1..coalesce(array_length(chars, 1), 0) loop
    out := out || to_jsonb(
      case when chars[i] = ' ' or chars[i] = zwnj then ' '
           when i = any (revealed) then chars[i]
           else '_' end);
  end loop;
  return out;
end;
$$;

-- پایان دور: ذخیره‌ی نتیجه؛ بعد یا دور بعد (نوبت به نفر بعدی می‌رسد) یا پایان بازی
create or replace function private.finish_round(p_round_id uuid)
returns void
language plpgsql
as $$
declare
  r         rounds;
  v_room    rooms;
  v_solvers jsonb;
begin
  select * into r from rounds where id = p_round_id for update;
  if not found then return; end if;
  if r.word is null then r.word := r.candidates[1]; end if;

  select coalesce(jsonb_agg(jsonb_build_object('nickname', p.nickname, 'points', g.points) order by g.id), '[]'::jsonb)
    into v_solvers
    from guesses g join players p on p.id = g.player_id
   where g.round_id = r.id and g.is_correct;

  update rooms
     set last_result = jsonb_build_object(
           'word', r.word,
           'round', r.number,
           'painter_id', r.painter_id,
           'painter_nickname', (select nickname from players where id = r.painter_id),
           'solvers', v_solvers,
           'at', now()),
         updated_at = now()
   where id = r.room_id
  returning * into v_room;

  if v_room.rounds_total > 0 and v_room.round_number >= v_room.rounds_total then
    delete from rounds where room_id = r.room_id;
    update rooms set status = 'waiting', game_over = true, updated_at = now() where id = r.room_id;
  else
    perform private.start_next(r.room_id);
  end if;
end;
$$;

-- پیشروی خودکار: انتخاب خودکار کلمه، پایان دور با اتمام وقت یا با حدس همه، رد کردن نقاشِ غایب،
-- و ادامه‌ی بازی بعد از خروج نقاش
create or replace function private.tick(p_room_id uuid)
returns void
language plpgsql
as $$
declare
  v_room rooms;
  r      rounds;
  v_tot  int;
  v_pend int;
  v_pa   boolean;
begin
  select * into v_room from rooms where id = p_room_id;
  if not found then return; end if;

  select * into r from rounds where room_id = p_room_id for update;
  if not found then
    if v_room.status = 'playing' and (select count(*) from players where room_id = p_room_id) >= 2 then
      perform private.start_next(p_room_id);
    end if;
    return;
  end if;

  select private.is_active(last_seen, away_since) into v_pa from players where id = r.painter_id;
  if not coalesce(v_pa, false) then
    -- نقاش تب را بسته یا قطع شده؛ نوبتش رد می‌شود
    perform private.finish_round(r.id);
    return;
  end if;

  if r.status = 'choosing' then
    if now() > r.choose_deadline then
      perform private.begin_drawing(r.id, r.candidates[1]);
    end if;
  else
    select total, pending into v_tot, v_pend from private.guesser_counts(r.id);
    if now() > r.ends_at or (v_tot > 0 and v_pend = 0) then
      perform private.finish_round(r.id);
    end if;
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- توابع عمومی (RPC)
-- ---------------------------------------------------------------------

-- فهرست اتاق‌های عمومی و خصوصی (کد اتاق خصوصی هرگز در خروجی نیست)
create or replace function public.list_rooms()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v jsonb;
begin
  perform private.cleanup();

  select coalesce(jsonb_agg(x order by x.created_at desc), '[]'::jsonb) into v
  from (
    select r.id,
           case when r.is_public then r.code else null end as code,
           r.name, r.status, r.is_public, r.max_players, r.created_at,
           (select count(*) from players p where p.room_id = r.id)::int as player_count
      from rooms r
     where exists (select 1 from players p
                    where p.room_id = r.id and p.last_seen > now() - interval '120 seconds' and p.away_since is null)
     order by r.created_at desc
     limit 30
  ) x;

  return v;
end;
$$;

-- ساخت اتاق
create or replace function public.create_room(
  p_token text,
  p_nickname text,
  p_room_name text,
  p_is_public boolean,
  p_max_players int default 8
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nick   text := btrim(coalesce(p_nickname, ''));
  v_name   text := btrim(coalesce(p_room_name, ''));
  v_public boolean := coalesce(p_is_public, true);
  v_max    int := coalesce(p_max_players, 8);
  v_hash   text := private.hash_token(p_token);
  v_code   text;
  v_room   uuid;
  v_tries  int := 0;
begin
  if char_length(coalesce(p_token, '')) < 24 then raise exception 'bad_token'; end if;
  if char_length(v_nick) < 2 or char_length(v_nick) > 16 then raise exception 'bad_nickname'; end if;
  if v_max < 2 or v_max > 12 then raise exception 'bad_capacity'; end if;
  if v_name = '' then v_name := 'اتاق ' || v_nick; end if;
  v_name := left(v_name, 30);

  perform private.cleanup();

  -- ضدسوءاستفاده: حداکثر ۵ اتاق در دقیقه برای هر مرورگر، و سقف کل اتاق‌ها
  if (select count(*) from rooms where creator_hash = v_hash and created_at > now() - interval '1 minute') >= 5 then
    raise exception 'too_fast';
  end if;
  if (select count(*) from rooms) >= 2000 then raise exception 'server_busy'; end if;

  loop
    v_code := (100000 + floor(random() * 900000))::int::text;
    exit when not exists (select 1 from rooms where code = v_code);
    v_tries := v_tries + 1;
    if v_tries > 20 then raise exception 'try_again'; end if;
  end loop;

  insert into rooms (code, name, is_public, max_players, creator_hash)
  values (v_code, v_name, v_public, v_max, v_hash)
  returning id into v_room;

  insert into players (room_id, nickname, token_hash) values (v_room, v_nick, v_hash);

  return jsonb_build_object('code', v_code);
end;
$$;

-- ورود به اتاق (اگر قبلاً عضو بوده، دوباره وارد می‌شود). بازی خودکار شروع نمی‌شود.
-- p_room_id فقط وقتی داده می‌شود که کاربر از فهرست روی یک اتاق خصوصی زده است.
create or replace function public.join_room(
  p_code text,
  p_token text,
  p_nickname text,
  p_room_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nick   text := btrim(coalesce(p_nickname, ''));
  v_code   text := btrim(coalesce(p_code, ''));
  v_room   rooms;
  v_hash   text := private.hash_token(p_token);
  v_count  int;
begin
  if char_length(coalesce(p_token, '')) < 24 then raise exception 'bad_token'; end if;
  if char_length(v_nick) < 2 or char_length(v_nick) > 16 then raise exception 'bad_nickname'; end if;

  perform private.cleanup();

  -- ضد حدس زدن کد: بیش از ۸ کد اشتباه در یک دقیقه، یک دقیقه قفل
  if exists (select 1 from private.join_fails
              where token_hash = v_hash and fails > 8 and window_start > now() - interval '60 seconds') then
    return jsonb_build_object('ok', false, 'error', 'too_many_attempts');
  end if;

  if p_room_id is not null then
    select * into v_room from rooms where id = p_room_id for update;
  else
    select * into v_room from rooms where code = v_code for update;
  end if;

  if not found then
    insert into private.join_fails as jf (token_hash, fails, window_start)
    values (v_hash, 1, now())
    on conflict (token_hash) do update
      set fails = case when jf.window_start < now() - interval '60 seconds' then 1 else jf.fails + 1 end,
          window_start = case when jf.window_start < now() - interval '60 seconds' then now() else jf.window_start end;
    return jsonb_build_object('ok', false, 'error', 'room_not_found');
  end if;

  if exists (select 1 from room_bans where room_id = v_room.id and token_hash = v_hash) then
    raise exception 'kicked';
  end if;

  -- بازیکنی که قبلاً عضو بوده، دوباره وارد می‌شود
  if exists (select 1 from players where room_id = v_room.id and token_hash = v_hash) then
    update players set last_seen = now(), away_since = null where room_id = v_room.id and token_hash = v_hash;
    update rooms set empty_since = null where id = v_room.id;
    return jsonb_build_object('ok', true, 'code', v_room.code);
  end if;

  -- ورود از فهرست: کدی که کاربر زده باید دقیقاً کدِ همین اتاق باشد
  if p_room_id is not null and v_room.code <> v_code then
    if v_room.code_locked_until is not null and v_room.code_locked_until > now() then
      return jsonb_build_object('ok', false, 'error', 'too_many_attempts');
    end if;
    if v_room.code_fails + 1 >= 5 then
      update rooms set code_fails = 0, code_locked_until = now() + interval '60 seconds' where id = v_room.id;
      return jsonb_build_object('ok', false, 'error', 'too_many_attempts');
    end if;
    update rooms set code_fails = code_fails + 1 where id = v_room.id;
    return jsonb_build_object('ok', false, 'error', 'wrong_code');
  end if;
  if p_room_id is not null then
    update rooms set code_fails = 0, code_locked_until = null where id = v_room.id;
  end if;

  select count(*) into v_count from players where room_id = v_room.id;
  if v_count >= v_room.max_players then raise exception 'room_full'; end if;

  if exists (select 1 from players where room_id = v_room.id and lower(nickname) = lower(v_nick)) then
    raise exception 'nickname_taken';
  end if;

  insert into players (room_id, nickname, token_hash) values (v_room.id, v_nick, v_hash);

  update rooms set empty_since = null, updated_at = now() where id = v_room.id;
  return jsonb_build_object('ok', true, 'code', v_room.code);
end;
$$;

-- شروع بازی (فقط میزبان، حداقل دو نفر). p_cycles = هر نفر چند بار نقاش شود (۱ تا ۳).
-- p_categories = دسته‌های کلمه (خالی یا null = همه‌ی دسته‌ها).
create or replace function public.start_game(
  p_code text,
  p_token text,
  p_cycles int default 2,
  p_categories text[] default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room   rooms;
  v_me     players;
  v_cycles int := case when coalesce(p_cycles, 2) between 1 and 3 then p_cycles else 2 end;
  v_count  int;
  v_cats   text[];
begin
  select * into v_room from rooms where code = btrim(coalesce(p_code, '')) for update;
  if not found then raise exception 'room_not_found'; end if;

  select * into v_me from players where room_id = v_room.id and token_hash = private.hash_token(p_token);
  if not found then raise exception 'not_member'; end if;

  update players set last_seen = now(), away_since = null where id = v_me.id;

  if v_me.id <> private.host_of(v_room.id) then raise exception 'not_host'; end if;
  if v_room.status <> 'waiting' then raise exception 'bad_state'; end if;

  select count(*) into v_count from players where room_id = v_room.id;
  if v_count < 2 then raise exception 'need_players'; end if;

  -- فقط دسته‌هایی که واقعاً وجود دارند پذیرفته می‌شوند
  select coalesce(array_agg(distinct c), '{}') into v_cats
    from unnest(coalesce(p_categories, '{}')) c
   where exists (select 1 from words w where w.category = c);

  update players set score = 0 where room_id = v_room.id;
  update rooms
     set round_number = 0, turn_seq = 0, last_result = null, used_words = '{}',
         rounds_total = v_count * v_cycles, game_over = false, categories = v_cats
   where id = v_room.id;
  perform private.start_next(v_room.id);

  return jsonb_build_object('ok', true);
end;
$$;

-- فهرست دسته‌های کلمه و تعداد کلمه‌ی هر دسته (برای انتخاب دسته توسط میزبان)
create or replace function public.list_categories()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_object('name', category, 'count', n) order by n desc, category), '[]'::jsonb)
    from (select category, count(*)::int as n from words where category is not null group by category) t;
$$;

-- پایان بازی و رفتن به صفحه‌ی نتیجه (فقط میزبان)
create or replace function public.end_game(p_code text, p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room rooms;
  v_me   players;
begin
  select * into v_room from rooms where code = btrim(coalesce(p_code, '')) for update;
  if not found then raise exception 'room_not_found'; end if;

  select * into v_me from players where room_id = v_room.id and token_hash = private.hash_token(p_token);
  if not found then raise exception 'not_member'; end if;

  update players set last_seen = now(), away_since = null where id = v_me.id;
  if v_me.id <> private.host_of(v_room.id) then raise exception 'not_host'; end if;

  delete from rounds where room_id = v_room.id;
  update rooms
     set status = 'waiting', game_over = (round_number > 0), last_result = null, updated_at = now()
   where id = v_room.id;
  return jsonb_build_object('ok', true);
end;
$$;

-- اخراج بازیکن (فقط میزبان). بازیکن اخراجی با همان مرورگر نمی‌تواند به این اتاق برگردد.
create or replace function public.kick_player(p_code text, p_token text, p_player_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room   rooms;
  v_me     players;
  v_target players;
begin
  select * into v_room from rooms where code = btrim(coalesce(p_code, '')) for update;
  if not found then raise exception 'room_not_found'; end if;

  select * into v_me from players where room_id = v_room.id and token_hash = private.hash_token(p_token);
  if not found then raise exception 'not_member'; end if;

  update players set last_seen = now(), away_since = null where id = v_me.id;
  if v_me.id <> private.host_of(v_room.id) then raise exception 'not_host'; end if;

  select * into v_target from players where id = p_player_id and room_id = v_room.id;
  if not found then raise exception 'not_member'; end if;
  if v_target.id = v_me.id then raise exception 'bad_state'; end if;

  insert into room_bans (room_id, token_hash) values (v_room.id, v_target.token_hash) on conflict do nothing;
  delete from players where id = v_target.id;
  perform private.cleanup(true);

  return jsonb_build_object('ok', true);
end;
$$;

-- «تب بسته شد»: اگر بازیکن تا ۱۵ ثانیه برنگردد از اتاق حذف می‌شود (رفرش صفحه این را لغو می‌کند)
create or replace function public.mark_away(p_code text, p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  update players
     set away_since = now()
   where token_hash = private.hash_token(p_token)
     and room_id = (select id from rooms where code = btrim(coalesce(p_code, '')));
  return jsonb_build_object('ok', true);
end;
$$;

-- دریافت وضعیت اتاق (هر چند ثانیه توسط مرورگر فراخوانی می‌شود)
create or replace function public.get_room_state(p_code text, p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room     rooms;
  v_me       players;
  v_round    rounds;
  v_players  jsonb;
  v_guesses  jsonb;
  v_round_j  jsonb := null;
  v_hash     text := private.hash_token(p_token);
  v_host     uuid;
  v_me_ok    boolean := false;
  v_my_pts   int := 0;
  v_tot      int := 0;
  v_pend     int := 0;
begin
  perform private.cleanup();

  select * into v_room from rooms where code = btrim(coalesce(p_code, ''));
  if not found then raise exception 'room_not_found'; end if;

  if exists (select 1 from room_bans where room_id = v_room.id and token_hash = v_hash) then
    raise exception 'kicked';
  end if;

  select * into v_me from players where room_id = v_room.id and token_hash = v_hash;
  if not found then raise exception 'not_member'; end if;

  update players set last_seen = now(), away_since = null where id = v_me.id;

  perform private.tick(v_room.id);

  select * into v_room from rooms where id = v_room.id;
  select * into v_round from rounds where room_id = v_room.id;
  select * into v_me from players where id = v_me.id;
  v_host := private.host_of(v_room.id);

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', p.id,
           'nickname', p.nickname,
           'score', p.score,
           'is_me', p.id = v_me.id,
           'is_host', p.id = v_host,
           'is_active', private.is_active(p.last_seen, p.away_since),
           'is_painter', (v_round.id is not null and p.id = v_round.painter_id),
           'has_guessed', (v_round.id is not null and exists (
               select 1 from guesses g where g.round_id = v_round.id and g.player_id = p.id and g.is_correct))
         ) order by p.seq), '[]'::jsonb)
    into v_players
    from players p where p.room_id = v_room.id;

  if v_round.id is not null then
    select exists (select 1 from guesses g where g.round_id = v_round.id and g.player_id = v_me.id and g.is_correct),
           coalesce((select g.points from guesses g where g.round_id = v_round.id and g.player_id = v_me.id and g.is_correct limit 1), 0)
      into v_me_ok, v_my_pts;

    select total, pending into v_tot, v_pend from private.guesser_counts(v_round.id);

    v_round_j := jsonb_build_object(
      'number', v_round.number,
      'total_rounds', v_room.rounds_total,
      'status', v_round.status,
      'painter_id', v_round.painter_id,
      'next_painter_id', private.next_painter(v_room.id),
      'choose_deadline', v_round.choose_deadline,
      'ends_at', v_round.ends_at,
      'total_seconds', case when v_round.status = 'choosing' then 25 else 90 end,
      'solved_count', greatest(coalesce(v_tot, 0) - coalesce(v_pend, 0), 0),
      'needed', coalesce(v_tot, 0),
      'me_guessed', v_me_ok,
      'my_points', v_my_pts,
      'category', v_round.category,
      'word_length', case when v_round.word is null then null
                          else char_length(regexp_replace(v_round.word, '[\s\u200c]', '', 'g')) end
    );

    -- فقط نقاش (و کسی که درست حدس زده) کلمه را می‌بیند؛ بقیه فقط راهنما می‌گیرند
    if v_me.id = v_round.painter_id then
      if v_round.status = 'choosing' then
        v_round_j := v_round_j || jsonb_build_object('candidates', to_jsonb(v_round.candidates));
      else
        v_round_j := v_round_j || jsonb_build_object('word', v_round.word);
      end if;
    elsif v_me_ok and v_round.status = 'drawing' then
      v_round_j := v_round_j || jsonb_build_object('word', v_round.word);
    elsif v_round.status = 'drawing' then
      v_round_j := v_round_j || jsonb_build_object('hint', private.make_hint(v_round.word, v_round.id, v_round.started_at));
    end if;

    select coalesce(jsonb_agg(jsonb_build_object(
             'id', g.id,
             'nickname', p.nickname,
             'content', case when g.is_correct then null else g.content end,
             'is_correct', g.is_correct,
             'is_close', (g.is_close and g.player_id = v_me.id),
             'points', g.points
           ) order by g.id), '[]'::jsonb)
      into v_guesses
      from (select * from guesses where round_id = v_round.id order by id desc limit 40) g
      join players p on p.id = g.player_id;
  else
    v_guesses := '[]'::jsonb;
  end if;

  return jsonb_build_object(
    'server_now', now(),
    'room', jsonb_build_object(
      'code', v_room.code, 'name', v_room.name,
      'is_public', v_room.is_public, 'status', v_room.status,
      'max_players', v_room.max_players, 'host_id', v_host,
      'game_over', v_room.game_over, 'rounds_total', v_room.rounds_total,
      'categories', to_jsonb(v_room.categories),
      'channel_key', v_room.channel_key),
    'me', jsonb_build_object('id', v_me.id, 'nickname', v_me.nickname, 'score', v_me.score,
                             'is_host', v_me.id = v_host),
    'players', v_players,
    'round', v_round_j,
    'guesses', v_guesses,
    'last_result', v_room.last_result
  );
end;
$$;

-- انتخاب کلمه توسط نقاش
create or replace function public.choose_word(p_code text, p_token text, p_word text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room  rooms;
  v_me    players;
  v_round rounds;
begin
  select * into v_room from rooms where code = btrim(coalesce(p_code, ''));
  if not found then raise exception 'room_not_found'; end if;

  select * into v_me from players where room_id = v_room.id and token_hash = private.hash_token(p_token);
  if not found then raise exception 'not_member'; end if;

  update players set last_seen = now(), away_since = null where id = v_me.id;
  perform private.tick(v_room.id);

  select * into v_round from rounds where room_id = v_room.id for update;
  if not found then raise exception 'no_round'; end if;
  if v_round.painter_id <> v_me.id then raise exception 'not_painter'; end if;
  if v_round.status <> 'choosing' then raise exception 'bad_state'; end if;
  if p_word is null or not (p_word = any (v_round.candidates)) then raise exception 'bad_word'; end if;

  perform private.begin_drawing(v_round.id, p_word);
  return jsonb_build_object('ok', true);
end;
$$;

-- ارسال حدس (بررسی فقط سمت سرور). هر نفر فقط یک بار می‌تواند درست حدس بزند.
create or replace function public.submit_guess(p_code text, p_token text, p_text text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room    rooms;
  v_me      players;
  v_round   rounds;
  v_content text := left(btrim(coalesce(p_text, '')), 60);
  v_ok      boolean;
  v_close   boolean := false;
  v_points  int := 0;
  v_tot     int;
  v_pend    int;
  v_g       text;
  v_w       text;
begin
  if v_content = '' then raise exception 'empty_guess'; end if;

  select * into v_room from rooms where code = btrim(coalesce(p_code, ''));
  if not found then raise exception 'room_not_found'; end if;

  select * into v_me from players where room_id = v_room.id and token_hash = private.hash_token(p_token);
  if not found then raise exception 'not_member'; end if;

  update players set last_seen = now(), away_since = null where id = v_me.id;
  perform private.tick(v_room.id);

  select * into v_round from rounds where room_id = v_room.id for update;
  if not found or v_round.status <> 'drawing' then raise exception 'not_drawing'; end if;
  if v_round.painter_id = v_me.id then raise exception 'painter_cannot_guess'; end if;

  if exists (select 1 from guesses where round_id = v_round.id and player_id = v_me.id and is_correct) then
    raise exception 'already_guessed';
  end if;

  if (select count(*) from guesses
       where player_id = v_me.id and created_at > now() - interval '5 seconds') >= 6 then
    raise exception 'too_fast';
  end if;

  v_g := private.normalize_fa(v_content);
  v_w := private.normalize_fa(v_round.word);
  v_ok := v_g = v_w;

  if v_ok then
    -- ۱۰ امتیاز پایه + حداکثر ۱۰ امتیاز پاداش سرعت؛ ۵ امتیاز هم برای نقاش
    v_points := 10 + greatest(0, floor(extract(epoch from (v_round.ends_at - now())) / 9))::int;
    update players set score = score + v_points where id = v_me.id;
    update players set score = score + 5 where id = v_round.painter_id;
  elsif char_length(v_w) >= 4 and char_length(v_g) >= 2 then
    v_close := private.lev(v_g, v_w) <= case when char_length(v_w) >= 7 then 2 else 1 end;
  end if;

  insert into guesses (round_id, player_id, content, is_correct, is_close, points)
  values (v_round.id, v_me.id, v_content, v_ok, v_close, v_points);

  if v_ok then
    select total, pending into v_tot, v_pend from private.guesser_counts(v_round.id);
    if v_tot > 0 and v_pend = 0 then
      perform private.finish_round(v_round.id);
    end if;
  end if;

  return jsonb_build_object('correct', v_ok, 'close', v_close, 'points', v_points);
end;
$$;

-- خروج از اتاق
create or replace function public.leave_room(p_code text, p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room rooms;
begin
  select * into v_room from rooms where code = btrim(coalesce(p_code, ''));
  if not found then return jsonb_build_object('ok', true); end if;

  delete from players where room_id = v_room.id and token_hash = private.hash_token(p_token);

  -- اگر اتاق خالی شد، شمارش ۲۰ ثانیه‌ای حذف شروع می‌شود (cleanup انجامش می‌دهد)
  perform private.cleanup(true);

  return jsonb_build_object('ok', true);
end;
$$;

-- ---------------------------------------------------------------------
-- دسترسی‌ها: فقط همین توابع عمومی برای مرورگر قابل‌اجرا هستند
-- ---------------------------------------------------------------------
revoke all on function public.list_rooms()                                       from public, anon, authenticated;
revoke all on function public.create_room(text, text, text, boolean, int)        from public, anon, authenticated;
revoke all on function public.join_room(text, text, text, uuid)                  from public, anon, authenticated;
revoke all on function public.start_game(text, text, int, text[])                from public, anon, authenticated;
revoke all on function public.list_categories()                                  from public, anon, authenticated;
revoke all on function public.end_game(text, text)                               from public, anon, authenticated;
revoke all on function public.kick_player(text, text, uuid)                      from public, anon, authenticated;
revoke all on function public.mark_away(text, text)                              from public, anon, authenticated;
revoke all on function public.get_room_state(text, text)                         from public, anon, authenticated;
revoke all on function public.choose_word(text, text, text)                      from public, anon, authenticated;
revoke all on function public.submit_guess(text, text, text)                     from public, anon, authenticated;
revoke all on function public.leave_room(text, text)                             from public, anon, authenticated;

grant execute on function public.list_rooms()                                    to anon, authenticated;
grant execute on function public.create_room(text, text, text, boolean, int)     to anon, authenticated;
grant execute on function public.join_room(text, text, text, uuid)               to anon, authenticated;
grant execute on function public.start_game(text, text, int, text[])             to anon, authenticated;
grant execute on function public.list_categories()                               to anon, authenticated;
grant execute on function public.end_game(text, text)                            to anon, authenticated;
grant execute on function public.kick_player(text, text, uuid)                   to anon, authenticated;
grant execute on function public.mark_away(text, text)                           to anon, authenticated;
grant execute on function public.get_room_state(text, text)                      to anon, authenticated;
grant execute on function public.choose_word(text, text, text)                   to anon, authenticated;
grant execute on function public.submit_guess(text, text, text)                  to anon, authenticated;
grant execute on function public.leave_room(text, text)                          to anon, authenticated;

-- ---------------------------------------------------------------------
-- اختیاری (پیشنهادی): پاکسازی دوره‌ای حتی وقتی هیچ‌کس سایت را باز نکرده است.
-- ابتدا در Supabase > Database > Extensions افزونه‌ی pg_cron را فعال کنید، بعد
-- خط زیر را (بدون علامت --) اجرا کنید. بدون آن هم منطق درست کار می‌کند، چون
-- هر ورود و هر فهرست‌گیری ابتدا پاکسازی می‌کند و اتاق منقضی هرگز دیده/وارد نمی‌شود.
-- ---------------------------------------------------------------------
-- select cron.schedule('naqqash-cleanup', '* * * * *', $cron$ select private.cleanup(true); $cron$);
