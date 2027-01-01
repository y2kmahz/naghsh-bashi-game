import { useEffect, useState, type FormEvent } from 'react'
import { toFa } from '../lib/persian'
import DrawPad from './DrawPad'

type Word = { word: string; draw: boolean; see: boolean; own: number; hidden: boolean }
const FILTERS = [['all', 'همه'], ['nodraw', 'ربات نمی‌تواند بکشد'], ['nosee', 'ربات تشخیص نمی‌دهد'], ['hidden', 'کنار گذاشته‌شده']] as const

export default function WordsAdmin() {
  const [words, setWords] = useState<Word[] | null>(null)
  const [text, setText] = useState('')
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>('all')
  const [open, setOpen] = useState('')

  const call = async (body?: object) => {
    const res = await fetch('/api/admin/words', body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined).catch(() => null)
    if (res?.ok) { setWords(await res.json()); return true }
    window.alert('انجام نشد. دوباره تلاش کن.')
    return false
  }
  useEffect(() => { void call() }, [])

  const add = async (e: FormEvent) => {
    e.preventDefault()
    const list = text.split(/[،,\n]/).map((w) => w.trim()).filter((w) => w.length >= 2)
    if (list.length && await call({ action: 'add', words: list })) setText('')
  }

  if (!words) return <div className="card p-6 text-center">در حال بارگذاری…</div>
  const match = (w: Word, f: string) => f === 'all' || (f === 'nodraw' && !w.draw) || (f === 'nosee' && !w.see) || (f === 'hidden' && w.hidden)
  const shown = words.filter((w) => w.word.includes(q.trim()) && match(w, filter))
  return (
    <>
      <input className="field mb-2 w-full text-lg" type="search" placeholder="🔎 جست‌وجوی کلمه" value={q} onChange={(e) => setQ(e.target.value)} />
      <form onSubmit={add} className="card mb-3 flex gap-2 p-2">
        <input className="field min-w-0 flex-1" placeholder="کلمه‌ی جدید (با ویرگول چند تا)" value={text} onChange={(e) => setText(e.target.value)} />
        <button type="submit" className="btn-lapis px-3 text-sm">اضافه کن</button>
      </form>
      <div className="mb-2 flex flex-wrap gap-1">
        {FILTERS.map(([key, label]) => (
          <button key={key} className={`rounded-full border-2 border-ink px-3 py-1 text-xs font-black ${filter === key ? 'bg-ink text-white' : 'bg-white'}`} onClick={() => setFilter(key)}>
            {label} ({toFa(words.filter((w) => match(w, key)).length)})
          </button>
        ))}
      </div>
      <p className="mb-2 text-xs text-ink/70">روی هر کلمه بزن تا برایش ۵ طرح بکشی. ✏️✕ = ربات نمی‌تواند بکشد، 👁✕ = تشخیص نمی‌دهد.</p>
      <div className="flex flex-wrap gap-2">
        {shown.map((w) => (
          <span key={w.word} className={`card flex items-center gap-2 px-2 py-1 text-sm ${w.hidden ? 'opacity-60' : ''}`}>
            <button className="font-bold" onClick={() => setOpen(w.word)}>
              {w.word} {!w.draw && '✏️✕'} {!w.see && '👁✕'} {w.own > 0 && <span className="text-xs text-lapis">({toFa(w.own)}/۵)</span>}
            </button>
            {!w.hidden && <button aria-label={`حذف ${w.word}`} onClick={() => window.confirm(`«${w.word}» حذف شود؟`) && void call({ action: 'delete', words: [w.word] })}>✕</button>}
          </span>
        ))}
        {!shown.length && <p>چیزی پیدا نشد.</p>}
      </div>
      {open && <DrawPad word={open} close={() => { setOpen(''); void call() }} />}
    </>
  )
}
