-- رفتار بهتر ربات و آموزش از نقاشی‌ها. بعد از فایل ۳۸ اجرا کنید (اجرای دوباره بی‌خطر است).
insert into private.bot_group select l, 'fly' from unnest(string_to_array('bird,duck,flamingo,owl,parrot,swan,butterfly,bee,bat,animal_migration', ',')) l on conflict do nothing;
delete from private.bot_say where word in ('دایره','مربع','استتار','خط خطی','خط‌خطی','خط','زیگزاگ','مثلث','شیش ضلعی','هشت ضلعی');

alter table private.bot_examples add column if not exists source text not null default 'manual';
alter table private.bot_examples add column if not exists off boolean not null default false;
alter table private.bot_examples add column if not exists at timestamptz not null default now();
insert into private.settings values ('train_all', false), ('train_auto', false) on conflict do nothing;

create or replace function public.bot_examples()
returns jsonb language sql stable security definer set search_path = private as $$
  select coalesce(jsonb_agg(jsonb_build_array(word, vec)), '[]') from (select word, vec from bot_examples
    where not off and (source <> 'bulk' or private.flag('train_all')) order by (source = 'manual') desc, at desc limit 1500) x;
$$;

-- فقط نقاشِ دورِ جاری: کلمه و چیزهای شبیه به آن
create or replace function public.bot_hints(p_code text, p_token text)
returns jsonb language sql stable security definer set search_path = public, private as $$
  select jsonb_build_object('word', r.word, 'labels', coalesce((select jsonb_agg(distinct g2.label) || '[]'::jsonb
      from (select label from bot_labels where word = r.word union select label from bot_say where word = r.word) k
      join (select label, grp from bot_group union all select label, 'self:' || label from bot_labels where word = r.word) g1 on g1.label = k.label
      join (select label, grp from bot_group union all select label, 'self:' || label from bot_labels) g2 on g2.grp = g1.grp), '[]'))
    from rounds r join rooms m on m.id = r.room_id join players p on p.id = r.painter_id
   where m.code = p_code and r.status = 'drawing' and p.token_hash = private.hash_token(p_token);
$$;

create or replace function public.bot_learn(p_code text, p_token text, p_vec text)
returns void language sql security definer set search_path = public, private as $$
  insert into bot_examples (round_id, word, vec, source)
  select r.id, r.word, p_vec, 'auto' from rounds r join rooms m on m.id = r.room_id join players p on p.id = r.painter_id
   where m.code = p_code and r.status = 'drawing' and p.token_hash = private.hash_token(p_token)
     and private.flag('train_auto') and char_length(p_vec) between 100 and 1000
     and p.token_hash not in (select token_hash from bots)
  on conflict (round_id) do update set vec = excluded.vec where bot_examples.source = 'auto';
$$;
revoke all on function public.bot_hints(text, text), public.bot_learn(text, text, text) from public;
grant execute on function public.bot_hints(text, text), public.bot_learn(text, text, text) to anon, authenticated;

create or replace function public.admin_train(p_action text default 'list', p_round uuid default null, p_vec text default null)
returns jsonb language plpgsql security definer set search_path = private as $$
begin
  if p_action in ('add', 'bulk') then
    insert into bot_examples (round_id, word, vec, source)
    select r.id, r.word, p_vec, case p_action when 'add' then 'manual' else 'bulk' end from h_rounds r
     where r.id = p_round and r.word is not null and char_length(p_vec) between 100 and 1000
       and not exists (select 1 from h_players h join bots b on b.token_hash = h.token_hash where h.id = r.painter_id)
    on conflict (round_id) do update set vec = excluded.vec, source = 'manual', off = false where p_action = 'add';
  elsif p_action = 'remove' then update bot_examples set off = true where round_id = p_round;
  elsif p_action in ('train_all:on', 'train_all:off', 'train_auto:on', 'train_auto:off') then
    update settings set enabled = split_part(p_action, ':', 2) = 'on' where key = split_part(p_action, ':', 1);
  end if;
  return jsonb_build_object(
    'trained', coalesce((select jsonb_agg(round_id) from bot_examples where not off and (source <> 'bulk' or private.flag('train_all'))), '[]'),
    'known', coalesce((select jsonb_agg(round_id) from bot_examples), '[]'),
    'all', private.flag('train_all'), 'auto', private.flag('train_auto'),
    'words', coalesce((select jsonb_agg(jsonb_build_array(word, n) order by n desc) from
        (select r.word, count(*) n from drawings d join h_rounds r on r.id = d.round_id where r.word is not null group by r.word) w), '[]'),
    'bots', coalesce((select jsonb_agg(r.id) from h_rounds r join h_players h on h.id = r.painter_id
        join bots b on b.token_hash = h.token_hash), '[]'));
end $$;

-- وقتی آدم دوم وارد اتاق می‌شود، ربات فوراً بیرون می‌رود
create or replace function private.bots_make_way()
returns trigger language plpgsql security definer set search_path = public, private as $$
begin
  if new.token_hash not in (select token_hash from bots)
     and (select count(*) from players where room_id = new.room_id and token_hash not in (select token_hash from bots)) >= 2 then
    delete from players where room_id = new.room_id and token_hash in (select token_hash from bots);
  end if;
  return null;
end $$;
drop trigger if exists bots_make_way on public.players;
create trigger bots_make_way after insert on public.players for each row execute function private.bots_make_way();

do $fix$
declare d text := pg_get_functiondef('private.bot_see_guess(text,text,uuid,uuid)'::regprocedure);
  mark text := 'if coalesce(i.ink, 0) < 150 then return; end if;';
begin
  if d like '%''near''%' then return; end if;
  if strpos(d, mark) = 0 or strpos(d, '4 + v_seed % 3') = 0 then raise exception 'bot_see_guess changed; not patched'; end if;
  d := replace(d, '4 + v_seed % 3', '6 + v_seed % 4');                       -- فاصله‌ی بیشتر بین پیام‌ها
  d := replace(d, 'v_said = 0 then', 'v_said = 0 and now() - r.started_at > interval ''20 seconds'' then');
  d := regexp_replace(d, '\s+and x\.created_at > now\(\) - interval ''30 seconds''', '');  -- هیچ کلمه‌ای تکرار نمی‌شود
  d := replace(d, 'g.word <> r.word', 'g.word <> r.word and g.word <> all (array[''دایره'',''مربع'',''استتار'',''خط خطی'',''خط‌خطی'',''خط''])');
  d := replace(d, mark, $new$-- نقاشی به جواب شبیه است: بعد از ۱۰ ثانیه و دست‌کم یک حدس، جواب را می‌نویسد
  if 'near' = any(i.seen) and now() - r.started_at > interval '10 seconds'
     and exists (select 1 from guesses x where x.round_id = r.id and x.player_id = p_bot and x.content <> all(v_fill)) then
    perform public.submit_guess(p_code, p_token, r.word);
    return;
  end if;
  $new$ || mark);
  execute d;
end $fix$;

-- اسم اتاق‌ها بدون اشاره به ساعت یا جمع‌های خودمانی
create or replace function private.ef_room_name(p_seed text)
returns text language sql immutable as $$
  select n[1 + abs(hashtext(p_seed)::bigint) % array_length(n, 1)] from (select string_to_array(
    'بیاین بازی,اسم فامیل بزن بریم,یه دست بزنیم,همه بیان,خوش اومدی,دوستانه,تازه‌کارا,چالش,زنگ تفریح,پاتوق,کی میاد؟,بریم؟,سرگرمی,حرف و کلمه,اتاق باز', ',') n) x;
$$;
