import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { SUPPORT_URL } from '../lib/config'
import { getNickname, getToken } from '../lib/identity'
import { supabase } from '../lib/supabase'

const STAY = 'naqqash:stay' // ثانیه‌های حضور و آخرین لحظه‌ی دیده‌شدن
const SHOWN = 'naqqash:support-shown'
const read = (key: string) => {
  try { return localStorage.getItem(key) ?? '' } catch { return '' }
}
const write = (key: string, value: string) => {
  try { localStorage.setItem(key, value) } catch { /* حافظه‌ی مرورگر در دسترس نیست */ }
}

export default function SupportNotice() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  // هیچ‌وقت وسط بازی (اتاق نقاشی، اتاق اسم‌فامیل، ایموجی) و در پنل ادمین
  const playing = /^\/(room|emoji|admin)|^\/esm\/./.test(pathname)
  const [config, setConfig] = useState<{ on: boolean; minutes: number } | null>(null)
  const [due, setDue] = useState(false)
  const [reply, setReply] = useState('')
  const [writing, setWriting] = useState(false)
  const [name, setName] = useState(getNickname)
  const [text, setText] = useState('')
  const [note, setNote] = useState('')

  useEffect(() => {
    void supabase?.rpc('support_notice').then(({ data }) => setConfig(data as { on: boolean; minutes: number }))
  }, [])

  // فقط وقتی صفحه دیده می‌شود زمان شمرده می‌شود؛ بعد از نیم ساعت نبودن از نو
  useEffect(() => {
    if (!config?.on) return
    const id = window.setInterval(() => {
      if (document.hidden) return
      const [seconds = 0, last = 0] = read(STAY).split(',').map(Number)
      const total = (Date.now() - last > 30 * 60_000 ? 0 : seconds) + 5
      write(STAY, `${total},${Date.now()}`)
      // حداکثر روزی یک بار
      if (total >= config.minutes * 60 && Date.now() - Number(read(SHOWN)) > 20 * 3600_000) setDue(true)
    }, 5000)
    return () => window.clearInterval(id)
  }, [config])

  const visible = due && !!config?.on && !playing
  useEffect(() => {
    if (visible) write(SHOWN, String(Date.now()))
  }, [visible])

  // جواب تازه‌ی ادمین، فقط در صفحه‌ی اصلی
  useEffect(() => {
    if (pathname !== '/') return setReply('')
    void supabase?.rpc('my_feedback', { p_token: getToken() }).then(({ data }) => {
      const latest = ((data ?? []) as { reply: string | null; replied_at: string | null }[])
        .reduce((max, i) => (i.reply && i.replied_at && i.replied_at > max ? i.replied_at : max), '')
      if (latest > read('naqqash:reply-seen')) setReply(latest)
    })
  }, [pathname])

  const send = async () => {
    const { data, error } = await supabase!.rpc('send_feedback', { p_token: getToken(), p_nick: name.trim(), p_message: text.trim() })
    if (error || !data?.ok) return setNote(data?.reason === 'too_fast' ? 'کمی بعد دوباره امتحان کن.' : 'پیام ارسال نشد.')
    setText('')
    setWriting(false)
    setNote('پیامت رسید، ممنون ❤️')
  }
  const openReply = () => {
    setReply('')
    navigate('/')
    window.dispatchEvent(new Event('open-feedback'))
  }

  if (playing || (!visible && !reply)) return null
  return (
    // بدون پوشش روی صفحه؛ فقط یک کارت کوچک پایین
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex flex-col items-center gap-2 p-2" style={{ paddingBottom: 'calc(0.5rem + env(safe-area-inset-bottom, 0px))' }}>
      {reply && (
        <div role="status" className="card pointer-events-auto flex w-full max-w-sm items-center gap-2 bg-firuze-soft p-2 text-sm">
          <b className="flex-1">📬 جواب پیامت رسید</b>
          <button className="btn-lapis px-3 py-1 text-sm" onClick={openReply}>ببین</button>
          <button aria-label="بستن" className="px-2 font-black" onClick={() => setReply('')}>✕</button>
        </div>
      )}
      {visible && (
        <aside className="card pointer-events-auto max-h-[60dvh] w-full max-w-sm space-y-2 overflow-y-auto bg-saffron-soft p-3 text-sm">
          <div className="flex items-start gap-2">
            <p className="flex-1 leading-6">
              <b>خوش می‌گذره؟ 😊</b> اینجا کاملاً رایگانه تا بازیت با پول خراب نشه. سرپا موندنش به حمایت شماست؛ اگه دلت خواست، یه چای مهمونمون کن 💛
            </p>
            <button aria-label="بستن" className="px-1 font-black" onClick={() => setDue(false)}>✕</button>
          </div>
          <div className="flex gap-2">
            <a className="btn-primary flex-1 px-3 py-1.5 text-center text-sm" href={SUPPORT_URL} target="_blank" rel="noopener noreferrer">حمایت می‌کنم</a>
            <button className="btn-plain flex-1 px-3 py-1.5 text-sm" aria-expanded={writing} onClick={() => { setWriting(!writing); setNote('') }}>💬 نظری داری؟</button>
          </div>
          {writing && (
            <div className="space-y-2">
              {getNickname().length < 2 && <input className="field w-full" placeholder="اسمت" maxLength={16} value={name} onChange={(e) => setName(e.target.value)} />}
              <textarea className="field w-full" rows={2} placeholder="انتقاد یا پیشنهادت…" maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} />
              <button className="btn-lapis w-full py-1.5 text-sm" disabled={name.trim().length < 2 || text.trim().length < 2} onClick={() => void send()}>بفرست</button>
            </div>
          )}
          {note && <p role="status" className="font-bold">{note}</p>}
        </aside>
      )}
    </div>
  )
}
