-- ربات با دیدن نقاشی حدس می‌زند + حذف سه دسته‌ی ویژه + مدیریت دسته‌ها در ادمین. بعد از فایل ۲۳ اجرا کنید.
alter table private.bot_ink add column if not exists seen text[] not null default '{}';
create table if not exists private.bot_labels (label text, word text, primary key (label, word));
insert into private.bot_labels (label, word) values
('apple','سیب'),
('banana','موز'),
('watermelon','هندوانه'),
('grapes','انگور'),
('pineapple','آناناس'),
('strawberry','توت‌فرنگی'),
('carrot','هویج'),
('onion','پیاز'),
('mushroom','قارچ'),
('bread','نان'),
('pizza','پیتزا'),
('hamburger','همبرگر'),
('sandwich','ساندویچ'),
('ice_cream','بستنی'),
('popsicle','بستنی'),
('cake','کیک'),
('birthday_cake','کیک'),
('cookie','شیرینی'),
('cookie','کلوچه'),
('donut','شیرینی'),
('coffee_cup','قهوه'),
('coffee_cup','فنجان'),
('cup','فنجان'),
('mug','فنجان'),
('potato','سیب‌زمینی'),
('cat','گربه'),
('dog','سگ'),
('horse','اسب'),
('cow','گاو'),
('sheep','گوسفند'),
('duck','اردک'),
('fish','ماهی'),
('dolphin','دلفین'),
('whale','نهنگ'),
('shark','کوسه'),
('crab','خرچنگ'),
('sea_turtle','لاک‌پشت'),
('frog','قورباغه'),
('snake','مار'),
('lion','شیر'),
('tiger','ببر'),
('tiger','پلنگ'),
('elephant','فیل'),
('giraffe','زرافه'),
('monkey','میمون'),
('bear','خرس'),
('bear','خرس قطبی'),
('rabbit','خرگوش'),
('mouse','موش'),
('bird','کبوتر'),
('bird','عقاب'),
('parrot','طوطی'),
('owl','جغد'),
('butterfly','پروانه'),
('bee','زنبور'),
('ant','مورچه'),
('spider','عنکبوت'),
('penguin','پنگوئن'),
('camel','شتر'),
('pig','خوک'),
('kangaroo','کانگورو'),
('panda','پاندا'),
('mosquito','پشه'),
('mosquito','مگس'),
('octopus','هشت پا'),
('star','ستاره'),
('star','ستاره دریایی'),
('rhinoceros','کرگدن'),
('swan','قو'),
('flamingo','لک‌لک'),
('bat','خفاش'),
('squirrel','سنجاب'),
('sun','خورشید'),
('moon','ماه'),
('cloud','ابر'),
('rain','باران'),
('snowflake','برف'),
('lightning','رعد'),
('rainbow','رنگین‌کمان'),
('mountain','کوه'),
('ocean','دریا'),
('river','رودخانه'),
('tree','درخت'),
('flower','گل'),
('flower','لاله'),
('flower','رز'),
('flower','آفتابگردان'),
('cactus','کاکتوس'),
('grass','چمن'),
('snowman','آدم برفی'),
('beach','ساحل'),
('tornado','طوفان'),
('hurricane','طوفان'),
('hurricane','باد'),
('house','خانه'),
('house','کلبه'),
('barn','کلبه'),
('hospital','بیمارستان'),
('bridge','پل'),
('castle','قلعه'),
('castle','کاخ'),
('skyscraper','برج'),
('The_Eiffel_Tower','برج'),
('lighthouse','فانوس دریایی'),
('tent','چادر'),
('pool','استخر'),
('car','ماشین'),
('police_car','ماشین'),
('bicycle','دوچرخه'),
('motorbike','موتور'),
('bus','اتوبوس'),
('school_bus','اتوبوس'),
('train','قطار'),
('airplane','هواپیما'),
('speedboat','قایق'),
('sailboat','قایق'),
('canoe','قایق'),
('hot_air_balloon','بالن'),
('helicopter','هلیکوپتر'),
('traffic_light','چراغ‌قرمز'),
('traffic_light','چراغ راهنما'),
('ambulance','آمبولانس'),
('truck','کامیون'),
('pickup_truck','کامیون'),
('tractor','تراکتور'),
('submarine','زیردریایی'),
('van','تاکسی'),
('soccer_ball','فوتبال'),
('basketball','بسکتبال'),
('tennis_racquet','تنیس'),
('tennis_racquet','پینگ‌پنگ'),
('dumbbell','وزنه‌برداری'),
('swing_set','تاب'),
('waterslide','سرسره'),
('see_saw','الاکلنگ'),
('pencil','مداد'),
('marker','خودکار'),
('book','کتاب'),
('scissors','قیچی'),
('backpack','کوله‌پشتی'),
('backpack','کیف'),
('suitcase','کیف'),
('purse','کیف'),
('eyeglasses','عینک'),
('wristwatch','ساعت'),
('clock','ساعت'),
('alarm_clock','ساعت'),
('telephone','تلفن'),
('cell_phone','تلفن'),
('computer','رایانه'),
('laptop','رایانه'),
('television','تلویزیون'),
('stove','اجاق'),
('oven','اجاق'),
('washing_machine','ماشین‌لباسشویی'),
('light_bulb','لامپ'),
('candle','شمع'),
('candle','شمعدان'),
('door','در'),
('key','کلید'),
('umbrella','چتر'),
('ladder','نردبان'),
('hammer','چکش'),
('saw','اره'),
('nail','میخ'),
('flashlight','چراغ‌قوه'),
('camera','دوربین'),
('calculator','ماشین‌حساب'),
('basket','سبد'),
('chair','صندلی'),
('table','میز'),
('bed','تخت'),
('couch','مبل'),
('broom','جارو'),
('bucket','سطل'),
('toothbrush','مسواک'),
('spoon','قاشق'),
('fork','چنگال'),
('teapot','کتری'),
('teapot','قوری'),
('vase','گلدان'),
('helmet','کلاه ایمنی'),
('shoe','کفش'),
('flip_flops','کفش'),
('sock','جوراب'),
('hat','کلاه'),
('pants','شلوار'),
('shorts','شلوار'),
('t-shirt','پیراهن'),
('sweater','پیراهن'),
('jacket','کت'),
('belt','کمربند'),
('crown','تاج'),
('necklace','گردنبند'),
('bracelet','انگشتر'),
('guitar','گیتار'),
('guitar','تار'),
('piano','پیانو'),
('drums','طبل'),
('violin','ویولن'),
('violin','کمانچه'),
('cello','کمانچه'),
('trumpet','ترومپت')
on conflict do nothing;

