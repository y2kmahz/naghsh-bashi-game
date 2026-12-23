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

// retry: تلاش دوم، وقتی کسی هنوز حدس نزده؛ آینه‌ای، بزرگ‌تر و با ترتیب برعکس
export function planStrokes(art: string, seed: string, retry = false): Timed[] {
  const rnd = random(retry ? `${seed}-2` : seed)
  const scale = retry ? rnd(5.8, 6.6) : rnd(4.2, 5.2)
  const flip = retry ? -1 : 1
  const cx = rnd(330, 470)
  const cy = rnd(270, 330)
  const tilt = rnd(-0.09, 0.09)
  const stretch = rnd(0.85, 1.18)
  const width = Math.round(retry ? rnd(8, 11) : rnd(5, 8))
  let time = rnd(1, 3)
  const out: Timed[] = []

  const add = (color: string, path: number[][], w = width) => {
    const dx = rnd(-7, 7)
    const dy = rnd(-7, 7)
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
        const y = ay + ((by - ay) * j) / steps - 50
        // لرزش دست
        const wob = Math.sin(length / 9 + phase) * 3.5
        pts.push([
          Math.round(cx + (x * Math.cos(tilt) - y * Math.sin(tilt)) * scale + dx + wob + rnd(-1.5, 1.5)),
          Math.round(cy + (x * Math.sin(tilt) + y * Math.cos(tilt)) * scale + dy + wob + rnd(-1.5, 1.5)),
        ])
        length += d / steps
      }
    }
    const duration = (length * scale) / rnd(190, 330) + 0.3
    out.push({ sid: `b${out.length}`, color, width: w, pts, from: time, to: time + duration })
    time += duration + rnd(0.2, 1.3)
  }

  const shapes = art.split(';')
  if (retry) shapes.reverse()
  const slip = Math.floor(rnd(1, shapes.length))
  shapes.forEach((shape, index) => {
    const [kind, ...rest] = shape.split(' ')
    const [type, c] = kind.split(':')
    const color = COLORS[c || 'k']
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
  return out
}

// نقاشی کاملِ هر لحظه: اول تلاش اول، بعد پاک کردن و کشیدن دوباره
export function artTimeline(art: string, seed: string) {
  const first = planStrokes(art, seed)
  const second = planStrokes(art, seed, true)
  const clearAt = Math.max(28, Math.max(...first.map((s) => s.to)) + 7)
  const restart = clearAt + 2.5
  return (t: number): StrokeData[] => {
    if (t < clearAt) return visibleStrokes(first, t)
    return visibleStrokes(second, t - restart)
  }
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
