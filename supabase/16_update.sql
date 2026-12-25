-- کلمه‌های تازه، رفتار جدید ربات و چت نقاش. بعد از فایل ۱۵ اجرا کنید (اجرای دوباره بی‌خطر است).
delete from private.bot_art where word in (select word from public.words where category like 'دنیای %');
delete from public.words where category like 'دنیای %';
insert into public.words (category, word) values
  ('دنیای هری پاتر','هاگوارتز'),
  ('دنیای هری پاتر','وَند'),
  ('دنیای هری پاتر','نیمبوس'),
  ('دنیای هری پاتر','ققنوس'),
  ('دنیای هری پاتر','باسیلیسک'),
  ('دنیای هری پاتر','سنگ کیمیا'),
  ('دنیای هری پاتر','کوییدیچ'),
  ('دنیای هری پاتر','پاترونوس'),
  ('دنیای هری پاتر','هیپوگریف'),
  ('دنیای هری پاتر','آزکابان'),
  ('دنیای هری پاتر','معجون پولی‌جوس'),
  ('دنیای هری پاتر','مِندریک'),
  ('دنیای هری پاتر','گالیون'),
  ('دنیای هری پاتر','پودر فلو'),
  ('دنیای هری پاتر','هاگزمید'),
  ('دنیای هری پاتر','لوموس'),
  ('دنیای هری پاتر','آلاهومورا'),
  ('دنیای هری پاتر','تالار اسرار'),
  ('دنیای هری پاتر','جنگل ممنوعه'),
  ('دنیای هری پاتر','وینگاردیوم'),
  ('دنیای ماینکرفت','لاوا'),
  ('دنیای ماینکرفت','تی‌ان‌تی'),
  ('دنیای ماینکرفت','پیکَکس'),
  ('دنیای ماینکرفت','دایموند سورد'),
  ('دنیای ماینکرفت','کرفتینگ تیبل'),
  ('دنیای ماینکرفت','فِرنِس'),
  ('دنیای ماینکرفت','چِست'),
  ('دنیای ماینکرفت','تورچ'),
  ('دنیای ماینکرفت','گرس بلاک'),
  ('دنیای ماینکرفت','ماینکارت'),
  ('دنیای ماینکرفت','نِدِر پورتال'),
  ('دنیای ماینکرفت','رِدستون'),
  ('دنیای ماینکرفت','اُبسیدین'),
  ('دنیای ماینکرفت','اِلایترا'),
  ('دنیای ماینکرفت','آنویل'),
  ('دنیای ماینکرفت','بیکِن'),
  ('دنیای ماینکرفت','اِندِر پِرل'),
  ('دنیای ماینکرفت','گُلدِن اَپِل'),
  ('دنیای ماینکرفت','اِنچَنت تیبل'),
  ('دنیای ماینکرفت','اِسپانِر'),
  ('دنیای ماینکرفت','بِدراک'),
  ('دنیای مارول','میولنیر'),
  ('دنیای مارول','اینفینیتی استون'),
  ('دنیای مارول','کوئین‌جت'),
  ('دنیای مارول','استورم‌بریکر'),
  ('دنیای مارول','آسگارد'),
  ('دنیای مارول','بای‌فراست'),
  ('دنیای مارول','تِسِراکت'),
  ('دنیای مارول','وایبرینیوم'),
  ('دنیای مارول','واکاندا'),
  ('دنیای مارول','هلی‌کِریِر'),
  ('دنیای مارول','وِب شوتِر'),
  ('دنیای مارول','سِرُم سوپرسولجِر'),
  ('دنیای مارول','هایدرا'),
  ('دنیای مارول','اِسلینگ رینگ')
