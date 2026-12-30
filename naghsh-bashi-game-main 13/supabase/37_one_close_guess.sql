-- ربات بعد از حتی یک حدس نزدیک، جواب درست را می‌نویسد. بعد از فایل ۳۶ اجرا کنید (اجرای دوباره بی‌خطر است).
do $fix$
declare d text := pg_get_functiondef('private.bot_see_guess(text,text,uuid,uuid)'::regprocedure);
begin
  if d like '%>= 1 /*close*/%' then return; end if;
  if strpos(d, '>= 4 + v_seed % 2') = 0 then raise exception 'bot_see_guess changed; not patched'; end if;
  execute replace(d, '>= 4 + v_seed % 2', '>= 1 /*close*/');
end $fix$;
