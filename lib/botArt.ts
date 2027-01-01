import type { StrokeData } from './types'

export type ArtPlan = { art: string; seed: string; elapsed: number }
type Timed = StrokeData & { from: number; to: number }

const COLORS: Record<string, string> = {
  k: '#1d1b3a', r: '#e0475b', g: '#2e9e5b', b: '#2f6fd6', y: '#e8b21e', o: '#ef7d23', n: '#8a5a33', p: '#a24fb8', s: '#7a7a8c',
}

// عدد تصادفیِ تکرارپذیر تا همه‌ی بازیکنان یک نقاشی ببینند
function random(seed: string) {
  let h = 2166136261
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return (min = 0, max = 1) => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) + 0x6d2b79f5
    return min + (((h ^ (h >>> 13)) >>> 0) / 4294967296) * (max - min)
  }
}

// try 1: اولین تلاش. try 2: آینه‌ای، بزرگ‌تر، ترتیب برعکس.
// try 3: پررنگ و درشت، شکل اصلی دوبار، با فلشی که به نقاشی اشاره می‌کند
// طرح‌های آموزشی نقطه‌های ریز و پله‌پله دارند؛ صاف می‌شوند (گوشه‌های طرح‌های آماده دست نمی‌خورد)
function smooth(path: number[][]) {
  const length = path.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - path[i][0], p[1] - path[i][1]), 0)
  if (path.length < 8 || length / (path.length - 1) > 7) return path
  let out = path
  for (let pass = 0; pass < 3; pass++)
    out = out.map((p, i) => (i === 0 || i === out.length - 1 ? p : [(out[i - 1][0] + 2 * p[0] + out[i + 1][0]) / 4, (out[i - 1][1] + 2 * p[1] + out[i + 1][1]) / 4]))
  return out
}

