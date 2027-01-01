import { useCallback, useEffect, useState } from 'react'
import { getNickname, getToken } from '../lib/identity'
import { supabase } from '../lib/supabase'

type Item = { id: string; message: string; reply: string | null; replied_at: string | null }
const SEEN = 'naqqash:reply-seen'

function seenAt() {
  try {
    return localStorage.getItem(SEEN) ?? ''
  } catch {
    return ''
  }
}

export default function FeedbackBox() {
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<Item[]>([])
  const [name, setName] = useState(getNickname)
  const [text, setText] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [seen, setSeen] = useState(seenAt)

  const load = useCallback(async () => {
    const { data } = await supabase!.rpc('my_feedback', { p_token: getToken() })
    if (Array.isArray(data)) setItems(data)
  }, [])
  useEffect(() => void load(), [load])
  // از اعلان «جواب پیامت رسید»
  useEffect(() => {
    const show = () => {
      setOpen(true)
      void load()
      window.setTimeout(() => document.getElementById('feedback')?.scrollIntoView({ behavior: 'smooth' }), 100)
    }
    window.addEventListener('open-feedback', show)
    return () => window.removeEventListener('open-feedback', show)
  }, [load])

  const latest = items.reduce((max, i) => (i.replied_at && i.reply && i.replied_at > max ? i.replied_at : max), '')
  const unread = latest > seen

  // وقتی صندوق باز است، جواب‌ها خوانده‌شده حساب می‌شوند
  useEffect(() => {
    if (!open || !unread) return
    setSeen(latest)
    try {
      localStorage.setItem(SEEN, latest)
    } catch {
      // حافظه‌ی مرورگر در دسترس نیست
    }
  }, [open, unread, latest])

  const submit = async () => {
    setBusy(true)
    const { data, error } = await supabase!.rpc('send_feedback', { p_token: getToken(), p_nick: name.trim(), p_message: text.trim() })
    setBusy(false)
    if (error || !data.ok) return setNote(data?.reason === 'too_fast' ? 'کمی بعد دوباره امتحان کن.' : 'پیام ارسال نشد.')
    setText('')
    setNote('پیامت رسید، ممنون ❤️')
    void load()
  }

  return (
    <section id="feedback" className="mx-auto mt-10 w-full max-w-xl px-3">
      <button className="btn-plain w-full" aria-expanded={open} onClick={() => setOpen(!open)}>
        📮 انتقادها و پیشنهادها
        {unread && <span className="ms-2 rounded-full bg-anar px-2 text-xs text-white">جواب جدید</span>}
      </button>
      {open && (
        <div className="card mt-3 space-y-3 p-4">
          <input className="field w-full" placeholder="اسمت" maxLength={16} value={name} onChange={(e) => setName(e.target.value)} />
          <textarea className="field min-h-24 w-full" placeholder="پیامت را بنویس…" maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} />
          <button className="btn-primary w-full" disabled={busy || name.trim().length < 2 || text.trim().length < 2} onClick={() => void submit()}>
            بفرست
          </button>
          {note && <p role="status" className="text-center text-sm font-bold">{note}</p>}
          {items.map((i) => (
            <div key={i.id} className="rounded-xl border-2 border-ink/20 p-3 text-sm leading-7">
              <p className="whitespace-pre-wrap break-words">{i.message}</p>
              {i.reply && <p className="mt-2 whitespace-pre-wrap break-words rounded-lg bg-firuze-soft p-2 font-bold">💬 جواب نقاش‌باشی: {i.reply}</p>}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
