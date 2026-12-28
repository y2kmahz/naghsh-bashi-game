-- حدس طبیعی‌تر ربات و چند مدل جوراب. بعد از فایل ۲۴ اجرا کنید (اجرای دوباره بی‌خطر است).
-- اسم فارسی چیزهایی که مدل می‌بیند ولی جزو کلمه‌های بازی نیستند
create table if not exists private.bot_say (label text primary key, word text not null);
insert into private.bot_say values
('pond','برکه'),
('ear','گوش'),
('bush','بوته'),
('pliers','انبردست'),
('baseball','توپ بیسبال'),
('feather','پر'),
('leaf','برگ'),
('lollipop','آبنبات چوبی'),
('angel','فرشته'),
('underwear','شورت'),
('cruise_ship','کشتی'),
('blueberry','بلوبری'),
('face','صورت'),
('hockey_stick','چوب هاکی'),
('campfire','آتیش'),
('asparagus','مارچوبه'),
('skateboard','اسکیت‌برد'),
('skull','جمجمه'),
('paint_can','سطل رنگ'),
('hockey_puck','توپ هاکی'),
('steak','استیک'),
('house_plant','گلدون'),
('sleeping_bag','کیسه خواب'),
('bench','نیمکت'),
('arm','دست'),
('crayon','مداد شمعی'),
('fan','پنکه'),
('shovel','بیل'),
('leg','پا'),
('harp','چنگ'),
('rake','شن‌کش'),
('megaphone','بلندگو'),
('knee','زانو'),
('paintbrush','قلمو'),
('nose','دماغ'),
('square','مربع'),
('octagon','هشت ضلعی'),
('screwdriver','پیچ‌گوشتی'),
('rollerskates','اسکیت'),
('wine_bottle','بطری'),
('yoga','یوگا'),
('finger','انگشت'),
('line','خط'),
('stitches','بخیه'),
('snorkel','غواصی'),
('bowtie','پاپیون'),
('tooth','دندون'),
('snail','حلزون'),
('foot','پا'),
('dresser','کمد'),
('map','نقشه'),
('hedgehog','جوجه تیغی'),
('matches','کبریت'),
('beard','ریش'),
('crocodile','تمساح'),
('bathtub','وان'),
('knife','چاقو'),
('boomerang','بومرنگ'),
('chandelier','لوستر'),
('jail','زندان'),
('stethoscope','گوشی پزشکی'),
('frying_pan','ماهیتابه'),
('binoculars','دوربین شکاری'),
('lantern','فانوس'),
('clarinet','نی'),
('palm_tree','نخل'),
('aircraft_carrier','ناو'),
('eraser','پاک‌کن'),
('sink','سینک'),
('circle','دایره'),
('stereo','ضبط'),
('mouth','دهن'),
('hot_dog','هات‌داگ'),
('bottlecap','در بطری'),
('The_Great_Wall_of_China','دیوار چین'),
('The_Mona_Lisa','مونالیزا'),
('smiley_face','شکلک'),
('ceiling_fan','پنکه سقفی'),
('lobster','خرچنگ'),
('moustache','سبیل'),
('garden','باغچه'),
('postcard','کارت پستال'),
('blackberry','توت'),
('golf_club','چوب گلف'),
('wine_glass','لیوان'),
('lighter','فندک'),
('bandage','چسب زخم'),
('drill','دریل'),
('raccoon','راکون'),
('squiggle','خط خطی'),
('calendar','تقویم'),
('trombone','ترومبون'),
('church','کلیسا'),
('spreadsheet','جدول'),
('pear','گلابی'),
('roller_coaster','ترن هوایی'),
('parachute','چتر نجات'),
('remote_control','کنترل'),
('compass','قطب‌نما'),
('string_bean','لوبیا سبز'),
('syringe','سرنگ'),
('flying_saucer','بشقاب پرنده'),
('eye','چشم'),
('floor_lamp','آباژور'),
('toilet','توالت'),
('toaster','توستر'),
('stop_sign','تابلو ایست'),
('diving_board','تخته شیرجه'),
('scorpion','عقرب'),
('headphones','هدفون'),
('paper_clip','گیره کاغذ'),
('envelope','پاکت نامه'),
('hourglass','ساعت شنی'),
('broccoli','بروکلی'),
('radio','رادیو'),
('toothpaste','خمیردندون'),
('picture_frame','قاب عکس'),
('lipstick','رژ لب'),
('brain','مغز'),
('power_outlet','پریز'),
('triangle','مثلث'),
('dragon','اژدها'),
('bulldozer','بولدوزر'),
('cannon','توپ جنگی'),
('zebra','گورخر'),
('animal_migration','کوچ پرنده‌ها'),
('camouflage','استتار'),
('elbow','آرنج'),
('windmill','آسیاب بادی'),
('rifle','تفنگ'),
('hexagon','شیش ضلعی'),
('anvil','سندان'),
('sword','شمشیر'),
('peanut','بادوم زمینی'),
('axe','تبر'),
('baseball_bat','چوب بیسبال'),
('zigzag','زیگزاگ'),
('garden_hose','شلنگ'),
('pillow','بالش'),
('stairs','پله'),
('cooler','یخدون'),
('fireplace','شومینه'),
('mailbox','صندوق پست'),
('hot_tub','جکوزی'),
('teddy-bear','خرس عروسکی'),
('dishwasher','ظرفشویی'),
('peas','نخود فرنگی'),
('keyboard','کیبورد'),
('microwave','مایکروویو'),
('wheel','چرخ'),
('fire_hydrant','شیر آتش‌نشانی'),
('saxophone','ساکسیفون'),
('passport','پاسپورت'),
('diamond','الماس'),
('goatee','ریش بزی'),
('fence','نرده'),
('mermaid','پری دریایی'),
('microphone','میکروفون'),
('toe','انگشت پا'),
('hand','دست'),
('streetlight','تیر چراغ برق'),
('firetruck','ماشین آتش‌نشانی')
on conflict (label) do update set word = excluded.word;

