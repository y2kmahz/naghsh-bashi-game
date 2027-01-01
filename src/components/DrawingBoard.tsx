import {
  forwardRef,
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { StrokeData } from '../lib/types'
import { uploadDrawing } from '../lib/worker'
import { artTimeline, type ArtPlan } from '../lib/botArt'

export const BOARD_W = 800
export const BOARD_H = 600
export const BOARD_BG = '#fffdf8'

export type Tool = 'pen' | 'eraser'

type Stroke = StrokeData & { d: string }

export type BoardHandle = {
  clear: () => void
  undo: () => void
  handleDraw: (payload: any) => void
  handleSyncRequest: (payload: any) => void
}

type Props = {
  roundKey: string
  painterId: string
  myId: string
  canDraw: boolean
  tool: Tool
  color: string
  width: number
  subscribed: boolean
  send: (event: 'draw' | 'sync', payload: unknown) => void
  art?: ArtPlan | null
  /** ربات دارد «تایپ می‌کند»، پس نقاشی‌اش می‌ایستد */
  artPaused?: boolean
  /** هر بار زیاد شود، ربات همان لحظه سراغ مدل بعدی می‌رود */
  artSkip?: number
  onInk?: (ink: number, strokes: StrokeData[]) => void
  children?: ReactNode
}

function toPath(pts: number[][]): string {
  if (pts.length === 0) return ''
  if (pts.length === 1) return `M${pts[0][0]} ${pts[0][1]}l0.01 0`
  let d = `M${pts[0][0]} ${pts[0][1]}`
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2
    const my = (pts[i][1] + pts[i + 1][1]) / 2
    d += `Q${pts[i][0]} ${pts[i][1]} ${mx} ${my}`
  }
  const last = pts[pts.length - 1]
  return d + `L${last[0]} ${last[1]}`
}

const StrokePath = memo(function StrokePath({ d, color, width }: { d: string; color: string; width: number }) {
  return <path d={d} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
})

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3)

