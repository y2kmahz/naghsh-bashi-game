// ارتباط با Worker (ورود مدیر و ذخیره‌ی نقاشی). خطا در این‌ها هرگز بازی را متوقف نمی‌کند.
import { getToken } from './identity'
import type { StrokeData } from './types'

export async function tryAdminLogin(nickname: string, code: string): Promise<boolean> {
  const ctrl = new AbortController()
  const timer = window.setTimeout(() => ctrl.abort(), 2000)
  try {
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nickname, code }),
      signal: ctrl.signal,
    })
    return res.ok && (await res.json()).admin === true
  } catch {
    return false
  } finally {
    window.clearTimeout(timer)
  }
}

export function uploadDrawing(roundKey: string, strokes: StrokeData[], isPainter: boolean) {
  const [code, number] = roundKey.split('-')
  const body = JSON.stringify({
    code,
    number: Number(number),
    token: getToken(),
    strokes: strokes.map(({ color, width, pts }) => ({ color, width, pts })),
  })
  // حدس‌زننده کمی صبر می‌کند تا نسخه‌ی نقاش زودتر برسد
  window.setTimeout(
    () => {
      fetch('/api/drawings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body }).catch(() => {})
    },
    isPainter ? 0 : 4000,
  )
}
