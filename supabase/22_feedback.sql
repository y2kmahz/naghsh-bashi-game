-- صندوق انتقادها و پیشنهادها + اخراج یعنی دیگر رباتی نیاید. بعد از فایل ۲۱ اجرا کنید.
create table if not exists private.feedback (
  id uuid primary key default gen_random_uuid(), token_hash text not null, nickname text not null,
  message text not null, created_at timestamptz not null default now(), reply text, replied_at timestamptz);
create index if not exists feedback_token on private.feedback(token_hash);

create or replace function public.send_feedback(p_token text, p_nick text, p_message text)
returns jsonb language plpgsql security definer set search_path = public, private as $$
declare
  v_nick text := left(btrim(coalesce(p_nick, '')), 16);
  v_msg text := btrim(coalesce(p_message, ''));
begin
  if char_length(coalesce(p_token, '')) < 24 or char_length(v_nick) < 2 or char_length(v_msg) not between 2 and 1000 then
    return jsonb_build_object('ok', false, 'reason', 'invalid');
  end if;
  -- محدودیت برای هر دستگاه و برای کل سایت
  if (select count(*) from feedback where token_hash = private.hash_token(p_token) and created_at > now() - interval '10 minutes') >= 3
     or (select count(*) from feedback where created_at > now() - interval '1 hour') >= 100 then
    return jsonb_build_object('ok', false, 'reason', 'too_fast');
  end if;
  insert into feedback (token_hash, nickname, message) values (private.hash_token(p_token), v_nick, v_msg);
  return jsonb_build_object('ok', true);
end $$;

-- هر دستگاه فقط پیام‌ها و جواب‌های خودش را می‌بیند
create or replace function public.my_feedback(p_token text)
returns jsonb language sql stable security definer set search_path = private as $$
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc), '[]') from (
    select id, message, created_at, reply, replied_at from feedback
     where token_hash = private.hash_token(p_token) order by created_at desc limit 20) x;
$$;
revoke all on function public.send_feedback(text, text, text), public.my_feedback(text) from public;
grant execute on function public.send_feedback(text, text, text), public.my_feedback(text) to anon, authenticated;

create or replace function public.admin_feedback(p_id uuid default null, p_reply text default null, p_delete boolean default false)
returns jsonb language plpgsql security definer set search_path = private as $$
begin
  if p_id is not null and p_delete then
    delete from feedback where id = p_id;
  elsif p_id is not null then
    update feedback set reply = nullif(left(btrim(p_reply), 1000), ''), replied_at = now() where id = p_id;
  end if;
  return (select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc), '[]') from (
    select id, nickname, message, created_at, reply, replied_at from feedback order by created_at desc limit 200) x);
end $$;
revoke all on function public.admin_feedback(uuid, text, boolean) from public, anon, authenticated;
grant execute on function public.admin_feedback(uuid, text, boolean) to service_role;

-- اتاقی که ربات از آن اخراج شده، دیگر ربات نمی‌گیرد
do $fix$
declare d text := pg_get_functiondef('private.bot_join()'::regprocedure);
begin
  if d not like '%room_bans k join bots%' then
    execute replace(d, 'where m.is_public and m.status = ''waiting''', 'where m.is_public and m.status = ''waiting''
       -- اخراج شده
       and not exists (select 1 from room_bans k join bots x using (token_hash) where k.room_id = m.id)');
  end if;
end $fix$;
