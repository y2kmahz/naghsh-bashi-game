-- بازی تک‌نفره‌ی «حدس ایموجی». بعد از فایل ۲۲ اجرا کنید (اجرای دوباره بی‌خطر است).
create table if not exists private.emoji_puzzles (
  id uuid primary key default gen_random_uuid(), position int not null,
  emojis text not null, answers text[] not null, hint text,
  deleted boolean not null default false);  -- حذف نرم تا امتیاز کسی کم نشود
create table if not exists private.emoji_players (
  token_hash text primary key, nickname text not null, solved int not null default 0,
  reached_at timestamptz not null default now(), last_try timestamptz);
create table if not exists private.emoji_solved (
  token_hash text not null references private.emoji_players on delete cascade,
  puzzle_id uuid not null references private.emoji_puzzles,
  primary key (token_hash, puzzle_id));

-- متن سؤال هر مرحله
alter table private.emoji_puzzles add column if not exists question text not null default 'این چیه؟';

create or replace function private.emoji_norm(t text) returns text language sql immutable as $$
  select regexp_replace(translate(lower(coalesce(t, '')),
    'يكآأإةۀ۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', 'یکاااهه01234567890123456789'),
    '[\s\u200c\u200f\u0640\u064b-\u0654.,،؟?!_-]', '', 'g');
$$;

create or replace function public.emoji_state(p_token text)
returns jsonb language sql stable security definer set search_path = private, public as $$
  with me as (select private.hash_token(p_token) h),
  ranked as (select token_hash, nickname, solved,
    row_number() over (order by solved desc, reached_at) rank from emoji_players where solved > 0)
  select jsonb_build_object(
    'solved', coalesce((select solved from emoji_players, me where token_hash = h), 0),
    'puzzle', (select jsonb_build_object('id', p.id, 'emojis', p.emojis, 'hint', p.hint, 'question', p.question)
       from emoji_puzzles p, me where not p.deleted
        and not exists (select 1 from emoji_solved s where s.token_hash = h and s.puzzle_id = p.id)
       order by p.position limit 1),
    'top', coalesce((select jsonb_agg(jsonb_build_object('rank', rank, 'nickname', nickname,
         'solved', solved, 'me', token_hash = h) order by rank)
       from ranked, me where rank <= 20 or token_hash = h), '[]'));
$$;

create or replace function public.emoji_guess(p_token text, p_nick text, p_puzzle uuid, p_answer text)
returns jsonb language plpgsql security definer set search_path = private, public as $$
declare
  h text := private.hash_token(p_token);
  nick text := btrim(coalesce(p_nick, ''));
  pl emoji_players;
begin
  if char_length(coalesce(p_token, '')) < 24 or char_length(nick) not between 2 and 16 then
    return jsonb_build_object('result', 'invalid');
  end if;
  insert into emoji_players (token_hash, nickname) values (h, nick) on conflict do nothing;
  select * into pl from emoji_players where token_hash = h for update;
  if pl.last_try > now() - interval '1 second' then return jsonb_build_object('result', 'too_fast'); end if;
  update emoji_players set last_try = now(), nickname = nick where token_hash = h;
  -- فقط مرحله‌ی فعلی قابل حل است
  if p_puzzle is distinct from (public.emoji_state(p_token)->'puzzle'->>'id')::uuid then
    return jsonb_build_object('result', 'changed');
  end if;
  if not exists (select 1 from emoji_puzzles p, unnest(p.answers) a
                  where p.id = p_puzzle and private.emoji_norm(a) = private.emoji_norm(p_answer)) then
    return jsonb_build_object('result', 'wrong');
  end if;
  insert into emoji_solved values (h, p_puzzle);
  update emoji_players set solved = solved + 1, reached_at = now() where token_hash = h;
  return jsonb_build_object('result', 'correct');
end $$;
revoke all on function public.emoji_state(text), public.emoji_guess(text, text, uuid, text) from public;
grant execute on function public.emoji_state(text), public.emoji_guess(text, text, uuid, text) to anon, authenticated;

drop function if exists public.admin_emoji(text, uuid, text, text[], text);
create or replace function public.admin_emoji(p_action text default 'list', p_id uuid default null,
  p_emojis text default null, p_answers text[] default null, p_hint text default null, p_question text default null)
