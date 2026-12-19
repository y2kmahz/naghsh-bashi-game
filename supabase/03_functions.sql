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
drop function if exists private.finish_round(uuid, uuid);
drop function if exists public.list_public_rooms();
drop function if exists public.create_room(text, text, text, boolean);
drop function if exists public.create_room(text, text, text, boolean, text);
drop function if exists public.join_room(text, text, text);

-- ---------------------------------------------------------------------
-- توابع کمکی خصوصی (از بیرون قابل‌فراخوانی نیستند)
-- ---------------------------------------------------------------------
create or replace function private.hash_token(p_token text)
returns text language sql immutable as $$
  select encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex');
$$;

create or replace function private.hash_password(p_salt text, p_pw text)
returns text language sql immutable as $$
  select encode(sha256(convert_to(coalesce(p_salt, '') || ':' || coalesce(p_pw, ''), 'UTF8')), 'hex');
$$;

-- یکسان‌سازی متن فارسی برای مقایسه‌ی حدس: ی/ک عربی، فاصله، نیم‌فاصله، اعراب
create or replace function private.normalize_fa(t text)
returns text language sql immutable as $$
  select regexp_replace(
    translate(lower(coalesce(t, '')), 'يكۀةإأآ', 'یکههااا'),
    '[\s\u200c\u200d\u200e\u200f\u064B-\u065F\u0640]', '', 'g');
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

  -- اتاقی که همه‌ی بازیکنانش بیش از ۱۲۰ ثانیه ساکت بوده‌اند، از لحظه‌ی واقعیِ خالی شدن «خالی» حساب می‌شود
  update rooms r
     set empty_since = s.t
    from (select room_id, max(last_seen) + interval '120 seconds' as t
            from players
           group by room_id
          having max(last_seen) < now() - interval '120 seconds') s
   where r.id = s.room_id and r.empty_since is null;

  -- بازیکنانی که بیش از ۱۲۰ ثانیه آنلاین نبوده‌اند حذف می‌شوند
  delete from players where last_seen < now() - interval '120 seconds';

  -- اتاقی که کمتر از دو بازیکن دارد، بازی در جریان ندارد و به لابی برمی‌گردد
  delete from rounds r
   where (select count(*) from players p where p.room_id = r.room_id) < 2;

  update rooms r
     set status = 'waiting', updated_at = now()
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

-- نفر بعدی در چرخه‌ی نوبت: کوچک‌ترین seq بزرگ‌تر از نقاش قبلی، وگرنه اولین نفر
create or replace function private.next_painter(p_room_id uuid)
returns uuid
language plpgsql
as $$
declare
  v_turn bigint;
  v      uuid;
begin
  select turn_seq into v_turn from rooms where id = p_room_id;
  select id into v from players where room_id = p_room_id and seq > coalesce(v_turn, 0) order by seq limit 1;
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
begin
  delete from rounds where room_id = p_room_id;

  update rooms
     set round_number = round_number + 1,
         status = 'playing',
         turn_seq = (select seq from players where id = p_painter_id),
         updated_at = now()
   where id = p_room_id
  returning round_number into v_num;

  select array_agg(w.word) into v_words
    from (select word from words order by random() limit 10) w;

  insert into rounds (room_id, number, painter_id, status, candidates, choose_deadline)
  values (p_room_id, v_num, p_painter_id, 'choosing', v_words, now() + interval '25 seconds');
end;
$$;

-- شروع دور بعد با نقاشِ نوبت بعدی؛ اگر کمتر از دو نفر باشند به لابی برمی‌گردد
create or replace function private.start_next(p_room_id uuid)
returns void
language plpgsql
as $$
declare
  v_next uuid;
begin
  if (select count(*) from players where room_id = p_room_id) < 2 then
    delete from rounds where room_id = p_room_id;
    update rooms set status = 'waiting', updated_at = now() where id = p_room_id;
    return;
  end if;
  v_next := private.next_painter(p_room_id);
  perform private.start_round(p_room_id, v_next);
end;
$$;

create or replace function private.solved_count(p_round_id uuid)
returns int
language sql
stable
as $$
  select count(distinct player_id)::int from guesses where round_id = p_round_id and is_correct;
$$;

