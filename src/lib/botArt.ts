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
export function planStrokes(art: string, seed: string, attempt = 1): Timed[] {
  const rnd = random(attempt === 1 ? seed : `${seed}-${attempt}`)
  const retry = attempt === 2
  const last = attempt === 3
  // سبک هر دور: اندازه، کشیدگی، کجی، جهت و ترتیب کشیدن فرق می‌کند (در هر سه تلاش یکی است)
  const style = random(`${seed}-style`)
  const mirror = style() < 0.5 ? -1 : 1
  const wide = style(0.72, 1.32)
  const tall = style(0.72, 1.28)
  const lean = style(-0.22, 0.22)
  const order = Math.floor(style(0, 3))
  const ink = style() < 0.3 ? ['#2f6fd6', '#8a5a33', '#7a7a8c'][Math.floor(style(0, 3))] : COLORS.k
  const scale = retry ? rnd(5.0, 5.8) : last ? rnd(4.6, 5.0) : rnd(3.4, 4.8)
  const flip = retry ? -mirror : mirror
  const cx = last ? rnd(310, 350) : rnd(330, 470)
  const cy = rnd(270, 330)
  const tilt = rnd(-0.07, 0.07) + lean
  const stretch = wide
  const width = Math.round(retry ? rnd(13, 16) : last ? rnd(15, 19) : rnd(10, 15))
  let time = rnd(1, 3)
  const out: Timed[] = []

  const add = (color: string, path: number[][], w = width) => {
    // گاهی خط دقیق سر جایش نمی‌نشیند
    const sloppy = rnd() < 0.3
    const dx = rnd(-7, 7) * (sloppy ? 3 : 1)
    const dy = rnd(-7, 7) * (sloppy ? 3 : 1)
    const shake = rnd(2.5, sloppy ? 9 : 5)
    const phase = rnd(0, 6)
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
        // لرزش دست
        const wob = Math.sin(length / 9 + phase) * shake
        pts.push([
          Math.round(cx + (x * Math.cos(tilt) - y * Math.sin(tilt)) * scale + dx + wob + rnd(-1.5, 1.5)),
          Math.round(cy + (x * Math.sin(tilt) + y * Math.cos(tilt)) * scale + dy + wob + rnd(-1.5, 1.5)),
        ])
        length += d / steps
      }
    }
    const duration = (length * scale) / (rnd() < 0.25 ? rnd(90, 150) : rnd() < 0.35 ? rnd(380, 520) : rnd(190, 330)) + 0.3
    out.push({ sid: `b${out.length}`, color, width: w, pts, from: time, to: time + duration })
    time += duration + rnd(0.2, 1.3)
  }

  // یک کلمه می‌تواند چند طرح داشته باشد (جدا با |)؛ هر دور یکی انتخاب می‌شود
  const variants = art.split('|')
  const shapes = variants[Math.floor(random(`${seed}-v`)() * variants.length)].split(';')
  if (order === 1) shapes.reverse()
  else if (order === 2) shapes.push(...shapes.splice(0, Math.ceil(shapes.length / 2)))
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
    if (type === 'l') {
      for (let i = 0; i < v.length; i += 2) path.push([v[i], v[i + 1]])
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
    if (index === slip && rnd() < 0.45) {
      const wrong = [path[0], [path[0][0] + rnd(-25, 25), path[0][1] + rnd(-25, 25)]]
      const before = out.length
      add(color, wrong)
      const bad = out[before].pts
      out.push({ sid: `b${out.length}`, color: '#fffdf8', width: width * 3, pts: bad, from: time, to: time + 0.6 })
      time += 1.4
    }
    add(color, path)
  })
  if (last) {
    add(COLORS.r, [[118, 18], [99, 34]])
    add(COLORS.r, [[99, 22], [99, 34], [111, 34]])
  }
  return out
}

// نقاشی کاملِ هر لحظه: تلاش اول، پاک کردن و تلاش دوم، و در آخر تلاش سوم
export function artTimeline(art: string, seed: string) {
  // هر تلاش در بازه‌ی خودش جا می‌شود تا سومی هم پیش از پایان دور تمام شود
  const fit = (attempt: number, start: number, end: number) => {
    const plan = planStrokes(art, seed, attempt)
    const length = Math.max(...plan.map((s) => s.to))
    const k = Math.min(1, (end - start) / length)
    return plan.map((s) => ({ ...s, from: start + s.from * k, to: start + s.to * k }))
  }
  const done = (plan: Timed[]) => Math.max(...plan.map((s) => s.to))
  const first = fit(1, 0, 25)
  const clear1 = Math.max(27, done(first) + 6)
  const second = fit(2, clear1 + 2, 50)
  const clear2 = Math.max(54, done(second) + 6)
  const third = fit(3, clear2 + 2, 80)
  return (t: number): StrokeData[] => visibleStrokes(t < clear1 ? first : t < clear2 ? second : third, t)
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