returns jsonb language plpgsql security definer set search_path = private as $$
declare a emoji_puzzles; b emoji_puzzles;
begin
  if p_action = 'save' then
    if btrim(coalesce(p_emojis, '')) = '' or coalesce(cardinality(p_answers), 0) = 0 then raise 'invalid'; end if;
    if p_id is null then
      insert into emoji_puzzles (position, emojis, answers, hint, question)
      select coalesce(max(position), 0) + 1, btrim(p_emojis), p_answers, nullif(btrim(p_hint), ''),
        coalesce(nullif(btrim(p_question), ''), 'این چیه؟') from emoji_puzzles;
    else
      update emoji_puzzles set emojis = btrim(p_emojis), answers = p_answers, hint = nullif(btrim(p_hint), ''),
        question = coalesce(nullif(btrim(p_question), ''), 'این چیه؟') where id = p_id;
    end if;
  elsif p_action = 'delete' then
    update emoji_puzzles set deleted = true where id = p_id;
  elsif p_action in ('up', 'down') then
    select * into a from emoji_puzzles where id = p_id and not deleted;
    select * into b from emoji_puzzles where not deleted
      and case when p_action = 'up' then position < a.position else position > a.position end
      order by case when p_action = 'up' then -position else position end limit 1;
    if b.id is not null then
      update emoji_puzzles set position = case when id = a.id then b.position else a.position end where id in (a.id, b.id);
    end if;
  elsif p_action = 'kick' then  -- حذف یک نفر از تابلو (مثلاً اسم نامناسب)
    delete from emoji_players where token_hash = (select token_hash from emoji_players
      where md5(token_hash) = replace(p_id::text, '-', ''));
  end if;
  return jsonb_build_object(
    'puzzles', coalesce((select jsonb_agg(to_jsonb(p) - 'deleted' order by position) from emoji_puzzles p where not deleted), '[]'),
    'players', coalesce((select jsonb_agg(x order by x.solved desc, x.reached_at) from (
      select md5(token_hash)::uuid id, nickname, solved, reached_at from emoji_players
       where solved > 0 order by solved desc, reached_at limit 100) x), '[]'));
end $$;
revoke all on function public.admin_emoji(text, uuid, text, text[], text, text) from public, anon, authenticated;
grant execute on function public.admin_emoji(text, uuid, text, text[], text, text) to service_role;

-- ۳۰ مرحله‌ی اولیه (فقط اگر جدول خالی است)
insert into private.emoji_puzzles (position, emojis, answers, hint)
select n, e, string_to_array(a, '|'), h from (values
(1,'☀️🌻','آفتابگردان|گل آفتابگردان','یک گل'),
(2,'🌧️🌈','رنگین کمان','تو آسمان'),
(3,'⭐🐟','ستاره دریایی','یک جانور'),
(4,'🐪🐄🐆','شترگاوپلنگ|زرافه','اسم قدیمی یک حیوان'),
(5,'🐘👃','خرطوم|خرطوم فیل','عضوی از بدن'),
(6,'❄️👨','آدم برفی','زمستانی'),
(7,'🍎🌳','درخت سیب','تو باغ'),
(8,'🐴💧','اسب آبی','یک حیوان'),
(9,'🐝🍯','عسل','خوردنی شیرین'),
(10,'🌙🍯','ماه عسل','بعد از عروسی'),
(11,'🦷🖌️','مسواک','هر شب'),
(12,'✈️🏢','فرودگاه','یک مکان'),
(13,'📚🏠','کتابخانه','یک مکان'),
(14,'🌍🫨','زلزله|زمین لرزه','حادثه‌ی طبیعی'),
(15,'🐫🐔','شترمرغ','پرنده'),
(16,'🐷🌵','جوجه تیغی|خارپشت','حیوان خاردار'),
(17,'👓☀️','عینک آفتابی','تابستانی'),
(18,'🌰🐿️','سنجاب','عاشق گردو'),
(19,'🍉🌙❄️','شب یلدا|یلدا','یک مناسبت'),
(20,'🔥🐟🌊','ماهی قرمز','سر سفره‌ی عید'),
(21,'🧊📦','یخچال','تو آشپزخانه'),
(22,'👨‍🚀🚀🌕','فضانورد','یک شغل'),
(23,'🚒🔥👨','آتش نشان|آتشنشان','یک شغل'),
(24,'🌊🏄','موج سواری','ورزش'),
(25,'⌚🏖️','ساعت شنی','زمان'),
(26,'🐍🪜','مار و پله|مارپله','یک بازی'),
(27,'🦇🧔','مرد خفاشی|بتمن','قهرمان'),
(28,'🌹💧','گلاب','خوشبو'),
(29,'🥚🍅🍳','املت','غذا'),
(30,'👑🐝','ملکه زنبور|ملکه','تو کندو')
) v(n, e, a, h) where not exists (select 1 from private.emoji_puzzles);

-- متن سؤالِ مرحله‌های اولیه
update private.emoji_puzzles set question = case hint
  when 'یک گل' then 'اسم این گل چیه؟'
  when 'یک جانور' then 'اسم این جانور چیه؟'
  when 'یک حیوان' then 'اسم این حیوان چیه؟'
  when 'حیوان خاردار' then 'اسم این حیوان چیه؟'
  when 'پرنده' then 'اسم این پرنده چیه؟'
  when 'یک مکان' then 'اینجا کجاست؟'
  when 'یک شغل' then 'این چه شغلیه؟'
  when 'یک مناسبت' then 'این چه مناسبتیه؟'
  when 'یک بازی' then 'اسم این بازی چیه؟'
  when 'غذا' then 'اسم این غذا چیه؟'
  else question end
 where not exists (select 1 from private.emoji_puzzles where question <> 'این چیه؟');
