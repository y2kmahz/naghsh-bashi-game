import { useState } from 'react'
import { toFa } from '../lib/persian'

type Props = {
  words: string[]
  secondsLeft: number
  busy: boolean
  onPick: (w: string) => void
  onCustom?: (w: string) => void
}

export default function WordPicker({ words, secondsLeft, busy, onPick, onCustom }: Props) {
  const [own, setOwn] = useState('')
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/70 p-3 sm:absolute sm:z-10 sm:p-6">
      <div className="card pop-in max-h-[90dvh] w-full sm:max-h-full max-w-lg overflow-auto p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-xl font-black">{onCustom ? 'کلمه‌ی خودت یا یکی از این‌ها' : 'یکی از کلمه‌ها را بکش'}</h2>
          <span className="rounded-lg border-2 border-ink bg-saffron-soft px-2 py-0.5 text-sm font-black">
            {toFa(secondsLeft)} ثانیه
          </span>
        </div>
        <p className="mb-3 text-sm text-ink/70">فقط تو این کلمه‌ها را می‌بینی. اگر وقت تمام شود، اولی انتخاب می‌شود.</p>
        {onCustom && (
          <div className="mb-3 flex gap-2">
            <input className="field min-w-0 flex-1" placeholder="یا کلمه‌ی خودت را بنویس…" maxLength={30} value={own} onChange={(e) => setOwn(e.target.value)} />
            <button className="btn-primary" disabled={busy || own.trim().length < 2} onClick={() => onCustom(own.trim())}>
              بکش
            </button>
          </div>
        )}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {words.map((w) => (
            <button key={w} className="btn-plain px-2 py-2 text-base sm:py-3 sm:text-lg hover:bg-saffron-soft" disabled={busy} onClick={() => onPick(w)}>
              {w}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
