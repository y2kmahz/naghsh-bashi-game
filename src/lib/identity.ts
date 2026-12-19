// هویت بازیکن: فقط یک شناسه‌ی موقت تصادفی + نام مستعار، بدون ثبت‌نام.
const TOKEN_KEY = 'naqqash:token'
const NICK_KEY = 'naqqash:nickname'

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
function safeSet(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* ignore */
  }
}

let memoryToken: string | null = null

export function getToken(): string {
  const saved = safeGet(TOKEN_KEY)
  if (saved && saved.length >= 24) return saved
  if (memoryToken) return memoryToken
  const bytes = new Uint8Array(24)
  crypto.getRandomValues(bytes)
  const token = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  memoryToken = token
  safeSet(TOKEN_KEY, token)
  return token
}

export function getNickname(): string {
  return safeGet(NICK_KEY) ?? ''
}

export function setNickname(name: string) {
  safeSet(NICK_KEY, name.trim())
}

export function validNickname(name: string): boolean {
  const n = name.trim()
  return n.length >= 2 && n.length <= 16
}
