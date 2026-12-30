-- آموزش فقط از نقاشی آدم‌ها، و فیلتر «فقط کاربرای واقعی». بعد از فایل ۳۹ اجرا کنید (اجرای دوباره بی‌خطر است).
create or replace function private.is_bot_painter(p_player uuid)
returns boolean language sql stable security definer set search_path = private as $$
  select exists (select 1 from h_players h join bots b on b.token_hash = h.token_hash where h.id = p_player)
      or exists (select 1 from h_players h where h.id = p_player and h.nickname like '%🤖%')
      or exists (select 1 from h_room_players a where a.player_id = p_player and a.nickname like '%🤖%');
$$;

do $fix$
declare
  d text := pg_get_functiondef('public.admin_train(text,uuid,text)'::regprocedure);
  mark text := 'order by case when p_status = ''size''';
begin
  if d not like '%is_bot_painter%' then
    d := regexp_replace(d, 'not exists \(select 1 from h_players h join bots b on b\.token_hash = h\.token_hash where h\.id = r\.painter_id\)',
                        'not private.is_bot_painter(r.painter_id)');
    d := regexp_replace(d, 'from h_rounds r join h_players h on h\.id = r\.painter_id\s+join bots b on b\.token_hash = h\.token_hash',
                        'from h_rounds r where private.is_bot_painter(r.painter_id)');
    if d not like '%is_bot_painter%' then raise exception 'admin_train changed; not patched'; end if;
    execute d;
  end if;

  d := pg_get_functiondef('public.admin_data(text,uuid,text,text,date,date,integer)'::regprocedure);
  if d not like '%is_bot_painter%' then
    if strpos(d, mark) = 0 then raise exception 'admin_data changed; not patched'; end if;
    execute replace(d, mark, 'and (p_status <> ''human'' or not private.is_bot_painter(r.painter_id))
       ' || mark);
  end if;
end $fix$;

-- اگر قبلاً چیزی از نقاشی ربات یاد گرفته شده، پاک می‌شود
delete from private.bot_examples e using private.h_rounds r
 where r.id = e.round_id and private.is_bot_painter(r.painter_id);
