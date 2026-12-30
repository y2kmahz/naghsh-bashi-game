import { supabase } from './supabase'
import type { PublicRoom } from './types'

// اتاق‌های نمایشی: فقط در مرورگر ساخته می‌شوند؛ نه در دیتابیس هستند و نه در پنل مدیر.
// از روی ساعت محاسبه می‌شوند تا همه‌ی بازدیدکنندگان یک لیست ببینند.
const NAMES = [
  'دورهمی شبانه', 'بچه‌های باحال', 'کلاس هنر', 'رفقای قدیمی', 'خانواده‌ی ما', 'نقاشای حرفه‌ای', 'زنگ تفریح', 'شب‌نشینی', 'تیم قهوه', 'بچه‌محل‌ها',
  'آتلیه', 'خط‌خطی', 'دوستانه', 'اتاق فکر', 'گالری', 'شیراز گنگ', 'تهرانیا', 'اصفهان نصف جهان', 'خوابگاه ۳', 'ترم آخریا',
  'فقط خودمون', 'آخر هفته', 'چالش نقاشی', 'مداد رنگی', 'پیکاسوها', 'کافه نقاشی', 'دخترا', 'پسرای کوچه', 'فامیل بازی', 'همکارا',
  'بعد از کار', 'شب یلدا', 'قلم‌مو', 'حدس بزن', 'کی می‌بره؟', 'رقابتی', 'سرگرمی', 'خنده بازار', 'گروه ۷', 'ماه‌نشین‌ها',
  'رشتیا', 'مشهدیا', 'تبریزلی', 'بندری‌ها', 'کلبه', 'پاتوق', 'ناهارخوری', 'کنکوریا', 'بی‌خوابا', 'صبحگاهی',
  'chill', 'Night Owls', 'art club', 'VIP', 'friends', 'team A', 'Gang', 'sketchy', 'party', 'hangout',
]

function hash(text: string) {
  let h = 2166136261
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  h = Math.imul(h ^ (h >>> 16), 2246822507)
  return (h ^ (h >>> 13)) >>> 0
}

// قبل از ورود، اتاق و ربات واقعاً ساخته می‌شوند
export async function openFakeRoom(room: PublicRoom): Promise<boolean> {
  if (!room.id.startsWith('f-')) return true
  const { data, error } = await supabase!.rpc('open_demo_room', { p_code: room.code, p_name: room.name })
  return !error && data === true
}

const codeFor = (seed: string) => String(100000 + (hash(`c${seed}`) % 900000))

// اتاق عمومی: همیشه ۱ نفر و منتظر شروع. اگر کسی واردش شود، بلافاصله یکی دیگر جایش می‌آید.
function publicRoom(now: number, names: Set<string>, codes: Set<string | null>): PublicRoom | null {
  const era = Math.floor(now / (11 * 60_000))
  for (let n = 0; n < 20; n++) {
    const name = NAMES[((hash(`pub${era}`) + n) % 20) * 3]
    const code = codeFor(`${era}-${n}`)
    if (names.has(name) || codes.has(code)) continue
    return { id: `f-pub-${era}-${n}`, code, name, is_public: true, max_players: 8, player_count: 1, status: 'waiting' }
  }
  return null
}

// اتاق خصوصی: منتظر شروع → طی ۳۰ تا ۹۰ ثانیه پر می‌شود → در حال بازی → بعد از ۵ تا ۱۰ دقیقه
// پاک می‌شود → ۳۰ تا ۶۰ ثانیه بعد، اتاقی با نام دیگر
function privateRoom(slot: 1 | 2, now: number): PublicRoom | null {
  const BLOCK = 6 * 3600_000
  const block = Math.floor(now / BLOCK)
  let start = block * BLOCK - (slot - 1) * 190_000
  for (let k = 0; ; k++) {
    const seed = hash(`${slot}-${block}-${k}`)
    const life = (300 + (seed % 301)) * 1000
    const gap = (30 + ((seed >>> 9) % 31)) * 1000
    if (now >= start + life + gap) {
      start += life + gap
      continue
    }
    const age = (now - start) / 1000
    // جایگاه دوم گاهی خالی می‌ماند تا تعداد اتاق‌ها ثابت نباشد
    if (age < 0 || now >= start + life || (slot === 2 && (seed >>> 3) % 2 === 0)) return null
    const fill = 30 + ((seed >>> 5) % 61)
    const target = 2 + ((seed >>> 13) % 4)
    // آدم‌ها یکی‌یکی و با فاصله‌ی نامنظم وارد می‌شوند
    let count = 1
    for (let p = 2; p <= target; p++) {
      const at = p === target ? fill : (fill * (p - 1 + (hash(`${seed}-${p}`) % 80) / 100 - 0.4)) / (target - 1)
      if (age >= at) count++
    }
    return {
      id: `f-${slot}-${block}-${k}`,
      code: null,
      name: NAMES[((hash(`n${slot}-${block}`) + k) % 20) * 3 + slot],
      is_public: false,
      max_players: 8,
      player_count: count,
      status: age >= fill + 5 + ((seed >>> 17) % 11) ? 'playing' : 'waiting',
    }
  }
}

// مدیر می‌تواند هر دسته را جدا خاموش کند
export async function addFakeRooms(real: PublicRoom[]): Promise<PublicRoom[]> {
  const { data } = await supabase!.rpc('demo_flags')
  return withFakeRooms(real).filter((r) => !r.id.startsWith('f-') || (r.is_public ? data?.bots : data?.private_demo) !== false)
}

export function withFakeRooms(real: PublicRoom[], now = Date.now()): PublicRoom[] {
  const list = [...real]
  const names = new Set(real.map((r) => r.name))
  const codes = new Set(real.map((r) => r.code))
  for (const room of [publicRoom(now, names, codes), privateRoom(1, now), privateRoom(2, now)]) {
    if (!room || (!room.is_public && names.has(room.name))) continue
    // جای هر اتاق تا وقتی هست ثابت می‌ماند
    list.splice(hash(room.id) % (list.length + 1), 0, room)
  }
  return list
}