-- پایان دور: ذخیره‌ی نتیجه و شروع دور بعد (نوبت به نفر بعدی می‌رسد)
create or replace function private.finish_round(p_round_id uuid)
returns void
language plpgsql
as $$
declare
  r         rounds;
  v_solvers jsonb;
begin
  select * into r from rounds where id = p_round_id for update;
  if not found then return; end if;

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
   where id = r.room_id;

  perform private.start_next(r.room_id);
end;
$$;

-- پیشروی خودکار: انتخاب خودکار کلمه، پایان دور با اتمام وقت یا با حدس همه، و ادامه‌ی بازی بعد از خروج نقاش
create or replace function private.tick(p_room_id uuid)
returns void
language plpgsql
as $$
declare
  v_room   rooms;
  r        rounds;
  v_needed int;
begin
  select * into v_room from rooms where id = p_room_id;
  if not found then return; end if;

  select * into r from rounds where room_id = p_room_id for update;
  if not found then
    -- نقاش رفته و دور از بین رفته؛ بازی با نفر بعدی ادامه پیدا می‌کند
    if v_room.status = 'playing' and (select count(*) from players where room_id = p_room_id) >= 2 then
      perform private.start_next(p_room_id);
    end if;
    return;
  end if;

  if r.status = 'choosing' then
    if now() > r.choose_deadline then
      update rounds
         set status = 'drawing', word = r.candidates[1],
             started_at = now(), ends_at = now() + interval '90 seconds'
       where id = r.id;
    end if;
  else
    v_needed := (select count(*) from players where room_id = p_room_id)::int - 1;
    if now() > r.ends_at or (v_needed > 0 and private.solved_count(r.id) >= v_needed) then
      perform private.finish_round(r.id);
    end if;
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- توابع عمومی (RPC)
-- ---------------------------------------------------------------------

-- فهرست اتاق‌های عمومی و خصوصی (رمز هرگز در خروجی نیست)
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
    select r.code, r.name, r.status, r.is_public, r.max_players, r.created_at,
           (select count(*) from players p where p.room_id = r.id)::int as player_count
      from rooms r
     where exists (select 1 from players p where p.room_id = r.id)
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
  p_password text default null,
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
  v_pw     text := coalesce(p_password, '');
  v_max    int := coalesce(p_max_players, 8);
  v_hash   text := private.hash_token(p_token);
  v_salt   text;
  v_code   text;
  v_room   uuid;
  v_tries  int := 0;
begin
  if char_length(coalesce(p_token, '')) < 24 then raise exception 'bad_token'; end if;
  if char_length(v_nick) < 2 or char_length(v_nick) > 16 then raise exception 'bad_nickname'; end if;
  if v_max < 2 or v_max > 12 then raise exception 'bad_capacity'; end if;
  if not v_public and (char_length(v_pw) < 4 or char_length(v_pw) > 20) then
    raise exception 'bad_password';
  end if;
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

  if not v_public then
    v_salt := replace(gen_random_uuid()::text, '-', '');
  end if;

  insert into rooms (code, name, is_public, max_players, creator_hash, password_salt, password_hash)
  values (v_code, v_name, v_public, v_max, v_hash, v_salt,
          case when v_public then null else private.hash_password(v_salt, v_pw) end)
  returning id into v_room;

  insert into players (room_id, nickname, token_hash) values (v_room, v_nick, v_hash);

  return jsonb_build_object('code', v_code);
end;
$$;

