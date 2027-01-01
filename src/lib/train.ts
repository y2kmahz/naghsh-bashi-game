import { embed, packVec, parseModel, rasterize, strokesFromSvg, type Model } from './doodle'
import type { StrokeData } from './types'

let model: Promise<Model> | null = null
const get = async (url: string) => {
  const res = await fetch(url)
  if (!res.ok) throw new Error(url)
  return res
}

/** اثر انگشت یک نقاشی ذخیره‌شده؛ برای تخته‌ی خالی null */
export async function vectorOf(svgUrl: string) {
  return vectorFromStrokes(strokesFromSvg(await (await get(svgUrl)).text()))
}

export async function vectorFromStrokes(strokes: StrokeData[]) {
  model ??= Promise.all([get('/doodle/group1-shard1of1.bin').then((r) => r.arrayBuffer()), get('/doodle/class_names.txt').then((r) => r.text())])
    .then(([buf, names]) => parseModel(buf, names))
    .catch((e) => { model = null; throw e })
  const img = rasterize(strokes, '#fffdf8')
  return img ? packVec(embed(await model, img)) : null
}

const PALETTE: [string, number, number, number][] = [
  ['k', 29, 27, 58], ['r', 224, 71, 91], ['g', 46, 158, 91], ['b', 47, 111, 214], ['y', 232, 178, 30],
  ['o', 239, 125, 35], ['n', 138, 90, 51], ['p', 162, 79, 184], ['s', 122, 122, 140],
]
const letter = (hex: string) => {
  const v = parseInt(hex.slice(1), 16)
  const d = (p: (typeof PALETTE)[number]) => (p[1] - (v >> 16)) ** 2 + (p[2] - ((v >> 8) & 255)) ** 2 + (p[3] - (v & 255)) ** 2
  return PALETTE.reduce((best, p) => (d(p) < d(best) ? p : best))[0]
}

/** نقاشی ذخیره‌شده را به «طرح ربات» تبدیل می‌کند (مختصات ۰ تا ۱۰۰) */
export async function artOf(svgUrl: string): Promise<string | null> {
  return artFromStrokes(strokesFromSvg(await (await get(svgUrl)).text()))
}

export function artFromStrokes(strokes: StrokeData[]): string | null {
  let lines: { color: string; pts: number[][] }[] = []
  for (const s of strokes) {
    if (s.color !== '#fffdf8') { lines.push({ color: s.color, pts: s.pts }); continue }
    // پاک‌کن: نقطه‌های زیرش از خط‌های قبلی برداشته می‌شوند
    const erased = (p: number[]) => s.pts.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < s.width / 2)
    lines = lines.flatMap((l) => {
      const parts: number[][][] = [[]]
      for (const p of l.pts) erased(p) ? parts.push([]) : parts[parts.length - 1].push(p)
      return parts.filter((x) => x.length).map((pts) => ({ color: l.color, pts }))
    })
  }
  const all = lines.flatMap((l) => l.pts)
  if (all.length < 2) return null
  const xs = all.map((p) => p[0]), ys = all.map((p) => p[1])
  const x = Math.min(...xs), y = Math.min(...ys)
  const side = Math.max(Math.max(...xs) - x, Math.max(...ys) - y, 1)
  const to = (v: number, min: number, size: number) => Math.round(((v - min) / side) * 80 + 50 - (size / side) * 40)
  // فاصله‌ی نقطه‌ها آن‌قدر بزرگ می‌شود تا طرح کوتاه بماند
  for (let gap = side / 40; ; gap *= 1.5) {
    const art = lines.map((l) => {
      const keep = l.pts.filter((_, i) => i === 0 || i === l.pts.length - 1 || Math.floor(length(l.pts, i) / gap) > Math.floor(length(l.pts, i - 1) / gap))
      const pts = keep.length > 1 ? keep : [keep[0], keep[0]]
      return `l:${letter(l.color)} ${pts.map((p) => `${to(p[0], x, Math.max(...xs) - x)} ${to(p[1], y, Math.max(...ys) - y)}`).join(' ')}`
    }).join(';')
    if (art.length <= 3500) return art
    if (gap > side) return null
  }
}
const length = (pts: number[][], end: number) => {
  let sum = 0
  for (let i = 1; i <= end; i++) sum += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
  return sum
}
