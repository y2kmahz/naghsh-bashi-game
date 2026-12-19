-- =====================================================================
-- نقاش‌باشی - مرحله ۳: توابع سمت سرور (منطق بازی و امنیت)
-- بعد از فایل‌های ۱ و ۲ اجرا کنید.
--
-- تمام منطق حساس اینجاست: انتخاب کلمه، بررسی حدس، امتیاز و تعویض نوبت.
-- مرورگر فقط این توابع را صدا می‌زند و هرگز کلمه‌ی درست را دریافت نمی‌کند.
-- هویت بازیکن = یک شناسه‌ی موقت تصادفی (توکن) که فقط هش آن ذخیره می‌شود.
-- =====================================================================

-- ---------------------------------------------------------------------
-- توابع کمکی خصوصی (از بیرون قابل‌فراخوانی نیستند)
-- ---------------------------------------------------------------------
create or replace function private.hash_token(p_token text)
returns text
language sql
immutable
as $$
  select encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex');
$$;

-- یکسان‌سازی متن فارسی برای مقایسه‌ی حدس: ی/ک عربی، فاصله، نیم‌فاصله، اعراب
create or replace function private.normalize_fa(t text)
returns text
language sql
immutable
as $$
  select regexp_replace(
    translate(lower(coalesce(t, '')), 'يكۀةإأآ', 'یکههااا'),
    '[\s\u200c\u200d\u200e\u200f\u064B-\u065F\u0640]', '', 'g');
$$;

create or replace function private.cleanup()
returns void
language plpgsql
as $$
begin
  -- بازیکنانی که بیش از ۹۰ ثانیه آنلاین نبوده‌اند حذف می‌شوند
  delete from players where last_seen < now() - interval '90 seconds';

  -- اتاق‌هایی که کمتر از دو بازیکن دارند، دور جاری ندارند
  delete from rounds r
   where (select count(*) from players p where p.room_id = r.room_id) < 2;

  update rooms r
     set status = 'waiting', updated_at = now()
   where r.status = 'playing'
     and (select count(*) from players p where p.room_id = r.id) < 2;

  -- اتاق‌های خالی حذف می‌شوند
  delete from rooms r
   where not exists (select 1 from players p where p.room_id = r.id)
     and r.updated_at < now() - interval '2 minutes';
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
     set round_number = round_number + 1, status = 'playing', updated_at = now()
   where id = p_room_id
  returning round_number into v_num;

  select array_agg(w.word) into v_words
    from (select word from words order by random() limit 10) w;

  insert into rounds (room_id, number, painter_id, status, candidates, choose_deadline)
  values (p_room_id, v_num, p_painter_id, 'choosing', v_words, now() + interval '25 seconds');
end;
$$;

-- پایان دور: ثبت امتیاز (در صورت حدس درست)، ذخیره‌ی نتیجه، تعویض نوبت و شروع دور بعد
create or replace function private.finish_round(p_round_id uuid, p_guesser_id uuid)
returns void
language plpgsql
as $$
declare
  r        rounds;
  v_points int := 0;
  v_next   uuid;
  v_gname  text;
begin
  select * into r from rounds where id = p_round_id for update;
  if not found then
    return;
  end if;

  if p_guesser_id is not null then
    -- ۱۰ امتیاز پایه + حداکثر ۱۰ امتیاز پاداش سرعت برای حدس‌زننده، ۵ امتیاز برای نقاش
    v_points := 10 + greatest(0, floor(extract(epoch from (r.ends_at - now())) / 9))::int;
    update players set score = score + v_points where id = p_guesser_id;
    update players set score = score + 5 where id = r.painter_id;
    select nickname into v_gname from players where id = p_guesser_id;
  end if;

  update rooms
     set last_result = jsonb_build_object(
           'word', r.word,
           'round', r.number,
           'guesser_id', p_guesser_id,
           'guesser_nickname', v_gname,
           'painter_id', r.painter_id,
           'points', v_points,
           'at', now()),
         updated_at = now()
   where id = r.room_id;

  -- نوبت عوض می‌شود: بازیکن دیگر نقاش دور بعد است
  select id into v_next from players where room_id = r.room_id and id <> r.painter_id limit 1;

  if v_next is null then
    delete from rounds where room_id = r.room_id;
    update rooms set status = 'waiting', updated_at = now() where id = r.room_id;
  else
    perform private.start_round(r.room_id, v_next);
  end if;