-- مرورگر نقاش برچسب‌هایی را که مدل دیده می‌فرستد (به ترتیب احتمال)
create or replace function public.bot_see(p_code text, p_token text, p_labels text[])
returns void language sql security definer set search_path = public, private as $$
  update bot_ink i set seen = p_labels[1:8]
    from rounds r join rooms m on m.id = r.room_id join players p on p.id = r.painter_id
   where i.round_id = r.id and m.code = p_code and m.is_public and r.status = 'drawing'
     and p.token_hash = private.hash_token(p_token);
$$;
revoke all on function public.bot_see(text, text, text[]) from public;
grant execute on function public.bot_see(text, text, text[]) to anon, authenticated;

create or replace function private.bot_see_guess(p_code text, p_token text, p_round uuid, p_bot uuid)
returns void language plpgsql security definer set search_path = public, private as $$
declare
  r rounds; i bot_ink; v_t numeric; v_left numeric; v_seed int; v_rank int; v_wrong text; v_said int; v_last timestamptz;
  v_fill text[] := array['هممم...', 'اممم', 'چیه این 😅', 'سخته', 'وایسا'];
begin
  select * into r from rounds where id = p_round;
  if not exists (select 1 from words where word = r.word) then return; end if;  -- کلمه‌ی دلخواه
  select count(*), max(created_at) into v_said, v_last from guesses where round_id = r.id and player_id = p_bot;
  v_t := extract(epoch from now() - r.started_at);
  v_left := extract(epoch from r.ends_at - now());
  v_seed := abs(hashtext(r.id::text) % 1000);
  if v_t < 7 + v_seed % 4 or v_last > now() - make_interval(secs => 4 + v_seed % 3) then return; end if;
  select * into i from bot_ink where round_id = r.id;
  select min(s.n) into v_rank from unnest(i.seen) with ordinality s(label, n)
    join bot_labels l on l.label = s.label where l.word = r.word;

  if v_rank <= 3 or (v_rank is not null and v_left < 25) then
    perform public.submit_guess(p_code, p_token, r.word);
  elsif i.ink >= 250 and v_said < 4 then
    -- حدس اشتباهِ طبیعی: چیزی که نقاشی واقعاً شبیه آن است
    select l.word into v_wrong from unnest(i.seen[1:4]) with ordinality s(label, n)
      join bot_labels l on l.label = s.label join words w on w.word = l.word
     where l.word <> r.word
       and not exists (select 1 from guesses g where g.round_id = r.id and g.player_id = p_bot and g.content = l.word)
     order by s.n limit 1;
    if v_wrong is not null then
      perform public.submit_guess(p_code, p_token, v_wrong);
    elsif v_said = 0 then
      perform public.submit_guess(p_code, p_token, v_fill[1 + v_seed % 5]);
    end if;
  end if;
