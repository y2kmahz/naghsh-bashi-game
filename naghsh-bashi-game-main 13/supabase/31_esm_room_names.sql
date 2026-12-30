-- اتاق‌های ربات اسم‌فامیل: یک یا دو تا، با اسم‌های متنوع. بعد از فایل ۳۰ اجرا کنید (اجرای دوباره بی‌خطر است).
create or replace function private.ef_room_name(p_seed text)
returns text language sql immutable as $$
  select n[1 + abs(hashtext(p_seed)::bigint) % array_length(n, 1)] from (select string_to_array(
    'دورهمی,بیاین بازی,رفقا,اسم فامیل بزن بریم,شب بیداری,خوابگاه,بچه‌های تهران,یه دست بزنیم,زود بیاین,خانوادگی,'
    'عشق اسم فامیل,اتاق مریم,اتاق حسین,اتاق sara,بی‌کارا,کی میاد؟,دانشجوها,فقط حرفه‌ای‌ها,زنگ تفریح,چالش,'
    'اتاق امید,پاتوق,دوستانه,تازه‌کارا,نیم ساعت بازی,اتاق کوثر,حوصلم سر رفته,بریم؟,گل یا پوچ,شیرازیا', ',') n) x;
$$;

create or replace function private.ef_fake_rooms()
returns jsonb language sql stable as $$
  select jsonb_agg(jsonb_build_object('name', private.ef_room_name(w || '-' || i), 'open', false,
           'count', 2 + abs(hashtext(w || 'c' || i)::bigint) % 4))
    from (select floor(extract(epoch from now()) / 540)::text w) t,
         generate_series(1, 1 + abs(hashtext(w || 'p')::bigint) % 2) i;
$$;

create or replace function private.ef_bot_rooms()
returns void language plpgsql security definer set search_path = private as $$
declare
  t numeric := extract(epoch from now());
  target int := 1 + abs(hashtext(floor(extract(epoch from now()) / 480)::text)::bigint) % 2;
  have int; c text; nm text;
begin
  -- اتاق بدون آدم واقعی هیچ‌وقت بازی نمی‌کند؛ فقط در لابی منتظر می‌ماند و بعد عوض می‌شود
  delete from ef_rooms where s ? 'born'
     and not exists (select 1 from jsonb_each(s->'players') where not value ? 'bot')
     and (not private.flag('esm_bots') or s->>'phase' <> 'lobby' or (s->>'born')::numeric < t - 420);
  if not private.flag('esm_bots') then return; end if;
  delete from ef_rooms where code in (select code from ef_rooms where s ? 'born'
     and not exists (select 1 from jsonb_each(s->'players') where not value ? 'bot')
     order by (s->>'born')::numeric offset target);
  update ef_rooms set seen = now() where s ? 'born' and seen < now() - interval '30 seconds'
     and not exists (select 1 from jsonb_each(s->'players') where not value ? 'bot');
  select count(*) into have from ef_rooms where s ? 'born';
  for i in have + 1 .. target loop
    nm := private.ef_room_name(random()::text);
    continue when exists (select 1 from ef_rooms where name = nm);
    c := lpad(floor(random() * 1000000)::text, 6, '0');
    insert into ef_rooms values (c, nm, true, jsonb_build_object('phase', 'lobby',
      'players', jsonb_build_object('x' || md5(random()::text), private.ef_bot(t)),
      'rounds', (array[3,5,5,7])[1 + floor(random() * 4)::int], 'round', 0, 'used', '[]'::jsonb, 'answers', '{}'::jsonb,
      'born', t - floor(random() * 200))) on conflict do nothing;
  end loop;
end $$;

do $fix$
declare d text := pg_get_functiondef('public.ef(text,text,text,text,jsonb)'::regprocedure);
begin
  -- وقتی آخرین آدم واقعی برود، اتاق پاک می‌شود
  d := replace(d, ' and not s ? ''born'' then', ' then');
  d := regexp_replace(d, '''\[\{"name":"دورهمی[^'']*''::jsonb', 'private.ef_fake_rooms()');
  execute d;
end $fix$;

delete from private.ef_rooms where s ? 'born'
   and not exists (select 1 from jsonb_each(s->'players') where not value ? 'bot');
