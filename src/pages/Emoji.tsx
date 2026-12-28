import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import Logo from '../components/Logo'
import NicknameField from '../components/NicknameField'
import { getNickname, getToken, setNickname, validNickname } from '../lib/identity'
import { toFa } from '../lib/persian'
import { supabase } from '../lib/supabase'

type State = {
  solved: number
  puzzle: { id: string; emojis: string; hint: string | null; question: string } | null
  top: { rank: number; nickname: string; solved: number; me: boolean }[]
}

export default function Emoji() {
  const [state, setState] = useState<State | null>(null)
  const [nick, setNick] = useState(getNickname)
  const [answer, setAnswer] = useState('')
  const [hint, setHint] = useState(false)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('emoji_state', { p_token: getToken() })
    if (error) return setMessage('ارتباط با سرور برقرار نشد. صفحه را دوباره بارگذاری کن.')
    setState(data as State)
  }, [])
  useEffect(() => { void load() }, [load])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!validNickname(nick)) return setMessage('اول یک نام ۲ تا ۱۶ حرفی بنویس.')
    if (!state?.puzzle || !answer.trim()) return
    setBusy(true)
    const { data, error } = await supabase.rpc('emoji_guess', {
      p_token: getToken(), p_nick: nick.trim(), p_puzzle: state.puzzle.id, p_answer: answer,
    })
    const result = error ? '' : (data as { result: string }).result
    if (result === 'correct' || result === 'changed') {
      setAnswer('')
      setHint(false)
      await load()
    }
    setMessage(
      result === 'correct' ? 'آفرین، درست بود! 🎉'
      : result === 'wrong' ? 'نه، یه بار دیگه فکر کن 🤔'
      : result === 'too_fast' ? 'یک لحظه صبر کن و دوباره بزن.'
      : result === 'changed' ? 'این مرحله عوض شده بود؛ مرحله‌ی جدید را ببین.'
      : 'جواب ثبت نشد. دوباره تلاش کن.',
    )
    setBusy(false)
  }

  return (
    <div className="mx-auto max-w-lg px-4 pb-24 pt-5">
      <header className="mb-5 flex items-center justify-between">
        <Logo />
        <Link to="/" className="btn-plain px-3 py-2 text-sm">بازگشت</Link>
      </header>

      <main className="card space-y-4 p-5 text-center">
        <h1 className="text-2xl font-black">حدس ایموجی</h1>
        {!state ? <p>{message || 'در حال بارگذاری…'}</p> : !state.puzzle ? (
          <p className="leading-8">همه‌ی مرحله‌ها را حل کردی! 👏 مرحله‌های جدید به‌زودی.</p>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <p className="font-bold">مرحله‌ی {toFa(state.solved + 1)}</p>
            <p dir="ltr" className="break-words text-6xl leading-relaxed">{state.puzzle.emojis}</p>
            <h2 className="text-xl font-black">{state.puzzle.question}</h2>
            <NicknameField value={nick} onChange={(v) => { setNick(v); setNickname(v) }} invalid={false} />
            <input className="field w-full text-center" aria-label="جواب" placeholder="جوابت چیه؟" maxLength={60} value={answer} onChange={(e) => setAnswer(e.target.value)} />
            <button type="submit" className="btn-primary w-full py-3" disabled={busy || !answer.trim()}>ثبت جواب</button>
            {state.puzzle.hint && (hint
              ? <p>راهنمایی: {state.puzzle.hint}</p>
              : <button type="button" className="btn-plain px-3 py-2 text-sm" onClick={() => setHint(true)}>راهنمایی</button>)}
          </form>
        )}
        {state && <p role="status" className="min-h-6 font-bold">{message}</p>}
      </main>

      <section className="card mt-5 p-4">
        <h2 className="mb-3 text-xl font-black">تابلوی امتیازات</h2>
        {!state?.top.length ? <p>هنوز کسی ثبت نشده. اولین نفر باش!</p> : (
          <ol className="space-y-1">
            {state.top.map((p) => (
              <li key={p.rank} className={`flex justify-between gap-2 rounded-lg px-2 py-1 ${p.me ? 'bg-anar-soft font-black' : ''}`}>
                <span className="min-w-0 truncate">{toFa(p.rank)}. {p.nickname}</span>
                <span className="shrink-0">{toFa(p.solved)} مرحله</span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  )
}