insert into private.bot_art (word, art) values ('جوراب', 'l 38 10 62 10 62 55 82 68 84 80 72 88 40 70 38 60 38 10;l 38 20 62 20|l:b 34 12 58 12 56 52 30 72 18 74 16 86 34 90 66 70 70 58 58 12;l:r 36 24 60 24;l:r 37 32 61 32|l 42 8 66 8 66 62 62 78 48 88 30 86 24 76 30 68 42 62 42 8;l:g 24 76 36 84;l:g 55 62 66 66')
on conflict (word) do update set art = excluded.art;

create or replace function private.bot_see_guess(p_code text, p_token text, p_round uuid, p_bot uuid)
returns void language plpgsql security definer set search_path = public, private as $$
declare
  r rounds; i bot_ink; v_seed int; v_guess text; v_said int; v_last timestamptz;
  v_fill text[] := array['هممم...', 'اممم', 'چیه این 😅', 'سخته', 'وایسا'];
begin
  select * into r from rounds where id = p_round;
  select count(*), max(created_at) into v_said, v_last from guesses where round_id = r.id and player_id = p_bot;
  v_seed := abs(hashtext(r.id::text) % 1000);
  if extract(epoch from now() - r.started_at) < 7 + v_seed % 4
     or v_last > now() - make_interval(secs => 4 + v_seed % 3) then return; end if;
  select * into i from bot_ink where round_id = r.id;

  -- جواب درست فقط وقتی اولین برداشتِ مطمئنِ مدل همان باشد؛ کم‌بودن زمان اثری ندارد
  if exists (select 1 from bot_labels where label = i.seen[1] and word = r.word) then
    perform public.submit_guess(p_code, p_token, r.word);
    return;
  end if;
  if coalesce(i.ink, 0) < 150 then return; end if;

  -- هر چیزی که الان می‌بیند می‌گوید؛ سقف تعداد ندارد
  select g.word into v_guess
    from unnest(i.seen[1:4]) with ordinality s(label, n)
   cross join lateral (select coalesce(
     (select l.word from bot_labels l join words w on w.word = l.word
       where l.label = s.label order by md5(l.word || r.id::text) limit 1),
     (select b.word from bot_say b where b.label = s.label)) as word) g
   where g.word is not null and g.word <> r.word
     and not exists (select 1 from bot_labels l where l.label = s.label and l.word = r.word)
     and not exists (select 1 from guesses x where x.round_id = r.id and x.player_id = p_bot
                      and x.content = g.word and x.created_at > now() - interval '30 seconds')
   order by s.n limit 1;
  if v_guess is not null then
    perform public.submit_guess(p_code, p_token, v_guess);
  elsif v_said = 0 then
    perform public.submit_guess(p_code, p_token, v_fill[1 + v_seed % 5]);
  end if;
end $$;