end;
$$;

-- پیشروی خودکار زمان: انتخاب خودکار کلمه یا پایان دور بعد از اتمام وقت
create or replace function private.tick(p_room_id uuid)
returns void
language plpgsql
as $$
declare
  r rounds;
begin
  select * into r from rounds where room_id = p_room_id for update;
  if not found then
    return;
  end if;

  if r.status = 'choosing' and now() > r.choose_deadline then
    update rounds
       set status = 'drawing',
           word = r.candidates[1],
           started_at = now(),
           ends_at = now() + interval '90 seconds'
     where id = r.id;
  elsif r.status = 'drawing' and now() > r.ends_at then
    perform private.finish_round(r.id, null);
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- توابع عمومی (RPC)
-- ---------------------------------------------------------------------

-- فهرست اتاق‌های عمومی
create or replace function public.list_public_rooms()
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
    select r.code, r.name, r.status, r.created_at,
           (select count(*) from players p where p.room_id = r.id)::int as player_count
      from rooms r
     where r.is_public
       and exists (select 1 from players p where p.room_id = r.id)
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
  p_is_public boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nick  text := btrim(coalesce(p_nickname, ''));
  v_name  text := btrim(coalesce(p_room_name, ''));
  v_code  text;
  v_room  uuid;
  v_tries int := 0;
begin
  if char_length(coalesce(p_token, '')) < 24 then raise exception 'bad_token'; end if;
  if char_length(v_nick) < 2 or char_length(v_nick) > 16 then raise exception 'bad_nickname'; end if;
  if v_name = '' then v_name := 'اتاق ' || v_nick; end if;
  v_name := left(v_name, 30);

  perform private.cleanup();

  loop
    v_code := (100000 + floor(random() * 900000))::int::text;
    exit when not exists (select 1 from rooms where code = v_code);
    v_tries := v_tries + 1;
    if v_tries > 20 then raise exception 'try_again'; end if;
  end loop;

  insert into rooms (code, name, is_public)
  values (v_code, v_name, coalesce(p_is_public, true))
  returning id into v_room;

  insert into players (room_id, nickname, token_hash)
  values (v_room, v_nick, private.hash_token(p_token));

  return jsonb_build_object('code', v_code);
end;
$$;

