-- رفع دو باگ و مدیریت کلمه‌ها. بعد از فایل ۲۶ اجرا کنید (اجرای دوباره بی‌خطر است).

-- ۱) خاموش کردن ربات، همان لحظه ربات‌ها را از بازی بیرون می‌برد
create or replace function private.remove_bots()
returns void language plpgsql security definer set search_path = public, private as $$
declare v_rooms uuid[]; v_id uuid;
begin
  select array_agg(distinct room_id) into v_rooms from players where token_hash in (select token_hash from private.bots);
  delete from players where token_hash in (select token_hash from private.bots);
  perform private.cleanup(true);
  foreach v_id in array coalesce(v_rooms, '{}') loop perform private.tick(v_id); end loop;
end $$;

create or replace function public.admin_set(p_key text, p_on boolean)
returns void language plpgsql security definer set search_path = private as $$
begin
  update settings set enabled = p_on where key = p_key;
  if p_key = 'bots' and not p_on then perform private.remove_bots(); end if;
end $$;

-- ۲) اتاقی که همه‌ی آدم‌هایش صفحه را بسته‌اند پاک می‌شود (۵ ثانیه فرصت برای رفرش)
do $fix$
declare d text := pg_get_functiondef('private.cleanup(boolean)'::regprocedure);
  mark text := 'delete from private.join_fails';
begin
  if d like '%abandoned%' then return; end if;
  if strpos(d, mark) = 0 then raise exception 'cleanup changed; not patched'; end if;
  execute replace(d, mark, $new$-- abandoned
  delete from rooms r
   where exists (select 1 from players p where p.room_id = r.id and p.away_since < now() - interval '5 seconds'
                   and p.token_hash not in (select token_hash from private.bots))
     and not exists (select 1 from players p where p.room_id = r.id and p.away_since is null
                   and p.token_hash not in (select token_hash from private.bots));

  $new$ || mark);
end $fix$;

do $$ begin if not private.flag('bots') then perform private.remove_bots(); end if; end $$;

-- ۳) دسته‌بندی حذف شد؛ همه‌ی کلمه‌ها یک فهرست‌اند
update public.words set category = null where category is not null;
update public.rooms set categories = '{}';

create or replace function public.admin_words(p_action text default 'list', p_word text default null)
returns jsonb language plpgsql security definer set search_path = public, private as $$
declare v text := btrim(coalesce(p_word, ''));
begin
  if p_action = 'add' and char_length(v) between 2 and 30 then
    insert into words (word) values (v) on conflict do nothing;
  elsif p_action = 'delete' then
    delete from words where word = v;
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('word', w.word,
      'bot', exists (select 1 from bot_labels l where l.word = w.word)) order by w.id desc) from words w), '[]');
end $$;
revoke all on function public.admin_words(text, text) from public, anon, authenticated;
grant execute on function public.admin_words(text, text) to service_role;
