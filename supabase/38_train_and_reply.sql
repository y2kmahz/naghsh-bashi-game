-- آموزش ربات از نقاشی‌های تأییدشده، و جواب کوتاه به «رباتی؟». بعد از فایل ۳۷ اجرا کنید (اجرای دوباره بی‌خطر است).
create table if not exists private.bot_examples (round_id uuid primary key, word text not null, vec text not null);

create or replace function public.bot_examples()
returns jsonb language sql stable security definer set search_path = private as $$
  select coalesce(jsonb_agg(jsonb_build_array(word, vec)), '[]') from bot_examples;
$$;
revoke all on function public.bot_examples() from public;
grant execute on function public.bot_examples() to anon, authenticated;

create or replace function public.admin_train(p_action text default 'list', p_round uuid default null, p_vec text default null)
returns jsonb language plpgsql security definer set search_path = private as $$
begin
  if p_action = 'add' then
    -- فقط نقاشی آدم‌ها
    insert into bot_examples
    select r.id, r.word, p_vec from h_rounds r
     where r.id = p_round and r.word is not null and char_length(p_vec) between 100 and 1000
       and not exists (select 1 from h_players h join bots b on b.token_hash = h.token_hash where h.id = r.painter_id)
    on conflict (round_id) do update set vec = excluded.vec;
  elsif p_action = 'remove' then
    delete from bot_examples where round_id = p_round;
  end if;
  return jsonb_build_object(
    'trained', coalesce((select jsonb_agg(round_id) from bot_examples), '[]'),
    'bots', coalesce((select jsonb_agg(r.id) from h_rounds r join h_players h on h.id = r.painter_id
        join bots b on b.token_hash = h.token_hash), '[]'));
end $$;
revoke all on function public.admin_train(text, uuid, text) from public, anon, authenticated;
grant execute on function public.admin_train(text, uuid, text) to service_role;

do $fix$
declare d text := pg_get_functiondef('private.bot_see_guess(text,text,uuid,uuid)'::regprocedure);
  mark text := 'if exists (select 1 from (select label, word from bot_labels union all';
begin
  if d like '%ex:%' then return; end if;
  if strpos(d, mark) = 0 or d !~ 'cross join lateral \(select coalesce\(' then raise exception 'bot_see_guess changed; not patched'; end if;
  d := replace(d, mark, 'if i.seen[1] = ''ex:'' || r.word or exists (select 1 from (select label, word from bot_labels union all');
  d := regexp_replace(d, 'cross join lateral \(select coalesce\(', 'cross join lateral (select coalesce(case when s.label like ''ex:%'' then substr(s.label, 4) end, ');
  execute d;
end $fix$;

-- اگر کسی بپرسد رباتی: بعد از چند ثانیه مکث، جواب کوتاه «آره»
create or replace function private.bot_answer(p_room uuid, p_bot uuid)
returns void language plpgsql security definer set search_path = public, private as $$
declare
  r rounds; v_q timestamptz;
  v_painter text[] := array['آره', 'آره، حالا حدس بزن', 'آره، حالا بگو چی کشیدم'];
  v_guesser text[] := array['آره', 'آره، ولی نقاشیتو می‌بینم', 'آره بکش', 'آره، نقاشیتو بکش'];
  a text[];
begin
  select * into r from rounds where room_id = p_room;
  if r.id is null then return; end if;
  select min(created_at) into v_q from guesses g where g.round_id = r.id and g.player_id <> p_bot
     and translate(lower(g.content), 'يك', 'یک') ~ '(ربات ?(ی|ای|ه|هستی|هست)( |؟|\?|$)|تو ربات|یا ربات|^ *ربات *[؟?]|are (you|u) (a )?bot|^ *bot *\?)'
     and g.created_at > coalesce((select max(x.created_at) from guesses x where x.round_id = r.id and x.player_id = p_bot
                                    and x.content = any(v_painter || v_guesser)), '-infinity');
  if v_q is null or v_q > now() - interval '4 seconds' then return; end if;
  a := case when r.painter_id = p_bot then v_painter else v_guesser end;
  insert into guesses (round_id, player_id, content) values (r.id, p_bot, a[1 + floor(random() * array_length(a, 1))::int]);
end $$;
