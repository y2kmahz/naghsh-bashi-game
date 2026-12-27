-- کلمه‌ی دلخواه همیشه برای همه‌ی نقاش‌ها فعال است. بعد از فایل ۱۹ اجرا کنید.
alter table public.rooms alter column allow_custom set default true;
update public.rooms set allow_custom = true where not allow_custom;
