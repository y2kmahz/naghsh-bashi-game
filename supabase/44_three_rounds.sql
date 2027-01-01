-- اتاق‌های عمومی ربات سه دوره‌ای. بعد از فایل ۴۳ اجرا کنید (اجرای دوباره بی‌خطر است).
do $fix$
declare f regprocedure; d text; done boolean := false;
begin
  foreach f in array array['public.bot_tick(text,text)'::regprocedure, 'public.open_demo_room(text,text)'::regprocedure] loop
    d := pg_get_functiondef(f);
    if d ~ 'start_game\([^;]*, 3\)' then done := true; end if;
    if d ~ 'start_game\([^;]*, 2\)' then
      execute regexp_replace(d, '(start_game\([^;]*), 2\)', '\1, 3)', 'g');
      done := true;
    end if;
  end loop;
  if not done then raise exception 'start_game not found; not patched'; end if;
end $fix$;