-- ورود به اتاق (اگر قبلاً عضو بوده، دوباره وارد می‌شود). بازی خودکار شروع نمی‌شود.
create or replace function public.join_room(
  p_code text,
  p_token text,
  p_nickname text,
  p_password text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nick   text := btrim(coalesce(p_nickname, ''));
  v_room   rooms;
  v_hash   text := private.hash_token(p_token);
  v_count  int;
begin
  if char_length(coalesce(p_token, '')) < 24 then raise exception 'bad_token'; end if;
  if char_length(v_nick) < 2 or char_length(v_nick) > 16 then raise exception 'bad_nickname'; end if;

  perform private.cleanup();

  select * into v_room from rooms where code = btrim(coalesce(p_code, '')) for update;
  if not found then raise exception 'room_not_found'; end if;

  -- بازیکنی که قبلاً عضو بوده، بدون رمز دوباره وارد می‌شود
  if exists (select 1 from players where room_id = v_room.id and token_hash = v_hash) then
    update players set last_seen = now() where room_id = v_room.id and token_hash = v_hash;
    update rooms set empty_since = null where id = v_room.id;
    return jsonb_build_object('ok', true, 'code', v_room.code);
  end if;

  -- اتاق خصوصی: بررسی رمز (نتیجه به‌صورت JSON برمی‌گردد تا شمارنده‌ی تلاش‌های ناموفق ذخیره شود)
  if v_room.password_hash is not null then
    if coalesce(p_password, '') = '' then
      return jsonb_build_object('ok', false, 'error', 'password_required');
    end if;
    if v_room.pw_locked_until is not null and v_room.pw_locked_until > now() then
      return jsonb_build_object('ok', false, 'error', 'too_many_attempts');
    end if;
    if private.hash_password(v_room.password_salt, p_password) <> v_room.password_hash then
      if v_room.pw_fails + 1 >= 5 then
        update rooms set pw_fails = 0, pw_locked_until = now() + interval '60 seconds' where id = v_room.id;
        return jsonb_build_object('ok', false, 'error', 'too_many_attempts');
      end if;
      update rooms set pw_fails = pw_fails + 1 where id = v_room.id;
      return jsonb_build_object('ok', false, 'error', 'wrong_password');
    end if;
    update rooms set pw_fails = 0, pw_locked_until = null where id = v_room.id;
  end if;

  select count(*) into v_count from players where room_id = v_room.id;
  if v_count >= v_room.max_players then raise exception 'room_full'; end if;

  if exists (select 1 from players where room_id = v_room.id and lower(nickname) = lower(v_nick)) then
    raise exception 'nickname_taken';
  end if;

  insert into players (room_id, nickname, token_hash) values (v_room.id, v_nick, v_hash);

  -- ورود بازیکن، شمارش حذف اتاق خالی را متوقف می‌کند
  update rooms set empty_since = null, updated_at = now() where id = v_room.id;
  return jsonb_build_object('ok', true, 'code', v_room.code);
end;
$$;

-- شروع بازی (فقط میزبان، حداقل دو نفر). امتیازها صفر می‌شوند.
create or replace function public.start_game(p_code text, p_token text)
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

  if v_me.id <> (select id from players where room_id = v_room.id order by seq limit 1) then
    raise exception 'not_host';
  end if;
  if v_room.status <> 'waiting' then raise exception 'bad_state'; end if;
  if (select count(*) from players where room_id = v_room.id) < 2 then raise exception 'need_players'; end if;

  update players set score = 0 where room_id = v_room.id;
  update rooms set round_number = 0, turn_seq = 0, last_result = null where id = v_room.id;
  perform private.start_next(v_room.id);

  return jsonb_build_object('ok', true);
end;
$$;

-- پایان بازی و بازگشت به لابی (فقط میزبان). امتیازها تا شروع بعدی دیده می‌شوند.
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

  if v_me.id <> (select id from players where room_id = v_room.id order by seq limit 1) then
    raise exception 'not_host';
  end if;

  delete from rounds where room_id = v_room.id;
  update rooms set status = 'waiting', last_result = null, updated_at = now() where id = v_room.id;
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
  v_count    int;
  v_me_ok    boolean := false;
  v_my_pts   int := 0;
begin
  perform private.cleanup();

  select * into v_room from rooms where code = btrim(coalesce(p_code, ''));
  if not found then raise exception 'room_not_found'; end if;

  select * into v_me from players where room_id = v_room.id and token_hash = v_hash;
  if not found then raise exception 'not_member'; end if;

  update players set last_seen = now() where id = v_me.id;

  perform private.tick(v_room.id);

  select * into v_room from rooms where id = v_room.id;
  select * into v_round from rounds where room_id = v_room.id;
  select * into v_me from players where id = v_me.id;

  select id into v_host from players where room_id = v_room.id order by seq limit 1;
  select count(*) into v_count from players where room_id = v_room.id;

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', p.id,
           'nickname', p.nickname,
           'score', p.score,
           'is_me', p.id = v_me.id,
           'is_host', p.id = v_host,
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

    v_round_j := jsonb_build_object(
      'number', v_round.number,
      'status', v_round.status,
      'painter_id', v_round.painter_id,
      'next_painter_id', private.next_painter(v_room.id),
      'choose_deadline', v_round.choose_deadline,
      'ends_at', v_round.ends_at,
      'total_seconds', case when v_round.status = 'choosing' then 25 else 90 end,
      'solved_count', private.solved_count(v_round.id),
      'needed', greatest(v_count - 1, 0),
      'me_guessed', v_me_ok,
      'my_points', v_my_pts,
      'word_length', case when v_round.word is null then null
                          else char_length(regexp_replace(v_round.word, '\s', '', 'g')) end
    );

    -- فقط نقاش (و کسی که درست حدس زده) کلمه را می‌بیند؛ فهرست پیشنهادی فقط برای نقاش است
    if v_me.id = v_round.painter_id then
      if v_round.status = 'choosing' then
        v_round_j := v_round_j || jsonb_build_object('candidates', to_jsonb(v_round.candidates));
      else
        v_round_j := v_round_j || jsonb_build_object('word', v_round.word);
      end if;
    elsif v_me_ok and v_round.status = 'drawing' then
      v_round_j := v_round_j || jsonb_build_object('word', v_round.word);
    end if;

    select coalesce(jsonb_agg(jsonb_build_object(
             'id', g.id,
             'nickname', p.nickname,
             'content', case when g.is_correct then null else g.content end,
             'is_correct', g.is_correct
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

  perform private.tick(v_room.id);

  select * into v_round from rounds where room_id = v_room.id for update;
  if not found then raise exception 'no_round'; end if;
  if v_round.painter_id <> v_me.id then raise exception 'not_painter'; end if;
  if v_round.status <> 'choosing' then raise exception 'bad_state'; end if;
  if p_word is null or not (p_word = any (v_round.candidates)) then raise exception 'bad_word'; end if;

  update rounds
     set status = 'drawing', word = p_word, started_at = now(), ends_at = now() + interval '90 seconds'
   where id = v_round.id;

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
  v_points  int := 0;
  v_needed  int;
begin
  if v_content = '' then raise exception 'empty_guess'; end if;

  select * into v_room from rooms where code = btrim(coalesce(p_code, ''));
  if not found then raise exception 'room_not_found'; end if;

  select * into v_me from players where room_id = v_room.id and token_hash = private.hash_token(p_token);
  if not found then raise exception 'not_member'; end if;

  update players set last_seen = now() where id = v_me.id;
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

  v_ok := private.normalize_fa(v_content) = private.normalize_fa(v_round.word);

  if v_ok then
    -- ۱۰ امتیاز پایه + حداکثر ۱۰ امتیاز پاداش سرعت؛ ۵ امتیاز هم برای نقاش
    v_points := 10 + greatest(0, floor(extract(epoch from (v_round.ends_at - now())) / 9))::int;
    update players set score = score + v_points where id = v_me.id;
    update players set score = score + 5 where id = v_round.painter_id;
  end if;

  insert into guesses (round_id, player_id, content, is_correct, points)
  values (v_round.id, v_me.id, v_content, v_ok, v_points);

  if v_ok then
    v_needed := (select count(*) from players where room_id = v_room.id)::int - 1;
    if private.solved_count(v_round.id) >= v_needed then
      perform private.finish_round(v_round.id);
    end if;
  end if;

  return jsonb_build_object('correct', v_ok, 'points', v_points);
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
revoke all on function public.create_room(text, text, text, boolean, text, int)  from public, anon, authenticated;
revoke all on function public.join_room(text, text, text, text)                  from public, anon, authenticated;
revoke all on function public.start_game(text, text)                             from public, anon, authenticated;
revoke all on function public.end_game(text, text)                               from public, anon, authenticated;
revoke all on function public.get_room_state(text, text)                         from public, anon, authenticated;
revoke all on function public.choose_word(text, text, text)                      from public, anon, authenticated;
revoke all on function public.submit_guess(text, text, text)                     from public, anon, authenticated;
revoke all on function public.leave_room(text, text)                             from public, anon, authenticated;

grant execute on function public.list_rooms()                                    to anon, authenticated;
grant execute on function public.create_room(text, text, text, boolean, text, int) to anon, authenticated;
grant execute on function public.join_room(text, text, text, text)              to anon, authenticated;
grant execute on function public.start_game(text, text)                          to anon, authenticated;
grant execute on function public.end_game(text, text)                            to anon, authenticated;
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