on conflict (word) do nothing;
insert into private.bot_art (word, art) values
  ('هاگوارتز','l 14 90 14 36 28 36 28 90;l:p 12 36 21 12 30 36;l 72 90 72 36 86 36 86 90;l:p 70 36 79 12 88 36;l 28 54 72 54;l:p 40 54 50 26 60 54;a:n 50 90 10 16 180 360;l 14 90 86 90'),
  ('وَند','l:n 18 82 66 34;l:n 23 86 70 38;e:y 76 24 4 4;l:y 76 10 76 17;l:y 62 22 69 23;l:y 90 22 83 23;l:y 86 36 81 31;l:y 66 10 71 17'),
  ('نیمبوس','l:n 14 80 72 34;l:y 72 34 92 14;l:y 72 34 94 26;l:y 72 34 84 10;l:n 68 33 76 41;l 14 40 30 40;l 10 52 28 52'),
  ('ققنوس','e:r 50 50 9 16;e:r 50 28 7 7;l:o 56 28 66 30 56 33;l:r 42 46 10 22 22 50 14 48 32 62 42 58;l:r 58 46 90 22 78 50 86 48 68 62 58 58;l:y 46 66 34 92;l:o 50 66 50 96;l:y 54 66 66 92'),
  ('باسیلیسک','l:g 26 88 72 84 30 70 70 56 34 44 50 30;e:g 54 24 10 8;e 57 22 1 1;l:r 63 26 74 30;l:r 70 29 74 36;l:y 76 10 76 18;l:y 72 14 80 14;l:y 24 26 24 34;l:y 20 30 28 30'),
  ('سنگ کیمیا','l:r 34 36 54 28 70 44 66 66 44 74 28 58 34 36;l:r 34 36 48 50 70 44;l:r 48 50 44 74;l:y 50 16 50 6;l:y 76 28 86 20;l:y 24 28 14 20;l:y 80 66 92 70;l:y 20 70 10 76'),
  ('کوییدیچ','e:y 24 24 10 10;l:y 24 34 24 90;e:y 50 18 10 10;l:y 50 28 50 90;e:y 76 24 10 10;l:y 76 34 76 90;l:n 14 76 80 52;l:o 80 52 96 42 94 56 80 52'),
  ('پاترونوس','e:s 42 62 22 13;l:s 28 72 26 94;l:s 38 74 38 94;l:s 52 74 54 94;l:s 60 68 64 94;l:s 58 54 68 36;e:s 72 32 9 8;l:b 68 26 58 8 50 12;l:b 62 16 66 6;l:b 76 26 84 8 94 12;l:b 80 17 76 4'),
  ('هیپوگریف','e:n 46 60 26 15;l:n 30 70 24 94;l:n 40 74 38 94;l:o 58 74 62 94 68 94;l:o 68 68 76 94 82 94;e 72 34 11 11;l:o 82 32 96 36 82 42;e 74 32 2 2;l:n 66 44 62 54;l:b 46 50 14 10 26 30 8 28 26 48 46 56;l:n 20 58 6 74'),
  ('آزکابان','l 36 82 40 14 60 14 64 82;l 40 14 40 6 46 6 46 14 54 14 54 6 60 6 60 14;e 50 32 4 6;e 50 54 4 6;l:b 4 84 16 78 28 86 40 80 52 88 64 80 76 86 96 78;l:b 6 96 20 90 34 98 48 90 62 98 78 90 94 96;e:y 84 16 8 8'),
  ('معجون پولی‌جوس','l:b 43 16 43 40 26 70 30 86 70 86 74 70 57 40 57 16;l:n 41 10 59 10 59 16 41 16 41 10;l:p 31 62 69 62;e:p 45 72 3 3;e:p 57 76 2 2'),
  ('مِندریک','e:n 50 66 18 22;l:g 50 44 34 14 44 38;l:g 50 44 50 8;l:g 50 44 68 14 56 38;e 43 60 3 3;e 57 60 3 3;e 50 74 6 8;l:n 34 62 20 54;l:n 66 62 80 54;l:n 42 86 36 96;l:n 58 86 64 96'),
  ('گالیون','e:y 50 50 34 34;e:y 50 50 27 27;l:y 40 40 60 40;l:y 50 40 50 62;l:y 36 58 50 66 64 58'),
  ('پودر فلو','l:r 12 90 12 24 88 24 88 90;l:r 6 24 6 14 94 14 94 24 6 24;l 26 90 26 46 50 36 74 46 74 90;l:g 34 88 38 58 46 72 52 46 60 72 66 58 68 88 34 88;l:n 8 90 92 90'),
  ('هاگزمید','l:n 8 88 8 56 34 56 34 88;l:b 4 56 21 34 38 56 4 56;l:n 40 88 40 46 68 46 68 88;l:b 36 46 54 20 72 46 36 46;l:n 74 88 74 62 94 62 94 88;l:b 70 62 84 44 98 62 70 62;e:b 14 16 2 2;e:b 48 8 2 2;e:b 82 22 2 2;l 4 88 98 88'),
  ('لوموس','l:n 18 82 66 34;l:n 23 86 70 38;e:y 76 24 4 4;l:y 76 10 76 17;l:y 62 22 69 23;l:y 90 22 83 23;l:y 86 36 81 31;l:y 66 10 71 17'),
  ('آلاهومورا','l:n 8 86 44 54;e:y 50 48 3 3;l:y 54 44 58 40;l 60 46 90 46 90 78 60 78 60 46;a:s 75 46 11 16 180 330;e 75 60 4 4;l 75 64 75 72'),
  ('تالار اسرار','e:s 50 52 38 38;e:s 50 52 30 30;l:g 50 52 42 38 50 30 56 22;e:g 58 20 4 3;l:g 50 52 68 50 70 40 80 38;e:g 82 37 4 3;l:g 50 52 46 68 34 66 26 72;e:g 24 74 4 3'),
  ('جنگل ممنوعه','l:g 6 72 20 30 34 72 6 72;l:g 30 80 50 18 70 80 30 80;l:g 66 72 80 34 94 72 66 72;l:n 20 72 20 90;l:n 50 80 50 94;l:n 80 72 80 90;e:y 44 58 2 2;e:y 56 58 2 2;a:y 84 14 8 8 60 300'),
  ('وینگاردیوم','l:p 30 78 40 48 60 24 82 12 76 36 60 58 38 72;l:n 22 90 78 16;l:p 48 46 66 48;l:p 58 34 74 34;l 12 82 12 94 30 94 30 82 12 82'),
  ('لاوا','a:o 50 62 42 14 180 540;l:r 14 62 24 54 34 66 46 56 58 68 70 54 86 62;e:y 34 58 5 5;e:o 58 44 6 6;e:r 72 34 4 4;e:y 44 30 3 3;l:r 30 44 34 36;l:r 66 58 72 50'),
  ('تی‌ان‌تی','l:r 24 30 40 30 40 86 24 86 24 30;l:r 42 30 58 30 58 86 42 86 42 30;l:r 60 30 76 30 76 86 60 86 60 30;l 20 54 80 54 80 66 20 66 20 54;l 50 30 52 16 64 10;l:o 66 4 70 12;l:o 62 14 74 6'),
  ('پیکَکس','l:n 30 88 62 36 68 40 36 92 30 88;l:b 26 20 46 16 66 26 82 40 86 62 76 46 62 36 44 26 26 20'),
  ('دایموند سورد','l:b 40 56 72 14 86 10 84 24 50 64;l:b 45 60 78 18;l:n 30 48 58 76;l:n 40 66 22 84 28 90 46 72;e:y 22 88 5 5'),
  ('کرفتینگ تیبل','l:n 14 34 86 34 86 44 14 44 14 34;l:n 14 34 28 14 98 14 86 34;l:n 38 34 50 14;l:n 62 34 74 14;l:n 22 24 92 24;l:n 18 44 18 90 28 90 28 44;l:n 74 44 74 90 84 90 84 44;l:s 42 56 58 56 54 68'),
  ('فِرنِس','l:s 14 12 86 12 86 90 14 90 14 12;l 28 26 72 26 72 38 28 38 28 26;l 26 54 74 54 74 82 26 82 26 54;l:o 32 80 38 62 46 74 52 58 58 74 66 64 70 80'),
  ('چِست','l:n 14 34 86 34 86 84 14 84 14 34;l:n 14 52 86 52;l:s 43 44 57 44 57 62 43 62 43 44;l:n 14 34 24 20 96 20 86 34;l:n 96 20 96 70 86 84'),
  ('تورچ','l:n 44 46 56 46 54 92 46 92 44 46;l:o 42 46 38 28 46 34 50 12 56 32 64 24 58 46 42 46;l:y 47 42 50 28 54 42'),
  ('گرس بلاک','l:n 20 32 66 32 66 80 20 80 20 32;l:g 20 32 36 18 82 18 66 32 20 32;l:n 82 18 82 66 66 80;l:g 20 42 28 42 28 50 36 50 36 42 48 42 48 48 58 48 58 42 66 42;l:g 36 26 64 26;l:g 66 42 82 28'),
  ('ماینکارت','l:s 14 34 86 34 74 70 26 70 14 34;l:s 20 44 80 44;e 34 76 8 8;e 66 76 8 8;l:n 4 86 96 86;e:s 36 28 8 6;e:s 58 26 10 8'),
  ('نِدِر پورتال','l 20 8 80 8 80 92 20 92 20 8;l 32 20 68 20 68 80 32 80 32 20;l 32 8 32 20;l 68 8 68 20;l 20 32 32 32;l 68 32 80 32;l 20 68 32 68;l 68 68 80 68;a:p 50 40 12 10 0 300;a:p 50 58 14 14 90 400;a:p 50 50 6 22 0 360'),
  ('رِدستون','l:s 12 70 42 58 82 68 54 84 12 70;e:r 32 68 5 4;e:r 50 66 6 4;e:r 66 72 5 4;e:r 48 76 4 3;l:r 30 52 24 40;l:r 50 46 50 30;l:r 68 52 76 40'),
  ('اُبسیدین','l:p 20 32 66 32 66 80 20 80 20 32;l:p 20 32 36 18 82 18 66 32;l:p 82 18 82 66 66 80;l 26 40 38 52;l 44 38 58 58;l 28 62 44 74;l 52 66 60 74;e:p 36 66 3 3'),
  ('اِلایترا','e 50 20 8 8;l 50 28 50 52;l:s 46 32 14 34 8 80 24 90 46 56;l:s 54 32 86 34 92 80 76 90 54 56;l 46 52 42 72;l 54 52 58 72'),
  ('آنویل','l:s 14 24 76 24 92 30 76 42 62 42 58 62 74 76 74 86 24 86 24 76 40 62 36 42 14 40 14 24'),
  ('بیکِن','l:s 24 60 76 60 76 92 24 92 24 60;e:b 50 76 11 11;l:b 42 60 42 4;l:b 58 60 58 4;l:b 50 56 50 8'),
  ('اِندِر پِرل','e:g 50 50 30 30;e:g 50 50 16 16;e 50 50 4 12;e:p 16 26 2 2;e:p 84 30 2 2;e:p 20 78 2 2;e:p 80 76 2 2'),
  ('گُلدِن اَپِل','e:y 50 60 28 28;l:n 50 34 53 16;e:g 62 22 9 5;l:y 20 30 12 22;l:y 82 40 92 34;l:y 18 74 8 80'),
  ('اِنچَنت تیبل','l:p 18 62 82 62 82 86 18 86 18 62;l:r 18 68 82 68;e:b 24 80 3 3;e:b 76 80 3 3;l:n 28 40 50 46 72 40 72 26 50 32 28 26 28 40;l:n 50 32 50 46;e:y 18 20 2 2;e:y 80 14 2 2;e:y 50 12 2 2'),
  ('اِسپانِر','l:s 18 18 82 18 82 84 18 84 18 18;l:s 34 18 34 84;l:s 50 18 50 30;l:s 66 18 66 84;l:s 18 40 82 40;l:s 18 62 34 62;l:s 66 62 82 62;l:o 40 72 44 52 50 62 56 48 60 72 40 72'),
  ('بِدراک','l 20 32 66 32 66 80 20 80 20 32;l 20 32 36 18 82 18 66 32;l 82 18 82 66 66 80;l:s 20 46 34 42 34 56 48 56 48 68 66 68;l:s 46 32 50 44 66 46;l:s 30 80 34 68 20 66'),
  ('میولنیر','l:s 20 16 74 16 74 46 20 46 20 16;l:n 42 46 42 90 52 90 52 46;l:n 42 58 52 64;l:n 42 70 52 76;l:y 82 10 78 28 88 26 80 48;l:y 14 50 6 66 14 66 8 82'),
  ('اینفینیتی استون','l:p 50 12 74 36 66 74 50 90 34 74 26 36 50 12;l:p 26 36 50 48 74 36;l:p 50 48 50 90;l:p 50 12 50 48;a:y 50 50 40 40 200 250;a:y 50 50 40 40 290 340;a:y 50 50 40 40 30 70;a:y 50 50 40 40 110 150'),
  ('کوئین‌جت','l:s 50 6 62 30 64 56 90 76 66 72 60 82 40 82 34 72 10 76 36 56 38 30 50 6;e:b 50 36 7 12;l:o 44 82 40 96;l:o 56 82 60 96;l:o 50 84 50 98;e:y 14 20 2 2;e:y 84 26 2 2'),
  ('استورم‌بریکر','l:n 46 92 56 92 56 14 46 14 46 92;l:s 46 18 18 10 10 34 20 52 46 40;l:s 56 20 82 18 86 32 56 36;l:y 76 50 66 66 76 66 68 84'),
  ('آسگارد','l:y 36 62 36 30 44 16 50 4 56 16 64 30 64 62;l:y 22 62 22 40 28 28 36 40;l:y 64 40 72 28 78 40 78 62;l:y 14 62 86 62;a:r 50 96 46 30 180 360;a:o 50 96 40 24 180 360;a:b 50 96 34 18 180 360'),
  ('بای‌فراست','a:r 50 84 46 54 180 360;a:o 50 84 40 46 180 360;a:y 50 84 34 38 180 360;a:g 50 84 28 30 180 360;a:b 50 84 22 22 180 360;a:p 50 84 16 14 180 360'),
  ('تِسِراکت','l:b 18 30 68 30 68 80 18 80 18 30;l:b 32 18 82 18 82 68 32 68 32 18;l:b 18 30 32 18;l:b 68 30 82 18;l:b 68 80 82 68;l:b 18 80 32 68;l 40 46 58 46 58 64 40 64 40 46'),
  ('وایبرینیوم','l:p 26 80 20 48 32 30 40 52 36 80 26 80;l:p 42 82 40 30 52 12 62 34 58 82 42 82;l:p 64 80 62 54 74 38 84 56 76 80 64 80;l:s 10 84 90 84;e:y 24 18 2 2;e:y 78 20 2 2'),
  ('واکاندا','l:g 2 80 24 40 40 70;l:g 60 70 78 34 98 80;l:p 42 80 46 30 50 18 54 30 58 80;l:s 30 80 32 52 38 46 40 80;l:s 62 80 64 50 70 56 70 80;l:n 2 82 98 82;e:o 16 18 7 7'),
  ('هلی‌کِریِر','l:s 12 48 88 48 96 56 78 68 24 68 8 56 12 48;l:s 40 48 40 36 56 36 56 48;e:b 10 34 12 4;e:b 90 34 12 4;e:b 16 80 12 4;e:b 84 80 12 4;l 10 38 18 48;l 90 38 84 50;l 22 68 16 76;l 78 68 84 76'),
  ('وِب شوتِر','l:n 4 62 40 58 62 56 80 52;l:n 4 84 40 78 66 74 80 68;l:s 30 57 44 56 46 80 32 80 30 57;e:r 38 64 3 3;l 46 62 96 16;l 62 48 74 56;l 74 37 86 46;l 86 26 96 34'),
  ('سِرُم سوپرسولجِر','l:s 30 36 70 36 70 62 30 62 30 36;l:b 32 50 68 50;l:s 30 49 14 49;l:s 14 36 14 62;l:s 70 49 80 49 94 49;l:b 40 56 62 56;l:s 40 36 40 44;l:s 52 36 52 44'),
  ('هایدرا','e:g 50 76 24 14;l:g 36 70 24 52 30 36 18 24;l:g 50 64 50 44 44 30 50 16;l:g 64 70 76 52 70 36 82 24;e:g 14 20 7 5;e:g 52 10 7 5;e:g 86 20 7 5;l:r 7 20 1 22;l:r 59 9 66 8;l:r 93 20 99 22'),
  ('اِسلینگ رینگ','e:o 62 44 30 34;a:y 62 44 35 39 0 90;a:y 62 44 35 39 140 250;e:y 62 44 25 29;l:o 90 70 96 80;l:o 36 72 30 82;e:s 18 80 10 7;e:s 30 82 10 7')
