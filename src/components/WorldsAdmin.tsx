import { useEffect, useState } from 'react'
import { toFa } from '../lib/persian'

type World = { name: string; words: string[] }

export default function WorldsAdmin() {
  const [list, setList] = useState<World[] | null>(null)
  const [name, setName] = useState('')
  const [words, setWords] = useState('')

  const call = async (body?: object) => {
    const res = await fetch('/api/admin/worlds', body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined).catch(() => null)
    if (res?.ok) { setList(await res.json()); return true }
    window.alert('انجام نشد. دوباره تلاش کن.')
    return false
  }
  useEffect(() => { void call() }, [])

  const parsed = words.split(/[،,\n]/).map((w) => w.trim()).filter(Boolean)
  const save = async () => {
    if (await call({ action: 'save', name, words: parsed })) { setName(''); setWords('') }
  }

  if (!list) return <div className="card p-6 text-center">در حال بارگذاری…</div>
  return (
    <>
      <div className="card mb-4 space-y-2 p-3">
        <b>دسته‌ی ویژه (افزودن یا ویرایش)</b>
        <input className="field w-full" placeholder="نام، مثلاً: فوتبال" maxLength={30} value={name} onChange={(e) => setName(e.target.value)} />
        <textarea className="field w-full" rows={6} placeholder="کلمه‌ها، با ویرگول یا خط جدید" value={words} onChange={(e) => setWords(e.target.value)} />
        <button className="btn-lapis px-3 py-2 text-sm" disabled={!name.trim() || !parsed.length} onClick={() => void save()}>ذخیره</button>
      </div>
      {list.map((w) => (
        <div key={w.name} className="card mb-2 flex items-center justify-between gap-2 p-3">
          <span><b>{w.name}</b> · {toFa(w.words.length)} کلمه</span>
          <span className="flex gap-2">
            <button className="btn-plain px-2 py-1 text-sm" onClick={() => { setName(w.name); setWords(w.words.join('\n')); window.scrollTo(0, 0) }}>ویرایش</button>
            <button className="btn-danger px-2 py-1 text-sm" onClick={() => window.confirm('این دسته و کلمه‌هایش حذف شود؟') && void call({ action: 'delete', name: w.name })}>حذف</button>
          </span>
        </div>
      ))}
    </>
  )
}
