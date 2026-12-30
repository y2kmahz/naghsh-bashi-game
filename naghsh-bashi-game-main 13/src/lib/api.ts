import { supabase, supabaseKey, supabaseUrl } from './supabase'
import { getToken } from './identity'
import type { PublicRoom, RoomState, WordCategory } from './types'

const MESSAGES: Record<string, string> = {
  room_not_found: 'این اتاق وجود ندارد یا منقضی شده است. کد را دوباره بررسی کن.',
  kicked: 'میزبان تو را از این اتاق بیرون کرد.',
  wrong_code: 'کد اتاق اشتباه است. دوباره بررسی کن.',
  too_many_attempts: 'تعداد تلاش‌های اشتباه زیاد بود. یک دقیقه بعد دوباره امتحان کن.',
  room_full: 'ظرفیت این اتاق پر است.',
  not_host: 'فقط میزبان اتاق می‌تواند این کار را انجام دهد.',
  need_players: 'برای شروع حداقل دو بازیکن لازم است.',
  already_guessed: 'تو این دور را درست حدس زده‌ای.',
  bad_capacity: 'ظرفیت اتاق باید بین ۲ تا ۱۲ نفر باشد.',
  server_busy: 'الان اتاق‌های زیادی ساخته شده؛ چند دقیقه‌ی دیگر دوباره تلاش کن.',
  nickname_taken: 'این نام مستعار در اتاق استفاده شده است. نام دیگری انتخاب کن.',
  bad_nickname: 'نام مستعار باید بین ۲ تا ۱۶ حرف باشد.',
  bad_token: 'شناسه‌ی بازیکن معتبر نیست. صفحه را دوباره بارگذاری کن.',
  not_member: 'تو عضو این اتاق نیستی.',
  not_drawing: 'الان وقت حدس زدن نیست.',
  painter_cannot_guess: 'نقاش نمی‌تواند حدس بزند.',
  too_fast: 'خیلی سریع بود! چند لحظه صبر کن و دوباره تلاش کن.',
  empty_guess: 'حدس خالی ارسال نمی‌شود.',
  not_painter: 'فقط نقاش می‌تواند این کار را انجام دهد.',
  bad_state: 'این کار در این مرحله ممکن نیست.',
  bad_word: 'این کلمه جزو پیشنهادها نیست.',
  no_round: 'دور بازی هنوز شروع نشده است.',
  try_again: 'ساخت اتاق انجام نشد. دوباره تلاش کن.',
}

export class ApiError extends Error {
  code: string
  constructor(code: string, message: string) {
    super(message)
    this.code = code
  }
}

async function call<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args)
  if (error) {
    const code = (error.message ?? '').trim()
    const known = MESSAGES[code]
    throw new ApiError(
      known ? code : 'unknown',
      known ?? 'ارتباط با سرور برقرار نشد. اینترنت خود را بررسی کن و دوباره تلاش کن.',
    )
  }
  return data as T
}

export const api = {
  listRooms: () => call<PublicRoom[]>('list_rooms'),

  createRoom: (nickname: string, name: string, isPublic: boolean) =>
    call<{ code: string }>('create_room', {
      p_token: getToken(),
      p_nickname: nickname,
      p_room_name: name,
      p_is_public: isPublic,
    }),

  // roomId فقط وقتی داده می‌شود که کاربر از فهرست روی یک اتاق خصوصی زده است
  joinRoom: async (code: string, nickname: string, roomId?: string) => {
    const res = await call<{ ok: boolean; code?: string; error?: string }>('join_room', {
      p_code: code,
      p_token: getToken(),
      p_nickname: nickname,
      p_room_id: roomId ?? null,
    })
    if (!res.ok) {
      const c = res.error ?? 'unknown'
      throw new ApiError(MESSAGES[c] ? c : 'unknown', MESSAGES[c] ?? 'ورود به اتاق انجام نشد.')
    }
    return { code: res.code ?? code }
  },

  getRoomState: (code: string) =>
    call<RoomState>('get_room_state', { p_code: code, p_token: getToken() }),

  chooseWord: (code: string, word: string) =>
    call<{ ok: boolean }>('choose_word', { p_code: code, p_token: getToken(), p_word: word }),

  startGame: (code: string, cycles = 2, categories: string[] = []) =>
    call<{ ok: boolean }>('start_game', {
      p_code: code,
      p_token: getToken(),
      p_cycles: cycles,
      p_categories: categories,
    }),

  listCategories: () => call<WordCategory[]>('list_categories'),

  kickPlayer: (code: string, playerId: string) =>
    call<{ ok: boolean }>('kick_player', { p_code: code, p_token: getToken(), p_player_id: playerId }),

  endGame: (code: string) => call<{ ok: boolean }>('end_game', { p_code: code, p_token: getToken() }),

  submitGuess: (code: string, text: string) =>
    call<{ correct: boolean; points: number }>('submit_guess', { p_code: code, p_token: getToken(), p_text: text }),

  leaveRoom: (code: string) =>
    call<{ ok: boolean }>('leave_room', { p_code: code, p_token: getToken() }),
}

// هنگام بستن تب: به سرور خبر می‌دهیم. اگر تا ۱۵ ثانیه برنگردیم از اتاق حذف می‌شویم
// (رفرش صفحه این را لغو می‌کند). فقط کلید عمومی (apikey) فرستاده می‌شود.
export function sendAway(code: string) {
  if (!supabaseUrl || !supabaseKey) return
  try {
    void fetch(`${supabaseUrl}/rest/v1/rpc/mark_away`, {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json', apikey: supabaseKey },
      body: JSON.stringify({ p_code: code, p_token: getToken() }),
    }).catch(() => {})
  } catch {
    /* ignore */
  }
}
