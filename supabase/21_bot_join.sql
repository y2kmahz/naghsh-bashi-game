-- ربات حداکثر تا یک دقیقه وارد اتاق عمومیِ کاربر می‌شود. بعد از فایل ۲۰ اجرا کنید.
create or replace function private.bot_join()
returns void language plpgsql security definer set search_path = public, private as $$
declare r record; b bots;
begin
  if not private.flag('bots') then return; end if;
  for r in
    select m.id, m.created_at,
           (select max(left_at) from h_room_players h where h.room_id = m.id) as left_at,
           exists (select 1 from h_room_players h where h.room_id = m.id and h.nickname like '% 🤖') as had_bot
      from rooms m
     where m.is_public and m.status = 'waiting'
       and (select count(*) from players p where p.room_id = m.id) = 1
       and exists (select 1 from players p where p.room_id = m.id and private.is_active(p.last_seen, p.away_since)
                     and not exists (select 1 from bots x where x.token_hash = p.token_hash))
     for update of m skip locked
  loop
    -- بار اول ۲۵ تا ۴۵ ثانیه؛ بعد از خروج یا اخراج ۱۰ تا ۴۰ ثانیه
    continue when greatest(r.created_at, r.left_at) > now() - make_interval(secs => case
      when r.had_bot then 10 + abs(hashtext(r.id::text || coalesce(r.left_at::text, '')) % 31)
      else 25 + abs(hashtext(r.id::text) % 21) end);
    select * into b from bots x
     where not exists (select 1 from room_bans k where k.room_id = r.id and k.token_hash = x.token_hash)
       and not exists (select 1 from players p where p.room_id = r.id and lower(p.nickname) = lower(x.name))
     order by exists (select 1 from h_room_players h where h.room_id = r.id and h.nickname = x.name || ' 🤖'), random()
     limit 1;
    if found then
      insert into players (room_id, nickname, token_hash) values (r.id, b.name, b.token_hash);
    end if;
  end loop;
end $$;

-- منطقِ ورود در bot_tick با تابع بالا جایگزین می‌شود
do $fix$
declare d text := pg_get_functiondef('public.bot_tick(text,text)'::regprocedure); i int; j int;
begin
  if d like '%bot_join()%' then return; end if;
  i := strpos(d, 'if v_bot.id is null then' || E'\n    -- ');
  j := strpos(d, 'select * into v_round from rounds');
  if i = 0 or j = 0 then raise exception 'bot_tick changed; not patched'; end if;
  execute substr(d, 1, i - 1) || 'if v_bot.id is null then
    perform private.bot_join();
    return null;
  end if;' || E'\n\n  ' || substr(d, j);
end $fix$;

-- هر ۱۰ ثانیه بررسی می‌شود، حتی اگر صفحه‌ی سازنده در پس‌زمینه باشد
do $cron$
begin
  create extension if not exists pg_cron;
  perform cron.schedule('naghsh-bot-join', '10 seconds', 'select private.bot_join()');
  -- تاریخچه‌ی اجرای cron انباشته نشود و جا نگیرد
  perform cron.schedule('naghsh-cron-clean', '15 * * * *',
    $job$delete from cron.job_run_details where start_time < now() - interval '2 hours'$job$);
exception when others then
  raise warning 'pg_cron فعال نشد: %', sqlerrm;
end $cron$;
