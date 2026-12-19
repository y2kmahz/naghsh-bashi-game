import { supabase } from './supabase'
import { getToken } from './identity'
import type { PublicRoom, RoomState } from './types'

const MESSAGES: Record<string, string> = {
  room_not_found: 'اتاقی با این کد پیدا نشد. کد را دوباره بررسی کن.',
  room_full: 'این اتاق پر است و دو بازیکن دارد.',
  nickname_taken: 'این نام مستعار در اتاق استفاده شده است. نام دیگری انتخاب کن.',
  bad_nickname: 'نام مستعار باید بین ۲ تا ۱۶ حرف باشد.',
  bad_token: 'شناسه‌ی بازیکن معتبر نیست. صفحه را دوباره بارگذاری کن.',
  not_member: 'تو عضو این اتاق نیستی.',
  not_drawing: 'الان وقت حدس زدن نیست.',
  painter_cannot_guess: 'نقاش نمی‌تواند حدس بزند.',
  too_fast: 'خیلی سریع حدس می‌زنی! کمی صبر کن.',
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
  listPublicRooms: () => call<PublicRoom[]>('list_public_rooms'),

  createRoom: (nickname: string, name: string, isPublic: boolean) =>
    call<{ code: string }>('create_room', {
      p_token: getToken(),
      p_nickname: nickname,
      p_room_name: name,
      p_is_public: isPublic,
    }),

  joinRoom: (code: string, nickname: string) =>
    call<{ code: string }>('join_room', {
      p_code: code,
      p_token: getToken(),
      p_nickname: nickname,
    }),

  getRoomState: (code: string) =>
    call<RoomState>('get_room_state', { p_code: code, p_token: getToken() }),

  chooseWord: (code: string, word: string) =>
    call<{ ok: boolean }>('choose_word', { p_code: code, p_token: getToken(), p_word: word }),

  submitGuess: (code: string, text: string) =>
    call<{ correct: boolean }>('submit_guess', { p_code: code, p_token: getToken(), p_text: text }),

  leaveRoom: (code: string) =>
    call<{ ok: boolean }>('leave_room', { p_code: code, p_token: getToken() }),
}
