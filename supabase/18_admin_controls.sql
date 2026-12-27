-- کلیدهای روشن/خاموشِ ربات و اتاق‌های نمایشی + آمار کاربران بدون ربات. بعد از فایل ۱۷ اجرا کنید.
create table if not exists private.settings (key text primary key, enabled boolean not null);
insert into private.settings values ('bots', true), ('private_demo', true) on conflict do nothing;

create or replace function private.flag(p_key text)
returns boolean language sql stable security definer set search_path = private as $$
  select coalesce((select enabled from settings where key = p_key), true);
$$;

create or replace function public.demo_flags()
returns jsonb language sql stable security definer set search_path = private as $$
  select jsonb_build_object('bots', private.flag('bots'), 'private_demo', private.flag('private_demo'));
$$;
grant execute on function public.demo_flags() to anon, authenticated, service_role;

create or replace function public.admin_set(p_key text, p_on boolean)
returns void language sql security definer set search_path = private as $$
  update settings set enabled = p_on where key = p_key;
$$;
revoke all on function public.admin_set(text, boolean) from public, anon, authenticated;
grant execute on function public.admin_set(text, boolean) to service_role;

do $fix$
declare d text;
begin
  -- ربات خاموش: ربات تازه نمی‌آید؛ رباتِ داخل بازی تا آخر دست می‌ماند و بعد می‌رود
  d := pg_get_functiondef('public.bot_tick(text,text)'::regprocedure);
  if d not like '%flag(''bots'')%' then
    execute replace(d, 'if v_bot.id is null then', $$if not private.flag('bots') then
    if v_bot.id is null then return null; end if;
    if v_room.status = 'waiting' then delete from players where id = v_bot.id; return null; end if;
  end if;

  if v_bot.id is null then$$);
  end if;

  d := pg_get_functiondef('public.open_demo_room(text,text)'::regprocedure);
  if d not like '%flag(''bots'')%' then
    execute replace(d, 'if p_code !~', 'if not private.flag(''bots'') then return false; end if;
  if p_code !~');
  end if;

  d := pg_get_functiondef('public.admin_data(text,uuid,text,text,date,date,int)'::regprocedure);
  if d not like '%''users''%' then
    d := replace(d, 'from h_players),', 'from h_players where token_hash not in (select token_hash from bots)),');
    d := replace(d, 'from players where private.is_active', 'from players where token_hash not in (select token_hash from bots) and private.is_active');
    d := replace(d, '''active_24h'', (select count(*) from h_players where',
                    '''active_24h'', (select count(*) from (select * from h_players where token_hash not in (select token_hash from bots)) h_players where');
    d := replace(d, '''chart'', (select', '''users'', (select coalesce(jsonb_agg(jsonb_build_object(''date'', d, ''count'', n) order by d), ''[]'') from (
                  select (first_seen at time zone ''Asia/Tehran'')::date d, count(*) n from h_players
                   where token_hash not in (select token_hash from bots) group by 1) u),
      ''chart'', (select');
    execute d;
  end if;
end $fix$;
