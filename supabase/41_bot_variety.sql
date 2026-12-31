-- تنوع نقاشی ربات: طرح‌های تازه و کشیدن از روی نقاشی کاربرها. بعد از فایل ۴۰ اجرا کنید (اجرای دوباره بی‌خطر است).
alter table private.bot_art add column if not exists base text;  -- طرح‌های اصلی، بدون نقاشی کاربرها
create table if not exists private.bot_human_art (round_id uuid primary key, word text not null, art text not null);

create or replace function private.rebuild_art(p_word text)
returns void language plpgsql security definer set search_path = private as $$
declare extra text;
begin
  select string_agg(art, '|' order by round_id) into extra from bot_human_art where word = p_word;
  update bot_art set base = art where word = p_word and base is null;
  if not exists (select 1 from bot_art where word = p_word) then
    if extra is not null then insert into bot_art (word, art, base) values (p_word, extra, ''); end if;
  elsif extra is null and exists (select 1 from bot_art where word = p_word and base = '') then
    delete from bot_art where word = p_word;
  else
    update bot_art set art = concat_ws('|', nullif(base, ''), extra) where word = p_word;
  end if;
end $$;

create or replace function public.admin_art(p_action text default 'list', p_round uuid default null, p_art text default null)
returns jsonb language plpgsql security definer set search_path = private as $$
declare w text;
begin
  if p_action = 'add' and p_art ~ '^[a-z0-9:; ]+$' and char_length(p_art) between 5 and 3600 then
    insert into bot_human_art select r.id, r.word, p_art from h_rounds r
     where r.id = p_round and r.word is not null and not private.is_bot_painter(r.painter_id)
    on conflict (round_id) do update set art = excluded.art returning word into w;
  elsif p_action = 'remove' then
    delete from bot_human_art where round_id = p_round returning word into w;
  end if;
  if w is not null then perform private.rebuild_art(w); end if;
  return coalesce((select jsonb_agg(round_id) from bot_human_art), '[]');
end $$;
revoke all on function public.admin_art(text, uuid, text) from public, anon, authenticated;
grant execute on function public.admin_art(text, uuid, text) to service_role;

-- دو طرح کاملاً متفاوت دیگر برای توت‌فرنگی (گرد و خال‌دار، و دوتایی)
update private.bot_art set base = coalesce(base, art) || '|e:r 50 60 28 30;l:g 30 34 42 28 50 36 58 28 70 34;l:g 50 30 58 14;e 40 54 2 3;e 56 50 2 3;e 62 68 2 3;e 46 72 2 3|l:r 30 40 14 46 12 62 30 84 46 62 44 44 30 40;l:r 70 30 54 36 52 52 68 76 86 52 86 36 70 30;l:g 22 38 30 30 38 38;l:g 62 28 70 20 78 28;l:g 30 30 46 10 70 20'
 where word = 'توت‌فرنگی' and coalesce(base, art) not like '%e:r 50 60 28 30%';
select private.rebuild_art('توت‌فرنگی');
