-- طرح‌های خود ادمین برای هر کلمه، و وضعیت کلمه‌ها. بعد از فایل ۴۲ اجرا کنید (اجرای دوباره بی‌خطر است).
create table if not exists private.bot_own_art (word text, slot int check (slot between 1 and 5), art text not null, primary key (word, slot));

-- اگر طرح ادمین یا نقاشی تأییدشده باشد فقط از همان‌ها؛ وگرنه طرح آماده
create or replace function private.rebuild_art(p_word text)
returns void language plpgsql security definer set search_path = private as $$
declare extra text;
begin
  select string_agg(art, '|') into extra from (
    select art from bot_own_art where word = p_word union all select art from bot_human_art where word = p_word) x;
  update bot_art set base = art where word = p_word and base is null;
  if not exists (select 1 from bot_art where word = p_word) then
    if extra is not null then insert into bot_art (word, art, base) values (p_word, extra, ''); end if;
  elsif extra is null and exists (select 1 from bot_art where word = p_word and base = '') then
    delete from bot_art where word = p_word;
  else
    update bot_art set art = coalesce(extra, base) where word = p_word;
  end if;
end $$;
select private.rebuild_art(word) from (select distinct word from private.bot_human_art) w;

create or replace function public.admin_draw(p_action text, p_word text, p_slot int default null, p_art text default null, p_vec text default null)
returns jsonb language plpgsql security definer set search_path = public, private as $$
declare key uuid := md5('own:' || p_word || ':' || coalesce(p_slot, 0))::uuid;
begin
  if p_action = 'save' then
    if p_art !~ '^[a-z0-9:; ]+$' or char_length(p_art) > 3600 or char_length(coalesce(p_vec, '')) not between 100 and 1000 then raise 'bad'; end if;
    insert into bot_own_art values (p_word, p_slot, p_art) on conflict (word, slot) do update set art = excluded.art;
    insert into bot_examples (round_id, word, vec) values (key, p_word, p_vec)
      on conflict (round_id) do update set vec = excluded.vec, off = false;
    -- کلمه‌ی کنارگذاشته‌شده با آموزش دیدن به بازی برمی‌گردد
    insert into words (word) select word from hidden_words where word = p_word on conflict do nothing;
    delete from hidden_words where word = p_word;
  elsif p_action = 'delete' then
    delete from bot_own_art where word = p_word and slot = p_slot;
    delete from bot_examples where round_id = key;
  end if;
  if p_action <> 'get' then perform private.rebuild_art(p_word); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('slot', slot, 'art', art) order by slot) from bot_own_art where word = p_word), '[]');
end $$;
revoke all on function public.admin_draw(text, text, int, text, text) from public, anon, authenticated;
grant execute on function public.admin_draw(text, text, int, text, text) to service_role;

create or replace function public.admin_words(p_action text default 'list', p_word text default null)
returns jsonb language plpgsql security definer set search_path = public, private as $$
declare v text := btrim(coalesce(p_word, ''));
begin
  if p_action = 'add' and char_length(v) between 2 and 30 then
    insert into words (word) values (v) on conflict do nothing;
    delete from hidden_words where word = v;
    -- اگر مدل این چیز را از قبل بشناسد، همان لحظه تشخیص می‌دهد
    insert into bot_labels (label, word) select label, word from bot_say s where s.word = v
      and not exists (select 1 from bot_labels l where l.label = s.label and l.word = v) on conflict do nothing;
  elsif p_action = 'delete' then
    delete from words where word = v;
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('word', w.word, 'hidden', w.hidden,
      'draw', exists (select 1 from bot_art a where a.word = w.word),
      'see', exists (select 1 from bot_labels l where l.word = w.word) or exists (select 1 from bot_say s where s.word = w.word)
             or exists (select 1 from bot_examples e where e.word = w.word and not e.off),
      'own', (select count(*) from bot_own_art o where o.word = w.word)) order by w.hidden, w.word)
    from (select word, false hidden from words union all
          select word, true from hidden_words h where not exists (select 1 from words x where x.word = h.word)) w), '[]');
end $$;
