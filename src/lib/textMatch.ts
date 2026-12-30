import type { StrokeData } from './types'

/** آیا خط‌ها شبیه نوشتنِ خودِ کلمه‌اند؟ (مقایسه‌ی تقریبی با شکل تایپی کلمه) */
export function looksWritten(strokes: StrokeData[], word: string, background: string): boolean {
  const ink: number[][] = []
  for (const s of strokes) {
    if (s.color === background) continue
    s.pts.forEach((p, i) => {
      const q = s.pts[i + 1] ?? p
      const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 6))
      for (let k = 0; k < n; k++) ink.push([p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n])
    })
  }
  if (ink.length < 20) return false
  const canvas = document.createElement('canvas')
  canvas.width = 900
  canvas.height = 220
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.font = "600 110px 'Vazirmatn Variable', Tahoma, sans-serif"
  ctx.direction = 'rtl'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(word, 450, 110)
  const data = ctx.getImageData(0, 0, 900, 220).data
  const glyph: number[][] = []
  for (let y = 0; y < 220; y += 4) for (let x = 0; x < 900; x += 4) if (data[(y * 900 + x) * 4 + 3] > 128) glyph.push([x, y])
  if (!glyph.length) return false
  const box = (l: number[][]) => {
    const xs = l.map((p) => p[0]), ys = l.map((p) => p[1])
    const x = Math.min(...xs), y = Math.min(...ys)
    return { x, y, w: Math.max(1, Math.max(...xs) - x), h: Math.max(1, Math.max(...ys) - y) }
  }
  const a = box(ink), b = box(glyph)
  const ratio = a.w / a.h / (b.w / b.h)
  if (ratio < 0.65 || ratio > 1.55) return false
  const norm = (l: number[][], r: typeof a) => l.map((p) => [((p[0] - r.x) / r.w) * (b.w / b.h), (p[1] - r.y) / r.h])
  const u = norm(ink, a), g = norm(glyph, b)
  const covered = (from: number[][], to: number[][]) =>
    from.filter((p) => to.some((q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 < 0.11 ** 2)).length / from.length
  return covered(u, g) > 0.86 && covered(g, u) > 0.8
}