const DrawingBoard = forwardRef<BoardHandle, Props>(function DrawingBoard(
  { roundKey, painterId, myId, canDraw, tool, color, width, subscribed, send, art, artPaused, artSkip = 0, onInk, children },
  ref,
) {
  const isPainter = painterId === myId
  const svgRef = useRef<SVGSVGElement>(null)
  const strokesRef = useRef<Stroke[]>([])
  const currentRef = useRef<Stroke | null>(null)
  const pendingRef = useRef<{ stroke: StrokeData; start: boolean } | null>(null)
  const rafRef = useRef<number | null>(null)
  const restoreFromRef = useRef<string | null>(null)
  const [, setTick] = useState(0)

  const scheduleRender = useCallback(() => {
    if (rafRef.current !== null) return
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null
      setTick((n) => n + 1)
    })
  }, [])

  useEffect(
    () => () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    },
    [],
  )

  // پایان دور (بوم عوض می‌شود): نقاشی نهایی برای آرشیو فرستاده می‌شود
  useEffect(
    () => () => {
      if (strokesRef.current.length > 0) uploadDrawing(roundKey, strokesRef.current, isPainter)
    },
    [roundKey, isPainter],
  )

  const upsert = useCallback((s: StrokeData, replace: boolean) => {
    const list = strokesRef.current
    const existing = list.find((x) => x.sid === s.sid)
    if (existing) {
      existing.pts = replace ? s.pts : existing.pts.concat(s.pts)
      existing.d = toPath(existing.pts)
    } else {
      list.push({ sid: s.sid, color: s.color, width: s.width, pts: s.pts.slice(), d: toPath(s.pts) })
    }
  }, [])

  const flush = useCallback(() => {
    const p = pendingRef.current
    if (!p || p.stroke.pts.length === 0) return
    const { stroke, start } = p
    pendingRef.current = { stroke: { ...stroke, pts: [] }, start: false }
    send('draw', {
      kind: 'stroke',
      rid: roundKey,
      from: myId,
      sid: stroke.sid,
      color: stroke.color,
      width: stroke.width,
      pts: stroke.pts,
      start,
    })
  }, [send, roundKey, myId])

  // نقاش هر ~۹۰ میلی‌ثانیه نقطه‌های جدید را می‌فرستد
  useEffect(() => {
    if (!isPainter) return
    const id = window.setInterval(flush, 90)
    return () => window.clearInterval(id)
  }, [isPainter, flush])

  // کل نقاشی را در چند بسته می‌فرستیم تا از حد اندازه‌ی پیام نگذرد
  const sendChunks = useCallback(
    (kind: 'full' | 'restore') => {
      const chunks: StrokeData[][] = []
      let cur: StrokeData[] = []
      let count = 0
      for (const s of strokesRef.current) {
        if (count + s.pts.length > 2500 && cur.length) {
          chunks.push(cur)
          cur = []
          count = 0
        }
        cur.push({ sid: s.sid, color: s.color, width: s.width, pts: s.pts })
        count += s.pts.length
      }
      chunks.push(cur)
      chunks.forEach((strokes, i) => send('draw', { kind, rid: roundKey, from: myId, reset: i === 0, strokes }))
    },
    [send, roundKey, myId],
  )

  useImperativeHandle(
    ref,
    () => ({
      clear() {
        flush()
        strokesRef.current = []
        currentRef.current = null
        pendingRef.current = null
        send('draw', { kind: 'clear', rid: roundKey, from: myId })
        scheduleRender()
      },
      undo() {
        flush()
        const removed = strokesRef.current.pop()
        if (!removed) return
        currentRef.current = null
        pendingRef.current = null
        send('draw', { kind: 'undo', rid: roundKey, from: myId, sid: removed.sid })
        scheduleRender()
      },
      handleDraw(p) {
        if (!p || p.rid !== roundKey) return
        // نقاشی که صفحه را رفرش کرده، نقاشی‌اش را از اولین حدس‌زننده‌ای که جواب بدهد بازمی‌گرداند
        if (isPainter) {
          if (p.kind !== 'restore' || (strokesRef.current.length > 0 && p.reset)) return
          if (p.reset) restoreFromRef.current = p.from
          if (restoreFromRef.current !== p.from) return
          for (const s of (p.strokes ?? []) as StrokeData[]) upsert(s, true)
          scheduleRender()
          return
        }
        if (p.from !== painterId) return
        if (p.kind === 'clear') {
          strokesRef.current = []
        } else if (p.kind === 'undo') {
          strokesRef.current = strokesRef.current.filter((s) => s.sid !== p.sid)
        } else if (p.kind === 'stroke') {
          upsert({ sid: p.sid, color: p.color, width: p.width, pts: p.pts ?? [] }, false)
        } else if (p.kind === 'full') {
          if (p.reset) strokesRef.current = []
          for (const s of (p.strokes ?? []) as StrokeData[]) upsert(s, true)
        }
        scheduleRender()
      },
      handleSyncRequest(p) {
        if (!p || p.rid !== roundKey) return
        // درخواست بازیابی از طرف نقاش: حدس‌زننده‌ها نقاشی‌ای را که دارند برایش می‌فرستند
        if (p.restore) {
          if (isPainter || strokesRef.current.length === 0) return
          sendChunks('restore')
          return
        }
        if (!isPainter) return
        sendChunks('full')
      },
    }),
    [flush, send, sendChunks, roundKey, myId, painterId, isPainter, upsert, scheduleRender],
  )

  // نقاش بعد از رفرش: نقاشی‌اش را از حدس‌زننده‌ها می‌خواهد
  useEffect(() => {
    if (!isPainter || !subscribed) return
    const id = window.setTimeout(() => {
      if (strokesRef.current.length === 0) send('sync', { rid: roundKey, from: myId, restore: true })
    }, 1500)
    return () => window.clearTimeout(id)
  }, [isPainter, subscribed, send, roundKey, myId])

  // حدس‌زننده در صورت خالی بودن بوم، هر چند ثانیه نقاشی را از نقاش می‌خواهد
  useEffect(() => {
    if (isPainter || !subscribed) return
    const ask = () => {
      if (strokesRef.current.length === 0) send('sync', { rid: roundKey, from: myId })
    }
    ask()
    const id = window.setInterval(ask, 4000)
    const onVisible = () => {
      if (document.visibilityState === 'visible') send('sync', { rid: roundKey, from: myId })
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [isPainter, subscribed, send, roundKey, myId])

  // نقاشیِ آماده (بدون نقاشِ زنده) همین‌جا کم‌کم کشیده می‌شود
  const artKey = art?.art
  const pausedRef = useRef(false)
  pausedRef.current = !!artPaused
  const skipRef = useRef(artSkip)
  skipRef.current = artSkip
  useEffect(() => {
    if (!art) return
    const at = artTimeline(art.art, art.seed)
    let t0 = Date.now() - art.elapsed * 1000
    let frozen = 0
    let skipped = skipRef.current
    const id = window.setInterval(() => {
      if (!pausedRef.current) frozen = 0
      else if (frozen < 70) { frozen++; t0 += 100; return } // حداکثر ۷ ثانیه
      if (skipRef.current > skipped) {
        const now = (Date.now() - t0) / 1000
        const next = at.next(now)
        if (next !== null) t0 -= (next - now) * 1000
      }
      skipped = skipRef.current
      strokesRef.current = at((Date.now() - t0) / 1000).map((s) => ({ ...s, d: toPath(s.pts) }))
      scheduleRender()
    }, 100)
    return () => window.clearInterval(id)
    // فقط با عوض شدن طرح دوباره ساخته می‌شود
  }, [artKey, scheduleRender]) // eslint-disable-line react-hooks/exhaustive-deps

  // مقدارِ کشیده‌شده (طول خط‌های قلم، بدون پاک‌کن) هر چند ثانیه گزارش می‌شود
  const onInkRef = useRef(onInk)
  onInkRef.current = onInk
  useEffect(() => {
    if (!isPainter) return
    let last = 0
    const id = window.setInterval(() => {
      let ink = 0
      for (const s of strokesRef.current) {
        if (s.color === BOARD_BG) continue
        for (let i = 1; i < s.pts.length; i++) ink += Math.hypot(s.pts[i][0] - s.pts[i - 1][0], s.pts[i][1] - s.pts[i - 1][1])
      }
      ink = Math.round(ink)
      if (ink === last || !onInkRef.current) return
      last = ink
      onInkRef.current(ink, strokesRef.current)
    }, 3000)
    return () => window.clearInterval(id)
  }, [isPainter])

  const toPoint = (e: React.PointerEvent): number[] => {
    const r = svgRef.current!.getBoundingClientRect()
    const x = ((e.clientX - r.left) / r.width) * BOARD_W
    const y = ((e.clientY - r.top) / r.height) * BOARD_H
    return [Math.round(Math.min(BOARD_W, Math.max(0, x))), Math.round(Math.min(BOARD_H, Math.max(0, y)))]
  }

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!canDraw) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    flush()
    const p = toPoint(e)
    const stroke: Stroke = {
      sid: uid(),
      color: tool === 'eraser' ? BOARD_BG : color,
      width: tool === 'eraser' ? Math.round(width * 1.8) : width,
      pts: [p],
      d: toPath([p]),
    }
    strokesRef.current.push(stroke)
    currentRef.current = stroke
    pendingRef.current = {
      stroke: { sid: stroke.sid, color: stroke.color, width: stroke.width, pts: [p] },
      start: true,
    }
    scheduleRender()
  }

  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const s = currentRef.current
    if (!s || !canDraw) return
    const p = toPoint(e)
    const last = s.pts[s.pts.length - 1]
    if (Math.abs(p[0] - last[0]) + Math.abs(p[1] - last[1]) < 2) return
    s.pts.push(p)
    s.d = toPath(s.pts)
    pendingRef.current?.stroke.pts.push(p)
    scheduleRender()
  }

  const endStroke = () => {
    if (!currentRef.current) return
    currentRef.current = null
    flush()
  }

  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border-2 border-ink bg-[#fffdf8] shadow-chunk">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${BOARD_W} ${BOARD_H}`}
        className={`block h-full w-full select-none ${canDraw ? 'cursor-crosshair' : ''}`}
        style={{ touchAction: canDraw ? 'none' : 'auto' }}
        role="img"
        aria-label="بوم نقاشی"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endStroke}
        onPointerCancel={endStroke}
      >
        <rect width={BOARD_W} height={BOARD_H} fill={BOARD_BG} />
        {strokesRef.current.map((s) => (
          <StrokePath key={s.sid} d={s.d} color={s.color} width={s.width} />
        ))}
      </svg>
      {children}
    </div>
  )
})

export default DrawingBoard
