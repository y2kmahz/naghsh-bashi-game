import { useEffect, useState } from 'react'
import { toFa } from '../lib/persian'

type Puzzle = { id: string; emojis: string; answers: string[]; hint: string | null; question: string }
type Data = { puzzles: Puzzle[]; players: { id: string; nickname: string; solved: number }[] }
const EMPTY = { id: '', emojis: '', answers: '', hint: '', question: '' }

export default function EmojiAdmin() {
  const [data, setData] = useState<Data | null>(null)
  const [draft, setDraft] = useState(EMPTY)

  const call = async (body?: object) => {
    const res = await fetch('/api/admin/emoji', body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined).catch(() => null)
    if (res?.ok) { setData(await res.json()); return true }
    window.alert('انجام نشد. دوباره تلاش کن.')
    return false
  }
  useEffect(() => { void call() }, [])

  const answers = draft.answers.split(/[،,\n]/).map((a) => a.trim()).filter(Boolean)
  const save = async () => {
    if (await call({ action: 'save', id: draft.id || null, emojis: draft.emojis, answers, hint: draft.hint, question: draft.question })) setDraft(EMPTY)
  }

  if (!data) return <div className="card p-6 text-center">در حال بارگذاری…</div>
  return (
    <>
      <div className="card mb-4 space-y-2 p-3">
        <b>{draft.id ? 'ویرایش مرحله' : 'مرحله‌ی جدید'}</b>
        <input className="field w-full" placeholder="متن سؤال، مثلاً: اسم این فیلم چیه؟" maxLength={120} value={draft.question} onChange={(e) => setDraft({ ...draft, question: e.target.value })} />
        <input className="field w-full" placeholder="ایموجی‌ها" value={draft.emojis} onChange={(e) => setDraft({ ...draft, emojis: e.target.value })} />
        <input className="field w-full" placeholder="جواب‌های قابل قبول (با ویرگول جدا کن)" value={draft.answers} onChange={(e) => setDraft({ ...draft, answers: e.target.value })} />
        <input className="field w-full" placeholder="راهنمایی (اختیاری)" value={draft.hint} onChange={(e) => setDraft({ ...draft, hint: e.target.value })} />
        <div className="flex gap-2">
          <button className="btn-lapis px-3 py-2 text-sm" disabled={!draft.emojis.trim() || !answers.length} onClick={() => void save()}>{draft.id ? 'ذخیره' : 'اضافه کن'}</button>
          {draft.id && <button className="btn-plain px-3 py-2 text-sm" onClick={() => setDraft(EMPTY)}>انصراف</button>}
        </div>
      </div>
      {data.puzzles.map((p, i) => (
        <div key={p.id} className="card mb-2 flex flex-wrap items-center gap-2 p-3">
          <div className="min-w-0 flex-1">
            <p><b>{toFa(i + 1)}.</b> {p.emojis}</p>
            <p className="text-sm font-bold">{p.question}</p>
            <p className="text-sm text-ink/70">{p.answers.join('، ')}</p>
          </div>
          <button className="btn-plain px-2 py-1" aria-label="بالاتر" onClick={() => void call({ action: 'up', id: p.id })}>↑</button>
          <button className="btn-plain px-2 py-1" aria-label="پایین‌تر" onClick={() => void call({ action: 'down', id: p.id })}>↓</button>
          <button className="btn-plain px-2 py-1 text-sm" onClick={() => { setDraft({ id: p.id, emojis: p.emojis, answers: p.answers.join('، '), hint: p.hint ?? '', question: p.question }); window.scrollTo(0, 0) }}>ویرایش</button>
          <button className="btn-danger px-2 py-1 text-sm" onClick={() => window.confirm('این مرحله حذف شود؟') && void call({ action: 'delete', id: p.id })}>حذف</button>
        </div>
      ))}
      <h2 className="mb-2 mt-6 font-black">بازیکنان تابلو</h2>
      {data.players.map((p) => (
        <div key={p.id} className="card mb-2 flex items-center justify-between p-3">
          <span>{p.nickname} · {toFa(p.solved)} مرحله</span>
          <button className="btn-danger px-2 py-1 text-sm" onClick={() => window.confirm('این نفر و پیشرفتش حذف شود؟') && void call({ action: 'kick', id: p.id })}>حذف</button>
        </div>
      ))}
    </>
  )
}