-- ورود به اتاق (اگر قبلاً عضو بوده، دوباره وارد می‌شود)
create or replace function public.join_room(
  p_code text,
  p_token text,
  p_nickname text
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
  v_first  uuid;
begin
  if char_length(coalesce(p_token, '')) < 24 then raise exception 'bad_token'; end if;
  if char_length(v_nick) < 2 or char_length(v_nick) > 16 then raise exception 'bad_nickname'; end if;

  perform private.cleanup();

  select * into v_room from rooms where code = btrim(coalesce(p_code, '')) for update;
  if not found then raise exception 'room_not_found'; end if;

  if exists (select 1 from players where room_id = v_room.id and token_hash = v_hash) then
    update players set last_seen = now() where room_id = v_room.id and token_hash = v_hash;
    return jsonb_build_object('code', v_room.code);
  end if;

  select count(*) into v_count from players where room_id = v_room.id;
  if v_count >= 2 then raise exception 'room_full'; end if;

  if exists (select 1 from players where room_id = v_room.id and lower(nickname) = lower(v_nick)) then
    raise exception 'nickname_taken';
  end if;

  insert into players (room_id, nickname, token_hash) values (v_room.id, v_nick, v_hash);

  -- با ورود بازیکن دوم، بازی شروع می‌شود و بازیکن اول نقاش است
  if v_count + 1 = 2 then
    select id into v_first from players where room_id = v_room.id and token_hash <> v_hash limit 1;
    perform private.start_round(v_room.id, v_first);
  end if;

  update rooms set updated_at = now() where id = v_room.id;
  return jsonb_build_object('code', v_room.code);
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
  v_room    rooms;
  v_me      players;
  v_round   rounds;
  v_players jsonb;
  v_guesses jsonb;
  v_round_j jsonb := null;
  v_hash    text := private.hash_token(p_token);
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

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', p.id,
           'nickname', p.nickname,
           'score', p.score,
           'is_me', p.id = v_me.id,
           'is_painter', (v_round.id is not null and p.id = v_round.painter_id)
         ) order by p.joined_at), '[]'::jsonb)
    into v_players
    from players p where p.room_id = v_room.id;

  if v_round.id is not null then
    v_round_j := jsonb_build_object(
      'number', v_round.number,
      'status', v_round.status,
      'painter_id', v_round.painter_id,
      'choose_deadline', v_round.choose_deadline,
      'ends_at', v_round.ends_at,
      'total_seconds', case when v_round.status = 'choosing' then 25 else 90 end,
      'word_length', case when v_round.word is null then null
                          else char_length(regexp_replace(v_round.word, '\s', '', 'g')) end
    );

    -- فقط نقاش کلمات پیشنهادی و کلمه‌ی انتخابی را می‌بیند
    if v_me.id = v_round.painter_id then
      if v_round.status = 'choosing' then
        v_round_j := v_round_j || jsonb_build_object('candidates', to_jsonb(v_round.candidates));
      else
        v_round_j := v_round_j || jsonb_build_object('word', v_round.word);
      end if;
    end if;

    select coalesce(jsonb_agg(jsonb_build_object(
             'id', g.id,
             'nickname', p.nickname,
             'content', case when g.is_correct then null else g.content end,
             'is_correct', g.is_correct
           ) order by g.id), '[]'::jsonb)
      into v_guesses
      from (select * from guesses where round_id = v_round.id order by id desc limit 30) g
      join players p on p.id = g.player_id;
  else
    v_guesses := '[]'::jsonb;
  end if;

  return jsonb_build_object(
    'server_now', now(),
    'room', jsonb_build_object(
      'code', v_room.code, 'name', v_room.name,
      'is_public', v_room.is_public, 'status', v_room.status),
    'me', jsonb_build_object('id', v_me.id, 'nickname', v_me.nickname, 'score', v_me.score),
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

-- ارسال حدس (بررسی فقط سمت سرور)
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

  if (select count(*) from guesses
       where player_id = v_me.id and created_at > now() - interval '5 seconds') >= 6 then
    raise exception 'too_fast';
  end if;

  v_ok := private.normalize_fa(v_content) = private.normalize_fa(v_round.word);

  insert into guesses (round_id, player_id, content, is_correct)
  values (v_round.id, v_me.id, v_content, v_ok);

  if v_ok then
    perform private.finish_round(v_round.id, v_me.id);
  end if;

  return jsonb_build_object('correct', v_ok);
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

  if not exists (select 1 from players where room_id = v_room.id) then
    delete from rooms where id = v_room.id;
  else
    perform private.cleanup();
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

-- ---------------------------------------------------------------------
-- دسترسی‌ها: فقط همین توابع عمومی برای مرورگر قابل‌اجرا هستند
-- ---------------------------------------------------------------------
revoke all on function public.list_public_rooms()                       from public, anon, authenticated;
revoke all on function public.create_room(text, text, text, boolean)    from public, anon, authenticated;
revoke all on function public.join_room(text, text, text)               from public, anon, authenticated;
revoke all on function public.get_room_state(text, text)                from public, anon, authenticated;
revoke all on function public.choose_word(text, text, text)             from public, anon, authenticated;
revoke all on function public.submit_guess(text, text, text)            from public, anon, authenticated;
revoke all on function public.leave_room(text, text)                    from public, anon, authenticated;

grant execute on function public.list_public_rooms()                    to anon, authenticated;
grant execute on function public.create_room(text, text, text, boolean) to anon, authenticated;
grant execute on function public.join_room(text, text, text)            to anon, authenticated;
grant execute on function public.get_room_state(text, text)             to anon, authenticated;
grant execute on function public.choose_word(text, text, text)          to anon, authenticated;
grant execute on function public.submit_guess(text, text, text)         to anon, authenticated;
grant execute on function public.leave_room(text, text)                 to anon, authenticated;
