import { useEffect, useRef, useState } from 'react'
import type { Tool } from './DrawingBoard'

export const PALETTE = [
  '#1b1740', '#e63950', '#ff7a1a', '#ffb703',
  '#7ac74f', '#12b5a6', '#2e86ff', '#3a3fb8',
  '#9b4dff', '#ff6fb5', '#8a5a3c', '#9aa0b5',
]

type Props = {
  tool: Tool
  onTool: (t: Tool) => void
  color: string
  onColor: (c: string) => void
  width: number
  onWidth: (w: number) => void
  onClear: () => void
  onUndo: () => void
}

const icon = 'h-5 w-5'

export default function Toolbar({ tool, onTool, color, onColor, width, onWidth, onClear, onUndo }: Props) {
  const [confirmClear, setConfirmClear] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const clear = () => {
    if (!confirmClear) {
      setConfirmClear(true)
      timer.current = window.setTimeout(() => setConfirmClear(false), 3000)
      return
    }
    window.clearTimeout(timer.current)
    setConfirmClear(false)
    onClear()
  }

  const dot = Math.max(6, Math.min(28, width))

  return (
    <div className="card flex flex-col gap-2 p-2 sm:gap-3 sm:p-4">
      <div className="flex flex-wrap items-center gap-1.5 max-sm:[&_button]:px-2 max-sm:[&_button]:py-1.5 max-sm:[&_button]:text-xs sm:gap-2">
        <button
          className={tool === 'pen' ? 'btn-lapis' : 'btn-plain'}
          aria-pressed={tool === 'pen'}
          onClick={() => onTool('pen')}
        >
          <svg viewBox="0 0 24 24" className={icon} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z" />
            <path d="M14 7l3 3" />
          </svg>
          قلم
        </button>
        <button
          className={tool === 'eraser' ? 'btn-lapis' : 'btn-plain'}
          aria-pressed={tool === 'eraser'}
          onClick={() => onTool('eraser')}
        >
          <svg viewBox="0 0 24 24" className={icon} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M7 21h12M5.5 13.5l7-7a2.1 2.1 0 0 1 3 0l3 3a2.1 2.1 0 0 1 0 3L12 20H8l-2.5-2.5a2.1 2.1 0 0 1 0-3z" />
          </svg>
          پاک‌کن
        </button>
        <button className="btn-plain ms-auto" onClick={onUndo}>
          <svg viewBox="0 0 24 24" className={icon} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 14L4 9l5-5" />
            <path d="M4 9h10a6 6 0 0 1 0 12h-3" />
          </svg>
          برگردان
        </button>
        <button className={confirmClear ? 'btn-danger' : 'btn-plain'} onClick={clear}>
          <svg viewBox="0 0 24 24" className={icon} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
          </svg>
          {confirmClear ? 'مطمئنی؟' : <><span className="sm:hidden">همه</span><span className="max-sm:hidden">پاک کردن همه</span></>}
        </button>
      </div>

      <div role="group" aria-label="رنگ‌ها" className="flex items-center gap-0 max-sm:justify-between sm:flex-wrap sm:gap-2">
        {PALETTE.map((c, i) => (
          <button
            key={c}
            aria-label={`رنگ شماره ${i + 1}`}
            aria-pressed={tool === 'pen' && color === c}
            onClick={() => {
              onColor(c)
              onTool('pen')
            }}
            className={`h-6 w-6 shrink-0 rounded-full sm:h-8 sm:w-8 border-2 border-ink transition ${
              tool === 'pen' && color === c ? 'scale-110 shadow-chunk-sm ring-2 ring-white ring-offset-2 ring-offset-ink' : ''
            }`}
            style={{ backgroundColor: c }}
          />
        ))}
        <label className="relative flex h-6 w-6 shrink-0 sm:h-8 sm:w-8 cursor-pointer items-center justify-center overflow-hidden rounded-full border-2 border-dashed border-ink bg-white text-lg font-black" title="رنگ دلخواه">
          +
          <input
            type="color"
            aria-label="انتخاب رنگ دلخواه"
            value={color}
            onChange={(e) => {
              onColor(e.target.value)
              onTool('pen')
            }}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </label>
      </div>

      <div className="flex items-center gap-3">
        <label htmlFor="pen-width" className="shrink-0 text-sm font-bold">
          ضخامت
        </label>
        <input
          id="pen-width"
          type="range"
          min={2}
          max={40}
          value={width}
          onChange={(e) => onWidth(Number(e.target.value))}
          className="h-2 w-full accent-lapis"
        />
        <span className="flex h-9 w-9 shrink-0 items-center justify-center" aria-hidden="true">
          <span
            className="rounded-full border border-ink"
            style={{ width: dot, height: dot, backgroundColor: tool === 'eraser' ? '#fff' : color }}
          />
        </span>
      </div>
    </div>
  )
}
