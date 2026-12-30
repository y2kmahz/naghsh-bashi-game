-- مکث تایپ ربات نقاشی و وضعیت «قبول شد» در پنل. بعد از فایل ۳۲ اجرا کنید (اجرای دوباره بی‌خطر است).
do $fix$
declare d text;
begin
  d := pg_get_functiondef('private.bot_see_guess(text,text,uuid,uuid)'::regprocedure);
  if d not like '%char_length(r.word)%' then
    if strpos(d, 'perform public.submit_guess(p_code, p_token, r.word);') = 0
       or strpos(d, 'perform public.submit_guess(p_code, p_token, v_guess);') = 0 then
      raise exception 'bot_see_guess changed; not patched';
    end if;
    -- هرچه جواب طولانی‌تر، مکث بیشتر
    d := replace(d, 'perform public.submit_guess(p_code, p_token, r.word);',
      'if coalesce(v_last, r.started_at) < now() - make_interval(secs => 3 + char_length(r.word) * 0.5) then perform public.submit_guess(p_code, p_token, r.word); end if;');
    d := replace(d, 'perform public.submit_guess(p_code, p_token, v_guess);',
      'if coalesce(v_last, r.started_at) < now() - make_interval(secs => 3 + char_length(v_guess) * 0.5) then perform public.submit_guess(p_code, p_token, v_guess); end if;');
    execute d;
  end if;

  d := pg_get_functiondef('public.admin_ef(text,integer,text)'::regprocedure);
  if d not like '%''accepted''%' then
    execute replace(d, '''games'', coalesce(', $new$'accepted', coalesce((select jsonb_agg(distinct a.i || ':' || a.w)
        from (select * from ef_history order by id desc limit 50) h,
             jsonb_array_elements(h.result) p,
             lateral (select (o.n - 1)::int i, o.w from jsonb_array_elements_text(p->'a') with ordinality o(w, n)) a
        join ef_words d on d.cat = a.i and d.word = private.emoji_norm(a.w)), '[]'), 'games', coalesce($new$);
  end if;
end $fix$;