export function planStrokes(art: string, seed: string, attempt = 1): Timed[] {
  const rnd = random(attempt === 1 ? seed : `${seed}-${attempt}`)
  // تلاش‌ها به سه روش تکرار می‌شوند: معمولی، برعکس، و اول بزرگ‌ها
  const retry = (attempt - 1) % 3 === 1
  const last = (attempt - 1) % 3 === 2
  // سبک هر دور: اندازه، کشیدگی، کجی، جهت و ترتیب کشیدن فرق می‌کند (در هر سه تلاش یکی است)
  const style = random(`${seed}-style`)
  const mirror = style() < 0.5 ? -1 : 1
  const wide = style(0.92, 1.1)
  const tall = style(0.93, 1.07)
  const ink = COLORS.k
  const scale = retry ? rnd(4.8, 5.4) : last ? rnd(4.6, 5.0) : rnd(4.0, 4.8)
  const flip = retry ? -mirror : mirror
  const cx = rnd(350, 450)
  const cy = rnd(280, 320)
  const tilt = rnd(-0.04, 0.04)
  const stretch = wide
  const width = Math.round(retry ? rnd(10, 12) : last ? rnd(11, 13) : rnd(9, 12))
  let time = rnd(1.5, 3)
  const out: Timed[] = []

  const add = (color: string, path: number[][], careful = true) => {
    const w = width
    const dx = rnd(-2, 2)
    const dy = rnd(-2, 2)
    const pts: number[][] = []
    let length = 0
    for (let i = 1; i < path.length; i++) {
      const [ax, ay] = path[i - 1]
      const [bx, by] = path[i]
      const d = Math.hypot(bx - ax, by - ay)
      const steps = Math.max(1, Math.round(d / 2.5))
      for (let j = i === 1 ? 0 : 1; j <= steps; j++) {
        const x = (ax + ((bx - ax) * j) / steps - 50) * stretch * flip
        const y = (ay + ((by - ay) * j) / steps - 50) * tall
        pts.push([
          Math.round(cx + (x * Math.cos(tilt) - y * Math.sin(tilt)) * scale + dx),
          Math.round(cy + (x * Math.sin(tilt) + y * Math.cos(tilt)) * scale + dy),
        ])
        length += d / steps
      }
    }
    const duration = (length * scale) / (careful ? rnd(130, 230) : rnd(240, 380)) + 0.35
    out.push({ sid: `b${out.length}`, color, width: w, pts, from: time, to: time + duration })
    // مکث دست بین خط‌ها، و گاهی کمی فکر کردن
    time += duration + (rnd() < 0.15 ? rnd(1.2, 2.2) : rnd(0.3, 0.9))
  }

  // یک کلمه می‌تواند چند طرح داشته باشد (جدا با |)؛ هر دور یکی انتخاب می‌شود
  const variants = art.split('|')
  // هر تلاش از یک طرحِ دیگر (اگر بیش از یکی باشد)
  const shapes = variants[(Math.floor(random(`${seed}-v`)() * variants.length) + attempt - 1) % variants.length].split(';')
  if (retry) shapes.reverse()
  // تلاش سوم: اول شکل‌های بزرگ، و پررنگ‌کردنِ اولین شکل
  if (last) {
    shapes.sort((a, b) => b.length - a.length)
    shapes.splice(1, 0, shapes[0])
  }
  const slip = Math.floor(rnd(1, shapes.length))
  shapes.forEach((shape, index) => {
    const [kind, ...rest] = shape.split(' ')
    const [type, c] = kind.split(':')
    const color = c ? COLORS[c] : ink
    const v = rest.map(Number)
    let path: number[][] = []
    let careful = true
    if (type === 'l') {
      for (let i = 0; i < v.length; i += 2) path.push([v[i], v[i + 1]])
      const smoothed = smooth(path)
      careful = smoothed === path // فقط طرح‌های آموزشی صاف می‌شوند
      path = smoothed
    } else {
      // دایره‌ها از جای تصادفی شروع می‌شوند و دقیق بسته نمی‌شوند
      const start = type === 'e' ? rnd(0, 360) : v[4]
      const end = type === 'e' ? start + rnd(345, 385) : v[5]
      for (let i = 0; i <= 24; i++) {
        const a = ((start + ((end - start) * i) / 24) * Math.PI) / 180
        path.push([v[0] + v[2] * Math.cos(a), v[1] + v[3] * Math.sin(a)])
      }
    }
    // گاهی یک خط اشتباه می‌کشد و پاکش می‌کند
    if (index === slip && rnd() < 0.1) {
      const wrong = [path[0], [path[0][0] + rnd(-25, 25), path[0][1] + rnd(-25, 25)]]
      const before = out.length
      add(color, wrong)
      const bad = out[before].pts
      out.push({ sid: `b${out.length}`, color: '#fffdf8', width: width * 3, pts: bad, from: time, to: time + 0.6 })
      time += 1.4
    }
    add(color, path, careful)
  })
  if (last) {
    add(COLORS.r, [[118, 18], [99, 34]])
    add(COLORS.r, [[99, 22], [99, 34], [111, 34]])
  }
  return out
}

// نقاشی کاملِ هر لحظه: اگر کسی حدس نزند، پاک می‌شود و یک مدل دیگر کشیده می‌شود
export function artTimeline(art: string, seed: string) {
  const tries: { plan: Timed[]; end: number }[] = []
  let start = 0
  while (start < 70) {
    const plan = planStrokes(art, seed, tries.length + 1)
    const length = Math.max(...plan.map((s) => s.to))
    const k = Math.min(1, 28 / length)
    const moved = plan.map((s) => ({ ...s, from: start + s.from * k, to: start + s.to * k }))
    // چند ثانیه فرصت حدس زدن، بعد تلاش بعدی
    const end = Math.max(start + length * k + 5, start + 14)
    tries.push({ plan: moved, end })
    start = end + 0.8
  }
  const at = (t: number): StrokeData[] => visibleStrokes((tries.find((x) => t < x.end) ?? tries[tries.length - 1]).plan, t)
  /** لحظه‌ی شروع تلاش بعدی (اگر باشد) */
  at.next = (t: number) => {
    const i = tries.findIndex((x) => t < x.end)
    return i >= 0 && i < tries.length - 1 ? tries[i].end + 0.8 : null
  }
  return at
}

export function visibleStrokes(plan: Timed[], t: number): StrokeData[] {
  return plan
    .filter((s) => t > s.from)
    .map(({ sid, color, width, pts, from, to }) => ({
      sid,
      color,
      width,
      pts: t >= to ? pts : pts.slice(0, Math.max(1, Math.floor((pts.length * (t - from)) / (to - from)))),
    }))
}
