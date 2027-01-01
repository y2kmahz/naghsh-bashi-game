-- پیام حمایت و تنظیم زمانش. بعد از فایل ۴۱ اجرا کنید (اجرای دوباره بی‌خطر است).
create table if not exists private.support_notice (id boolean primary key default true check (id), enabled boolean not null default true, minutes int not null default 10);
insert into private.support_notice default values on conflict do nothing;

create or replace function public.support_notice()
returns jsonb language sql stable security definer set search_path = private as $$
  select jsonb_build_object('on', enabled, 'minutes', minutes) from support_notice;
$$;
revoke all on function public.support_notice() from public;
grant execute on function public.support_notice() to anon, authenticated;

create or replace function public.admin_support(p_on boolean default null, p_minutes int default null)
returns jsonb language plpgsql security definer set search_path = public, private as $$
begin
  update private.support_notice set enabled = coalesce(p_on, enabled),
    minutes = least(greatest(coalesce(p_minutes, minutes), 1), 240) where id;
  return public.support_notice();
end $$;
revoke all on function public.admin_support(boolean, int) from public, anon, authenticated;
grant execute on function public.admin_support(boolean, int) to service_role;