end $$;

-- منطق حدس قبلیِ ربات (بر اساس زمان) با حدس از روی نقاشی جایگزین می‌شود
do $fix$
declare d text := pg_get_functiondef('public.bot_tick(text,text)'::regprocedure); i int;
begin
  if d like '%bot_see_guess%' then return; end if;
  i := strpos(d, 'v_mood := abs(hashtext(');
  if i = 0 then raise exception 'bot_tick changed; not patched'; end if;
  execute substr(d, 1, i - 1) || 'begin
    perform private.bot_see_guess(p_code, b.token, v_round.id, v_bot.id);
  exception when others then raise warning ''bot guess: %'', sqlerrm;
  end;
  return null;
end $function$';
end $fix$;

-- حذف سه دسته‌ی ویژه (فقط یک بار، تا دسته‌هایی که بعداً می‌سازید پاک نشوند)
do $del$
begin
  insert into private.settings values ('worlds_removed', true) on conflict do nothing;
  if not found then return; end if;
  delete from private.bot_art where word in (select word from public.words
    where category in ('دنیای هری پاتر', 'دنیای ماینکرفت', 'دنیای مارول'));
  delete from public.words where category in ('دنیای هری پاتر', 'دنیای ماینکرفت', 'دنیای مارول');
  update public.rooms set categories = '{}'
   where categories && array['دنیای هری پاتر', 'دنیای ماینکرفت', 'دنیای مارول'];
end $del$;

create or replace function public.admin_worlds(p_action text default 'list', p_name text default null, p_words text[] default null)
returns jsonb language plpgsql security definer set search_path = public, private as $$
declare v_name text := 'دنیای ' || btrim(regexp_replace(coalesce(p_name, ''), '^\s*دنیای\s+', ''));
begin
  if p_action in ('save', 'delete') then
    if v_name = 'دنیای ' then raise exception 'invalid'; end if;
    delete from private.bot_art where word in (select word from words where category = v_name
      and (p_action = 'delete' or word <> all (p_words)));
    delete from words where category = v_name and (p_action = 'delete' or word <> all (p_words));
    if p_action = 'save' then  -- کلمه‌ای که در دسته‌ی دیگری هست جابه‌جا نمی‌شود
      insert into words (word, category) select btrim(x), v_name from unnest(p_words) x
       where btrim(x) <> '' on conflict (word) do nothing;
    else
      update rooms set categories = '{}' where v_name = any (categories);
    end if;
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('name', category, 'words', w)) from (
    select category, jsonb_agg(word order by word) w from words where category like 'دنیای %' group by category) t), '[]');
end $$;
revoke all on function public.admin_worlds(text, text, text[]) from public, anon, authenticated;
grant execute on function public.admin_worlds(text, text, text[]) to service_role;

-- کلمه‌های معمولی که ربات از روی نقاشی نمی‌شناسد دیگر پیشنهاد نمی‌شوند.
-- پاک نمی‌شوند و در private.hidden_words نگه داشته می‌شوند.
create table if not exists private.hidden_words (word text primary key, category text);
insert into private.hidden_words (word, category)
  select word, category from public.words w
   where coalesce(category, '') not like 'دنیای %'
     and not exists (select 1 from private.bot_labels l where l.word = w.word)
on conflict do nothing;
delete from public.words w using private.hidden_words h
 where w.word = h.word and coalesce(w.category, '') not like 'دنیای %';
update public.rooms set categories = '{}'
 where not exists (select 1 from unnest(categories) c where c like 'دنیای %');
