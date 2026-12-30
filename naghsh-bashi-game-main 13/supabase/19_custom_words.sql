-- کلمه‌ی دلخواهِ نقاش + قبول «و»ی جاافتاده یا اضافه. بعد از فایل ۱۸ اجرا کنید.
alter table public.rooms add column if not exists allow_custom boolean not null default false;

create or replace function public.set_custom(p_code text, p_token text, p_on boolean)
returns void language plpgsql security definer set search_path = public, private as $$
declare v_room rooms;
begin
  select * into v_room from rooms where code = p_code for update;
  if not found then raise exception 'room_not_found'; end if;
  if not exists (select 1 from players where room_id = v_room.id and token_hash = private.hash_token(p_token)
                   and id = private.host_of(v_room.id)) then raise exception 'not_host'; end if;
  if v_room.status <> 'waiting' then raise exception 'bad_state'; end if;
  update rooms set allow_custom = coalesce(p_on, false) where id = v_room.id;
end $$;
revoke all on function public.set_custom(text, text, boolean) from public;
grant execute on function public.set_custom(text, text, boolean) to anon, authenticated;

create or replace function public.choose_custom(p_code text, p_token text, p_word text)
returns jsonb language plpgsql security definer set search_path = public, private as $$
declare v_id uuid; v_word text := btrim(regexp_replace(coalesce(p_word, ''), '[\u064B-\u0652]', '', 'g'));
begin
  if v_word !~ '^[\u0621-\u064A\u066E-\u06D3\u06F0-\u06F9a-zA-Z0-9 \u200c]{2,30}$'
     or char_length(private.normalize_fa(v_word)) < 2 then
    return jsonb_build_object('ok', false);
  end if;
  select r.id into v_id from rooms m join rounds r on r.room_id = m.id and r.status = 'choosing'
    join players p on p.id = r.painter_id and p.token_hash = private.hash_token(p_token)
   where m.code = p_code and m.allow_custom;
  if v_id is null then raise exception 'bad_state'; end if;
  update rounds set candidates = array[v_word] where id = v_id;
  return public.choose_word(p_code, p_token, v_word);
end $$;
revoke all on function public.choose_custom(text, text, text) from public;
grant execute on function public.choose_custom(text, text, text) to anon, authenticated;

-- «چرخ‌فلک» = «چرخ و فلک» = «چرخوفلک»، و برعکس
create or replace function private.loose_match(p_word text, p_guess text)
returns boolean language sql stable security definer set search_path = private as $$
  with x as (
    select regexp_split_to_array(btrim(p_word), '[\s\u200c]+') w, regexp_split_to_array(btrim(p_guess), '[\s\u200c]+') g,
           private.normalize_fa(p_word) a, private.normalize_fa(p_guess) b)
  select b = a
      or b = private.normalize_fa(array_to_string(w, 'و'))
      or b = private.normalize_fa((select string_agg(case when i > 1 then regexp_replace(t, '^و', '') else t end, '' order by i)
                                     from unnest(w) with ordinality u(t, i)))
      or private.normalize_fa((select string_agg(t, '' order by i) from unnest(g) with ordinality u(t, i) where t <> 'و')) = a
    from x;
$$;

do $fix$
declare d text;
begin
  d := pg_get_functiondef('public.submit_guess(text,text,text)'::regprocedure);
  if d not like '%loose_match%' then
    execute replace(d, 'v_ok := v_g = v_w or', 'v_ok := v_g = v_w or private.loose_match(v_round.word, v_content) or');
  end if;

  d := pg_get_functiondef('public.get_room_state(text,text)'::regprocedure);
  if d not like '%allow_custom%' then
    execute replace(d, '''categories'', to_jsonb(v_room.categories),', '''categories'', to_jsonb(v_room.categories), ''allow_custom'', v_room.allow_custom,');
  end if;

  -- وقت بیشتر برای نوشتن کلمه (فقط نقاشِ واقعی)
  d := pg_get_functiondef('private.start_round(uuid,uuid)'::regprocedure);
  if d not like '%allow_custom%' then
    execute replace(d, 'now() + interval ''25 seconds''', $$now() + make_interval(secs => case
      when (select allow_custom from rooms where id = p_room_id)
       and not exists (select 1 from players p join private.bots b using (token_hash) where p.id = p_painter_id)
      then 45 else 25 end)$$);
  end if;

  -- ربات کلمه‌ی دلخواه (خارج از لیست) را درست حدس نمی‌زند
  d := pg_get_functiondef('public.bot_tick(text,text)'::regprocedure);
  if d not like '%from words cw%' then
    d := replace(d, 'interval ''10 seconds'' and v_ink >= 100', 'interval ''10 seconds'' and v_ink >= 100 and exists (select 1 from words cw where cw.word = v_round.word)');
    d := replace(d, 'elsif v_mood >= 14 and v_t >= 10 and (', 'elsif exists (select 1 from words cw where cw.word = v_round.word) and v_mood >= 14 and v_t >= 10 and (');
    execute d;
  end if;
end $fix$;
