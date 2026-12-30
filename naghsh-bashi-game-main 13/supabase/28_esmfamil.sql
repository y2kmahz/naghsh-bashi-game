-- اسم‌فامیل. بعد از فایل ۲۷ اجرا کنید (اجرای دوباره بی‌خطر است).
create table if not exists private.ef_words (cat int, word text, primary key (cat, word));
create table if not exists private.ef_rooms (code text primary key, name text, is_public boolean, s jsonb, seen timestamptz default now());
create table if not exists private.ef_history (id bigserial primary key, room text, letter text, at timestamptz default now(), result jsonb);
insert into private.settings values ('esm', true) on conflict do nothing;

create or replace function public.ef(p_action text, p_token text default null, p_nick text default null, p_code text default null, p_data jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = private, public as $$
<<f>>
declare
  me text := md5(private.hash_token(p_token));
  t numeric := extract(epoch from now());
  nick text := btrim(coalesce(p_nick, ''));
  letters text[] := string_to_array('ا ب پ ت ج چ ح خ د ر ز س ش ص ط ع غ ف ق ک گ ل م ن و ه ی', ' ');
  rm ef_rooms; s jsonb; code text; k text; res jsonb; ans jsonb; n int; l text;
begin
  if p_action = 'on' then return to_jsonb(private.flag('esm')); end if;
  if not private.flag('esm') then return '{"error":"off"}'; end if;
  if p_action = 'list' then
    delete from ef_rooms where seen < now() - interval '2 minutes';
    return jsonb_build_object('rooms', coalesce((select jsonb_agg(jsonb_build_object('name', name, 'open', is_public,
        'code', case when is_public then r.code end, 'count', (select count(*) from jsonb_object_keys(r.s->'players')))) from ef_rooms r), '[]')
      || case when private.flag('private_demo') then
        '[{"name":"دورهمی بچه‌ها","open":false,"count":3},{"name":"شب‌نشینی","open":false,"count":4}]'::jsonb else '[]' end);
  end if;
  if char_length(coalesce(p_token, '')) < 24 or char_length(nick) not between 2 and 16 then return '{"error":"nick"}'; end if;

  if p_action = 'create' then
    if (select count(*) from ef_rooms) >= 200 then return '{"error":"full"}'; end if;
    code := lpad(floor(random() * 1000000)::text, 6, '0');
    insert into ef_rooms values (code, left(coalesce(nullif(btrim(p_data->>'name'), ''), 'اتاق ' || nick), 30),
      coalesce((p_data->>'public')::boolean, true),
      jsonb_build_object('phase', 'lobby', 'players', jsonb_build_object(me, jsonb_build_object('n', nick, 'score', 0, 'seen', t, 'at', t)),
        'rounds', least(greatest(coalesce((p_data->>'rounds')::int, 5), 1), 10), 'round', 0, 'used', '[]'::jsonb, 'answers', '{}'::jsonb));
    return jsonb_build_object('code', code);
  end if;

  select * into rm from ef_rooms r where r.code = p_code for update;
  if not found then return '{"error":"gone"}'; end if;
  s := rm.s;
  if p_action = 'leave' then
    s := s #- array['players', me];
  elsif p_action = 'join' or s->'players' ? me then
    if not s->'players' ? me and (select count(*) from jsonb_object_keys(s->'players')) >= 8 then return '{"error":"full"}'; end if;
    s := jsonb_set(s, array['players', me], coalesce(s->'players'->me, jsonb_build_object('score', 0, 'at', t))
                   || jsonb_build_object('n', nick, 'seen', t));
  else
    return '{"error":"gone"}';
  end if;
  -- کسی که ۹۰ ثانیه پیدایش نشده کنار می‌رود
  for k in select key from jsonb_each(s->'players') where (value->>'seen')::numeric < t - 90 loop s := s #- array['players', k]; end loop;
  select key into k from jsonb_each(s->'players') order by (value->>'at')::numeric limit 1;  -- میزبان
  if k is null then delete from ef_rooms r where r.code = p_code; return '{"error":"gone"}'; end if;

  -- ذخیره‌ی برگه (تا ۲ ثانیه بعد از پایان هم قبول می‌شود)
  if s->>'phase' = 'fill' and s->'players' ? me and t <= (s->>'ends')::numeric + 2 and jsonb_typeof(p_data->'answers') = 'array' then
    select jsonb_agg(left(coalesce(p_data->'answers'->>i, ''), 30) order by i) into ans from generate_series(0, 9) i;
    s := jsonb_set(s, array['answers', me], ans);
  end if;

  if p_action in ('start', 'next') and me = k and (select count(*) from jsonb_object_keys(s->'players')) >= 2
     and s->>'phase' in ('lobby', 'score', 'done') then
    if p_action = 'next' and s->>'phase' = 'score' and (s->>'round')::int >= (s->>'rounds')::int then
      s := s || '{"phase":"done"}';
    else
      if s->>'phase' in ('lobby', 'done') then
        s := s || '{"round":0,"used":[]}';
        for l in select jsonb_object_keys(s->'players') loop s := jsonb_set(s, array['players', l, 'score'], '0'); end loop;
      end if;
      n := (s->>'round')::int;
      select key into l from jsonb_each(s->'players') order by (value->>'at')::numeric
        offset n % (select count(*) from jsonb_object_keys(s->'players')) limit 1;
      s := s || jsonb_build_object('phase', 'pick', 'round', n + 1, 'chooser', l, 'ends', t + 20, 'answers', '{}'::jsonb);
    end if;
  elsif p_action = 'letter' and s->>'phase' = 'pick' and me = s->>'chooser'
        and p_data->>'letter' = any(letters) and not s->'used' ? (p_data->>'letter') then
    s := s || jsonb_build_object('phase', 'fill', 'letter', p_data->>'letter', 'ends', t + 60,
                                 'used', s->'used' || to_jsonb(p_data->>'letter'));
  elsif p_action = 'stop' and s->>'phase' = 'fill' and (s->>'ends')::numeric > t
        and (select count(*) from jsonb_array_elements_text(s->'answers'->me) x where btrim(x) <> '') = 10 then
    s := s || jsonb_build_object('ends', t, 'stopper', s->'players'->me->>'n');
  end if;

  if s->>'phase' = 'pick' and t > (s->>'ends')::numeric then
    select x into l from unnest(letters) x where not s->'used' ? x order by random() limit 1;
    s := s || jsonb_build_object('phase', 'fill', 'letter', l, 'ends', t + 60, 'used', s->'used' || to_jsonb(l));
  end if;

  if s->>'phase' = 'fill' and t > (s->>'ends')::numeric + 2 then
    with a as (
      select p.key id, p.value->>'n' nk, (p.value->>'at')::numeric at, i, coalesce(s->'answers'->p.key->>i, '') raw
        from jsonb_each(s->'players') p, generate_series(0, 9) i),
    v as (select *, private.emoji_norm(raw) w from a),
    o as (select *, w like private.emoji_norm(s->>'letter') || '%'
                 and exists (select 1 from ef_words d where d.cat = v.i and d.word = v.w) ok from v),
    c as (select *, count(*) filter (where ok) over (partition by i) total,
                    count(*) filter (where ok) over (partition by i, w) same from o),
    pt as (select *, case when not ok then 0 when total = 1 then 20 when same = 1 then 10 else 5 end pts from c)
    select jsonb_agg(x order by at) into res from (
      select id, nk n, at, jsonb_agg(raw order by i) a, jsonb_agg(pts order by i) p, sum(pts) sum from pt group by id, nk, at) x;
    for k in select jsonb_object_keys(s->'players') loop
      s := jsonb_set(s, array['players', k, 'score'], to_jsonb((s->'players'->k->>'score')::int
        + coalesce((select (x->>'sum')::int from jsonb_array_elements(res) x where x->>'id' = k), 0)));
    end loop;
    s := (s - 'stopper') || jsonb_build_object('phase', 'score', 'result', res);
    insert into ef_history (room, letter, result) values (rm.name, s->>'letter', res);
  end if;

  update ef_rooms r set s = f.s, seen = now() where r.code = p_code;
  select key into k from jsonb_each(s->'players') order by (value->>'at')::numeric limit 1;
  return (s - 'answers' - 'ends') || jsonb_build_object('me', me, 'host', k, 'name', rm.name,
    'left', greatest(0, ceil(coalesce((s->>'ends')::numeric, t) - t)), 'mine', s->'answers'->me);
end $$;
revoke all on function public.ef(text, text, text, text, jsonb) from public;
grant execute on function public.ef(text, text, text, text, jsonb) to anon, authenticated;

create or replace function public.admin_ef(p_action text default 'list', p_cat int default null, p_word text default null)
returns jsonb language plpgsql security definer set search_path = private as $$
begin
  if p_action = 'toggle' then update settings set enabled = (p_word = 'on') where key = 'esm';
  elsif p_action = 'add' and p_cat between 0 and 9 and private.emoji_norm(p_word) <> '' then
    insert into ef_words values (p_cat, private.emoji_norm(p_word)) on conflict do nothing;
  end if;
  return jsonb_build_object('on', private.flag('esm'), 'games', coalesce((select jsonb_agg(to_jsonb(h) order by h.id desc)
    from (select * from ef_history order by id desc limit 50) h), '[]'));
end $$;
revoke all on function public.admin_ef(text, int, text) from public, anon, authenticated;
grant execute on function public.admin_ef(text, int, text) to service_role;
