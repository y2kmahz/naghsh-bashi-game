// تشخیص نقاشی با مدل DoodleNet (۳۴۵ شیء). اجرای مستقیم شبکه، بدون کتابخانه؛ در مرورگر نقاش.
import type { StrokeData } from './types'

export type Model = { w: Float32Array[]; classes: string[] }
type Img = { d: Float32Array; n: number; c: number }

const SHAPES = [[3, 3, 1, 16], [16], [3, 3, 16, 16], [16], [3, 3, 16, 32], [32], [3, 3, 32, 32], [32],
  [3, 3, 32, 64], [64], [3, 3, 64, 64], [64], [576, 512], [512], [512, 345], [345]]

export function parseModel(buf: ArrayBuffer, names: string): Model {
  let off = 0
  const w = SHAPES.map((s) => {
    const len = s.reduce((a, b) => a * b, 1)
    const a = new Float32Array(buf, off, len)
    off += len * 4
    return a
  })
  return { w, classes: names.trim().split('\n').map((x) => x.trim()) }
}

function conv({ d, n, c }: Img, k: Float32Array, b: Float32Array): Img {
  const f = b.length
  const out = new Float32Array(n * n * f)
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++)
      for (let o = 0; o < f; o++) {
        let s = b[o]
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const yy = y + dy, xx = x + dx
            if (yy < 0 || xx < 0 || yy >= n || xx >= n) continue
            for (let i = 0; i < c; i++) s += d[(yy * n + xx) * c + i] * k[(((dy + 1) * 3 + dx + 1) * c + i) * f + o]
          }
        out[(y * n + x) * f + o] = Math.max(0, s)
      }
  return { d: out, n, c: f }
}

function pool({ d, n, c }: Img): Img {
  const m = Math.floor(n / 2)
  const out = new Float32Array(m * m * c)
  for (let y = 0; y < m; y++)
    for (let x = 0; x < m; x++)
      for (let i = 0; i < c; i++) {
        const at = (yy: number, xx: number) => d[(yy * n + xx) * c + i]
        out[(y * m + x) * c + i] = Math.max(at(2 * y, 2 * x), at(2 * y, 2 * x + 1), at(2 * y + 1, 2 * x), at(2 * y + 1, 2 * x + 1))
      }
  return { d: out, n: m, c }
}

function dense(x: Float32Array, k: Float32Array, b: Float32Array) {
  return b.map((bias, o) => x.reduce((s, v, i) => s + v * k[i * b.length + o], bias))
}

export function predict({ w, classes }: Model, pixels: Float32Array) {
  let img: Img = { d: pixels, n: 28, c: 1 }
  for (let i = 0; i < 12; i += 4) img = pool(conv(conv(img, w[i], w[i + 1]), w[i + 2], w[i + 3]))
  const out = dense(dense(img.d, w[12], w[13]).map(Math.tanh), w[14], w[15])
  const max = Math.max(...out)
  const exp = out.map((v) => Math.exp(v - max))
  const sum = exp.reduce((a, b) => a + b, 0)
  return Array.from(exp, (v, i) => ({ label: classes[i], p: v / sum })).sort((a, b) => b.p - a.p)
}

// خط‌ها را مثل داده‌های QuickDraw وسط‌چین و ۲۸×۲۸ می‌کند
export function rasterize(strokes: StrokeData[], background: string): Float32Array | null {
  const ink = strokes.filter((s) => s.color !== background).flatMap((s) => s.pts)
  if (!ink.length) return null
  const xs = ink.map((p) => p[0]), ys = ink.map((p) => p[1])
  const x0 = Math.min(...xs), y0 = Math.min(...ys), bw = Math.max(...xs) - x0, bh = Math.max(...ys) - y0
  const scale = 25 / Math.max(bw, bh, 40)
  const ox = 14 - (bw * scale) / 2, oy = 14 - (bh * scale) / 2
  const img = new Float32Array(784)
  for (const s of strokes) {
    const erase = s.color === background
    const r = erase ? Math.max(0.7, (s.width * scale) / 2) : 0.7
    const pts = s.pts.map((p) => [(p[0] - x0) * scale + ox, (p[1] - y0) * scale + oy])
    for (let j = 0; j < Math.max(1, pts.length - 1); j++) {
      const [ax, ay] = pts[j], [bx, by] = pts[j + 1] ?? pts[j]
      const len = (bx - ax) ** 2 + (by - ay) ** 2
      for (let y = 0; y < 28; y++)
        for (let x = 0; x < 28; x++) {
          const px = x + 0.5, py = y + 0.5
          const t = len ? Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / len)) : 0
          const cover = Math.max(0, Math.min(1, r + 0.5 - Math.hypot(px - ax - t * (bx - ax), py - ay - t * (by - ay))))
          if (!cover) continue
          const i = y * 28 + x
          img[i] = erase ? img[i] * (1 - cover) : Math.max(img[i], cover)
        }
    }
  }
  return img
}