on conflict (word) do update set art = excluded.art;

create table if not exists private.demo_rooms (room_id uuid primary key);
do $fix$
declare d text := pg_get_functiondef('public.open_demo_room(text,text)'::regprocedure);
begin
  if d not like '%demo_rooms%' then
    execute replace(d, 'if v_id is null then return false; end if;',
      'if v_id is null then return false; end if;
  insert into demo_rooms (room_id) values (v_id);');
  end if;
end $fix$;

CREATE OR REPLACE FUNCTION public.bot_tick(p_code text, p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private'
AS $function$
declare
  v_room rooms; v_bot players; v_round rounds; b bots;
  v_humans int; v_word text; v_art text; v_t numeric; v_seed int; v_solve numeric; v_k int; v_ink int; v_left timestamptz;
  v_net text[] := array['نتم ضعیفه', 'نتم ضعیفه 😕', 'وای نتم', 'نت من قطع و وصله', 'ببخشید لگ دارم', 'اینترنتم داغونه', 'نتم..'];
  i bot_ink; v_idle numeric; v_mood int; v_like text; v_said boolean; v_need int; v_last timestamptz;
  v_fillers text[] := array['هممم...', 'هممم', '...', '!', '؟', 'اممم', 'چیه این 😅', 'سخته', 'وایسا', 'هم..', 'الان میام..', 'نتم ضعیفه', 'نتم ضعیفه 😕', 'وای نتم', 'نت من قطع و وصله', 'ببخشید لگ دارم', 'اینترنتم داغونه', 'نتم..'];
begin
  select * into v_room from rooms where code = p_code and is_public for update skip locked;
  if not found then return null; end if;
  if not exists (select 1 from players where room_id = v_room.id and token_hash = private.hash_token(p_token)) then return null; end if;

  select p.* into v_bot from players p join bots x on x.token_hash = p.token_hash where p.room_id = v_room.id limit 1;
  select count(*) into v_humans from players p
   where p.room_id = v_room.id and not exists (select 1 from bots x where x.token_hash = p.token_hash);

  if v_bot.id is null then
    -- اتاق کاربر خالی مانده: بار اول ۴۵ تا ۹۰ ثانیه؛ بعد از خروج یا اخراج ۱۰ تا ۴۰ ثانیه
    select max(left_at) into v_left from h_room_players where room_id = v_room.id;
    if v_room.status = 'waiting' and v_humans = 1
       and greatest(v_room.created_at, coalesce(v_left, v_room.updated_at)) < now() - make_interval(secs => case
           when exists (select 1 from h_room_players h where h.room_id = v_room.id and h.nickname like '% 🤖')
             then 10 + abs(hashtext(v_room.id::text || v_left::text) % 31)
           else 45 + abs(hashtext(v_room.id::text) % 46) end) then
      select * into b from bots x where not exists (select 1 from players p where p.room_id = v_room.id and lower(p.nickname) = lower(x.name))
         and not exists (select 1 from h_room_players h where h.room_id = v_room.id and h.nickname = x.name || ' 🤖')
       order by random() limit 1;
      if not found then
        select * into b from bots x where not exists (select 1 from room_bans r where r.room_id = v_room.id and r.token_hash = x.token_hash) order by random() limit 1;
      end if;
      insert into players (room_id, nickname, token_hash) values (v_room.id, b.name, b.token_hash);
    end if;
    return null;
  end if;

  select * into v_round from rounds where room_id = v_room.id;
  -- آدم دوم آمد: ربات بین دو دور کنار می‌رود
  if v_humans >= 2 and not exists (select 1 from demo_rooms where room_id = v_room.id) and (v_room.status = 'waiting' or v_round.status = 'choosing') then
    delete from players where id = v_bot.id;
    return null;
  end if;
  update players set last_seen = now(), away_since = null where id = v_bot.id;
  if v_room.status = 'waiting' and private.host_of(v_room.id) = v_bot.id
     and v_room.updated_at < now() - interval '8 seconds'
     and not exists (select 1 from players where room_id = v_room.id and joined_at > now() - interval '5 seconds') then
    select * into b from bots where token_hash = v_bot.token_hash;
    perform public.start_game(p_code, b.token, 2);
    return null;
  end if;
  if v_round.id is null then return null; end if;
  select * into b from bots where token_hash = v_bot.token_hash;
  v_seed := abs(hashtext(v_round.id::text) % 1000);

  if v_round.painter_id = v_bot.id then
    if v_round.status = 'choosing' then
      if now() > v_round.choose_deadline - interval '25 seconds' + make_interval(secs => 6 + v_seed % 8) then
        select a.word into v_word from bot_art a join words w on w.word = a.word
         where (cardinality(v_room.categories) = 0 and coalesce(w.category, '') not like 'دنیای %') or w.category = any (v_room.categories)
         order by (a.word = any (v_room.used_words)), random() limit 1;
        if v_word is not null then
          update rounds set candidates = array[v_word] where id = v_round.id;
          perform public.choose_word(p_code, b.token, v_word);
        end if;
      end if;
      return null;
    end if;
    select art into v_art from bot_art where word = v_round.word;
    return jsonb_build_object('art', v_art, 'seed', v_round.id, 'elapsed', extract(epoch from now() - v_round.started_at) - (3 + v_seed % 5));
  end if;

  if v_round.status <> 'drawing' or exists (select 1 from guesses where round_id = v_round.id and player_id = v_bot.id and is_correct) then
    return null;
  end if;
  v_t := extract(epoch from now() - v_round.started_at);
  select * into i from bot_ink where round_id = v_round.id;
  v_ink := coalesce(i.ink, 0);
  v_idle := coalesce(extract(epoch from now() - i.updated_at), 0);
  -- حالِ این دور: کمتر از ۱۲ نمی‌فهمد، تا ۳۸ با مکث و تردید، بقیه با مکث مستقیم
  v_mood := abs(hashtext(v_round.id::text || 'm') % 100);
  v_need := 300 + v_seed % 250;
  select max(created_at), count(*) filter (where content = any (v_fillers)), bool_or(not content = any (v_fillers))
    into v_last, v_k, v_said from guesses where round_id = v_round.id and player_id = v_bot.id;
  -- یک کلمه‌ی هم‌شکل (اگر نباشد، فقط مکث)
  select w into v_like from bot_alike a, unnest(a.words) w
   where v_round.word = any (a.words) and w <> v_round.word and exists (select 1 from words x where x.word = w)
   order by random() limit 1;
  begin
    if v_round.ends_at - now() <= interval '10 seconds' and v_ink >= 100
       and abs(hashtext(v_round.id::text || 'last') % 100) < 80 then
      perform public.submit_guess(p_code, b.token, v_round.word);
    elsif (v_mood < 14 and v_t > 30 + v_seed % 20 or v_round.ends_at - now() <= interval '10 seconds')
          and not exists (select 1 from guesses where round_id = v_round.id and player_id = v_bot.id and content = any (v_net)) then
      perform public.submit_guess(p_code, b.token, v_net[1 + floor(random() * array_length(v_net, 1))::int]);
    elsif v_mood >= 14 and v_t >= 10 and (
         -- بعد از مکث
         (v_mood >= 25 and v_ink >= v_need and v_idle >= 2 + v_seed % 4)
         -- تردید کرده بود: کمی بیشتر کشیده شد یا چند ثانیه گذشت
         or (i.msg_ink is not null and (v_ink >= i.msg_ink + 200 or now() - v_last > make_interval(secs => 4 + v_seed % 3)))
         -- بی‌وقفه کشیدن: اواخر دور
         or (v_ink >= 350 and v_t >= 60 + v_seed % 11)) then
      perform public.submit_guess(p_code, b.token, v_round.word);
    elsif v_mood >= 14 and v_mood < 25 and i.msg_ink is null and v_ink >= v_need and v_idle >= 2 + v_seed % 3 then
      update bot_ink set msg_ink = v_ink where round_id = v_round.id;
      perform public.submit_guess(p_code, b.token,
        case when v_like is not null and not coalesce(v_said, false) then v_like else 'هممم...' end);
    elsif coalesce(v_k, 0) = 0 and v_seed % 2 = 0 and v_t > 12 + v_seed % 12 and v_t < 40 and v_last is null then
      perform public.submit_guess(p_code, b.token, v_fillers[1 + floor(random() * array_length(v_fillers, 1))::int]);
    elsif v_like is not null and not coalesce(v_said, false) and v_seed % 3 = 0 and v_ink >= 250 and v_t > 26 + v_seed % 9 then
      perform public.submit_guess(p_code, b.token, v_like);
    end if;
  exception when others then raise warning 'bot guess: %', sqlerrm;
  end;
  return null;
end $function$;

-- پیام نقاشِ واقعی برای بقیه (کلمه را نمی‌تواند لو بدهد)
create or replace function public.painter_chat(p_code text, p_token text, p_text text)
returns jsonb language plpgsql security definer set search_path = public, private as $$
declare
  v_round rounds; v_me players;
  v_text text := left(btrim(coalesce(p_text, '')), 60);
  v_g text; v_w text;
begin
  select p.* into v_me from players p join rooms r on r.id = p.room_id
   where r.code = p_code and p.token_hash = private.hash_token(p_token);
  if not found then raise exception 'not_member'; end if;
  select * into v_round from rounds where room_id = v_me.room_id;
  if not found or v_round.status <> 'drawing' or v_round.painter_id <> v_me.id then raise exception 'not_drawing'; end if;
  if v_text = '' then raise exception 'empty_guess'; end if;
  if (select count(*) from guesses where player_id = v_me.id and created_at > now() - interval '5 seconds') >= 4 then
    raise exception 'too_fast';
  end if;
  v_g := regexp_replace(private.normalize_fa(v_text), '[\s\u200c]', '', 'g');
  v_w := private.normalize_fa(v_round.word);
  if strpos(v_g, regexp_replace(v_w, '[\s\u200c]', '', 'g')) > 0
     or exists (select 1 from regexp_split_to_table(v_w, '[\s\u200c]+') x where char_length(x) >= 3 and strpos(v_g, x) > 0) then
    return jsonb_build_object('ok', false);
  end if;
  insert into guesses (round_id, player_id, content, is_correct, is_close, points)
  values (v_round.id, v_me.id, v_text, false, false, 0);
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.painter_chat(text, text, text) from public;
grant execute on function public.painter_chat(text, text, text) to anon, authenticated;
