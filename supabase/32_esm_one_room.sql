-- یک اتاق عمومی ربات و یک اتاق خصوصی نمایشی؛ نمایش ربات‌ها در پنل. بعد از فایل ۳۱ اجرا کنید (اجرای دوباره بی‌خطر است).
do $fix$
declare d text;
begin
  d := pg_get_functiondef('private.ef_bot_rooms()'::regprocedure);
  execute regexp_replace(d, 'target int := [^;]*;', 'target int := 1;');
  d := pg_get_functiondef('private.ef_fake_rooms()'::regprocedure);
  execute regexp_replace(d, 'generate_series\(1, [^;]*?\) i', 'generate_series(1, 1) i');
  d := pg_get_functiondef('private.ef_public(jsonb)'::regprocedure);
  execute replace(d, '- ''fill_key'')', '- ''fill_key'' - ''born'')');

  d := pg_get_functiondef('public.admin_ef(text,integer,text)'::regprocedure);
  if d not like '%''rooms''%' then
    execute replace(d, '''games'', coalesce(', $new$'rooms', coalesce((select jsonb_agg(jsonb_build_object('code', r.code, 'name', r.name,
        'players', (select coalesce(jsonb_agg(jsonb_build_object('n', p.value->>'n', 'bot', p.value ? 'bot')), '[]') from jsonb_each(r.s->'players') p)))
      from ef_rooms r), '[]'), 'games', coalesce($new$);
  end if;
end $fix$;
delete from private.ef_rooms where s ? 'born' and not exists (select 1 from jsonb_each(s->'players') where not value ? 'bot');
