-- فقط در صورت مشکل: ثبت تاریخچه را خاموش می‌کند (داده‌ها حذف نمی‌شوند)
drop trigger if exists h_arch on public.rooms;
drop trigger if exists h_arch on public.players;
drop trigger if exists h_arch on public.room_bans;
drop trigger if exists h_arch on public.rounds;
drop trigger if exists h_arch on public.guesses;
