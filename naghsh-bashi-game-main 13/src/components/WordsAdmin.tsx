import { useEffect, useState, type FormEvent } from 'react'
import { toFa } from '../lib/persian'

type Word = { word: string; bot: boolean }

export default function WordsAdmin() {
  const [words, setWords] = useState<Word[] | null>(null)
  const [text, setText] = useState('')
  const [q, setQ] = useState('')

  const call = async (body?: object) => {
    const res = await fetch('/api/admin/words', body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined).catch(() => null)
    if (res?.ok) { setWords(await res.json()); return true }
    window.alert('انجام نشد. دوباره تلاش کن.')
    return false
  }
  useEffect(() => { void call() }, [])

  // چند کلمه را می‌شود با ویرگول یا خط جدید یک‌جا اضافه کرد
  const add = async (e: FormEvent) => {
    e.preventDefault()
    const list = text.split(/[،,\n]/).map((w) => w.trim()).filter((w) => w.length >= 2)
    if (list.length && await call({ action: 'add', words: list })) setText('')
  }

  if (!words) return <div className="card p-6 text-center">در حال بارگذاری…</div>
  return (
    <>
      <form onSubmit={add} className="card mb-4 space-y-2 p-3">
        <textarea className="field w-full" rows={2} placeholder="کلمه‌ی جدید (چند تا را با ویرگول جدا کن)" value={text} onChange={(e) => setText(e.target.value)} />
        <button type="submit" className="btn-lapis px-3 py-2 text-sm">اضافه کن</button>
      </form>
      <p className="mb-2 font-black">{toFa(words.length)} کلمه · 🤖 یعنی ربات آن را از روی نقاشی می‌شناسد</p>
      <input className="field mb-2 w-full" placeholder="جست‌وجو" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="flex flex-wrap gap-2">
        {words.filter((w) => w.word.includes(q.trim())).map((w) => (
          <span key={w.word} className="card flex items-center gap-2 px-3 py-1">
            {w.word} {w.bot && '🤖'}
            <button aria-label={`حذف ${w.word}`} onClick={() => window.confirm(`«${w.word}» حذف شود؟`) && void call({ action: 'delete', words: [w.word] })}>✕</button>
          </span>
        ))}
      </div>
    </>
  )
}
