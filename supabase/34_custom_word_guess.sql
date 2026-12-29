-- ربات کلمه‌ی دلخواه را هم، اگر مدل آن چیز را بشناسد، حدس بزند. بعد از فایل ۳۳ اجرا کنید (اجرای دوباره بی‌خطر است).
do $fix$
declare d text := pg_get_functiondef('private.bot_see_guess(text,text,uuid,uuid)'::regprocedure);
  mark text := 'if exists (select 1 from bot_labels where label = i.seen[1] and word = r.word) then';
begin
  if d like '%emoji_norm%' then return; end if;
  if strpos(d, mark) = 0 then raise exception 'bot_see_guess changed; not patched'; end if;
  execute replace(d, mark, 'if exists (select 1 from (select label, word from bot_labels union all select label, word from bot_say) k
      where k.label = i.seen[1] and private.emoji_norm(k.word) = private.emoji_norm(r.word)) then');
end $fix$;
