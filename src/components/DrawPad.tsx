import { useEffect, useRef, useState } from 'react'
import { artFromStrokes, vectorFromStrokes } from '../lib/train'
import type { StrokeData } from '../lib/types'

const COLORS = ['#1d1b3a', '#e0475b', '#2e9e5b', '#2f6fd6', '#e8b21e', '#ef7d23', '#8a5a33', '#a24fb8']
type Slot = { slot: number; art: string }

/** پیش‌نمایش طرح (مختصات ۰ تا ۱۰۰) */
function Preview({ art }: { art: string }) {
  return (
    <svg viewBox="0 0 100 100" className="aspect-square w-full bg-white">
      {art.split(';').map((shape, i) => {
        const [kind, ...v] = shape.split(' ')
        const color = COLORS['krgbyonp'.indexOf(kind.split(':')[1] ?? 'k')] ?? '#777'
        return <polyline key={i} points={v.join(' ')} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      })}
    </svg>
  )
}

export default function DrawPad({ word, close }: { word: string; close: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [strokes, setStrokes] = useState<StrokeData[]>([])
  const [color, setColor] = useState(COLORS[0])
  const [slot, setSlot] = useState(1)
  const [saved, setSaved] = useState<Slot[]>([])
  const [busy, setBusy] = useState(false)
  const drawing = useRef(false)

  const call = async (body?: object) => {
    const res = await fetch(body ? '/api/admin/draw' : `/api/admin/draw?word=${encodeURIComponent(word)}`, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ word, ...body }) } : undefined).catch(() => null)
    if (!res?.ok) return window.alert('انجام نشد. دوباره تلاش کن.')
    const list = (await res.json()) as Slot[]
    setSaved(list)
    setSlot([1, 2, 3, 4, 5].find((n) => !list.some((s) => s.slot === n)) ?? slot)
  }
  useEffect(() => { void call() }, [word])

  useEffect(() => {
    const ctx = canvas.current!.getContext('2d')!
    ctx.fillStyle = '#fffdf8'
    ctx.fillRect(0, 0, 800, 600)
    ctx.lineCap = ctx.lineJoin = 'round'
    for (const s of strokes) {
      ctx.strokeStyle = s.color
      ctx.lineWidth = s.width
      ctx.beginPath()
      s.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
      if (s.pts.length === 1) ctx.lineTo(s.pts[0][0] + 0.1, s.pts[0][1])
      ctx.stroke()
    }
  }, [strokes])

  const point = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect()
    return [Math.round(((e.clientX - r.left) / r.width) * 800), Math.round(((e.clientY - r.top) / r.height) * 600)]
  }
  const save = async () => {
    setBusy(true)
    const art = artFromStrokes(strokes)
    const vec = await vectorFromStrokes(strokes).catch(() => null)
    if (art && vec) {
      await call({ action: 'save', slot, art, vec })
      setStrokes([])
    } else window.alert('ذخیره نشد؛ یک نقاشی ساده‌تر بکش.')
    setBusy(false)
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-ink/60 p-2 sm:items-center">
      <div role="dialog" aria-modal="true" className="card max-h-[96dvh] w-full max-w-lg space-y-2 overflow-y-auto p-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-black">✏️ «{word}»</h2>
          <button className="btn-plain px-3 py-1 text-sm" onClick={close}>بستن</button>
        </div>
        <div className="grid grid-cols-5 gap-1">
          {[1, 2, 3, 4, 5].map((n) => {
            const item = saved.find((s) => s.slot === n)
            return (
              <div key={n} className={`rounded-lg border-2 p-0.5 text-center ${slot === n ? 'border-lapis bg-saffron-soft' : 'border-ink/30'}`}>
                <button className="block w-full" aria-label={`طرح ${n}`} onClick={() => setSlot(n)}>
                  {item ? <Preview art={item.art} /> : <span className="flex aspect-square items-center justify-center text-ink/40">{n}</span>}
                </button>
                {item && <button className="text-xs font-bold text-anar" onClick={() => window.confirm('این طرح حذف شود؟') && void call({ action: 'delete', slot: n })}>حذف</button>}
              </div>
            )
          })}
        </div>
        <canvas
          ref={canvas} width={800} height={600} className="w-full touch-none rounded-xl border-2 border-ink"
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drawing.current = true; setStrokes((l) => [...l, { color, width: 10, pts: [point(e)] } as StrokeData]) }}
          onPointerMove={(e) => { if (!drawing.current) return; const p = point(e); setStrokes((l) => [...l.slice(0, -1), { ...l[l.length - 1], pts: [...l[l.length - 1].pts, p] } as StrokeData]) }}
          onPointerUp={() => (drawing.current = false)}
          onPointerCancel={() => (drawing.current = false)}
        />
        <div className="flex flex-wrap items-center gap-1.5">
          {COLORS.map((c) => <button key={c} aria-label="رنگ" className={`h-7 w-7 rounded-full border-2 ${color === c ? 'scale-110 border-ink' : 'border-white'}`} style={{ background: c }} onClick={() => setColor(c)} />)}
          <button className="btn-plain px-2 py-1 text-xs" onClick={() => setStrokes(strokes.slice(0, -1))}>برگردان</button>
          <button className="btn-plain px-2 py-1 text-xs" onClick={() => setStrokes([])}>پاک</button>
        </div>
        <button className="btn-primary w-full py-2" disabled={busy || !strokes.length} onClick={() => void save()}>ذخیره در طرح {slot.toLocaleString('fa-IR')}</button>
      </div>
    </div>
  )
}
