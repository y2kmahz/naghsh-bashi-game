import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Logo from '../components/Logo'
import NicknameField from '../components/NicknameField'
import { CATS, LETTERS } from '../lib/esm'
import { getNickname, getToken, setNickname, validNickname } from '../lib/identity'
import { copyText, toFa } from '../lib/persian'
import { supabase } from '../lib/supabase'

type Player = { n: string; score: number; at: number }
type Result = { id: string; n: string; a: string[]; p: number[]; sum: number }
type State = {
  phase: 'lobby' | 'pick' | 'fill' | 'score' | 'done'; name: string; me: string; host: string; left: number
  players: Record<string, Player>; round: number; rounds: number; chooser?: string; letter?: string
  used: string[]; result?: Result[]; stopper?: string; mine: string[] | null
}
type Room = { name: string; open: boolean; code: string | null; count: number }
const empty = () => CATS.map(() => '')

async function ef(action: string, code?: string, data: object = {}) {
  const { data: d, error } = await supabase.rpc('ef', { p_action: action, p_token: getToken(), p_nick: getNickname(), p_code: code ?? null, p_data: data })
  return error ? null : d
}

export default function EsmFamil() {
  const { code } = useParams()
  const [ready, setReady] = useState(() => validNickname(getNickname()))
  return (
    <div className="mx-auto max-w-2xl px-3 pb-24 pt-4">
      <header className="mb-4 flex items-center justify-between">
        <Logo />
        <Link to={code ? '/esm' : '/'} className="btn-plain px-3 py-2 text-sm">{code ? 'خروج از اتاق' : 'بازگشت'}</Link>
      </header>
      {!code ? <Lobby /> : ready ? <Game key={code} code={code} /> : <Join done={() => setReady(true)} />}
    </div>
  )
}

function Join({ done }: { done: () => void }) {
  const [nick, setNick] = useState(getNickname)
  return (
    <div className="card space-y-3 p-4">
      <NicknameField value={nick} onChange={(v) => { setNick(v); setNickname(v) }} invalid={false} />
      <button className="btn-primary w-full py-3" disabled={!validNickname(nick)} onClick={done}>ورود به اتاق</button>
    </div>
  )
}

function Lobby() {
  const go = useNavigate()
  const [nick, setNick] = useState(getNickname)
  const [rooms, setRooms] = useState<Room[]>([])
  const [name, setName] = useState('')
  const [pub, setPub] = useState(true)
  const [rounds, setRounds] = useState(5)
  const [code, setCode] = useState('')
  const [msg, setMsg] = useState('')

  useEffect(() => {
    const load = () => void ef('list').then((d) => {
      if (d?.error === 'off') go('/')
      else if (d) setRooms(d.rooms)
    })
    load()
    const id = window.setInterval(load, 4000)
    return () => window.clearInterval(id)
  }, [go])

  const enter = async (target?: string) => {
    if (!validNickname(nick)) return setMsg('اول یک نام ۲ تا ۱۶ حرفی بنویس.')
    const d = await ef(target ? 'join' : 'create', target, { name, public: pub, rounds })
    if (!d || d.error) return setMsg(d?.error === 'full' ? 'اتاق پر است.' : 'این اتاق پیدا نشد.')
    go(`/esm/${target ?? d.code}`)
  }

  return (
    <div className="space-y-4">
      <div className="card space-y-3 p-4">
        <h1 className="text-2xl font-black">اسم‌فامیل</h1>
        <NicknameField value={nick} onChange={(v) => { setNick(v); setNickname(v) }} invalid={false} />
        <input className="field w-full" placeholder="نام اتاق (اختیاری)" maxLength={30} value={name} onChange={(e) => setName(e.target.value)} />
        <div className="flex flex-wrap gap-2">
          <select aria-label="نوع اتاق" className="field" value={pub ? '1' : '0'} onChange={(e) => setPub(e.target.value === '1')}>
            <option value="1">عمومی</option><option value="0">خصوصی</option>
          </select>
          <select aria-label="تعداد دست" className="field" value={rounds} onChange={(e) => setRounds(Number(e.target.value))}>
            {[3, 5, 7].map((r) => <option key={r} value={r}>{toFa(r)} دست</option>)}
          </select>
          <button className="btn-primary flex-1 px-4 py-2" onClick={() => void enter()}>ساخت اتاق</button>
        </div>
        <div className="flex gap-2">
          <input className="field min-w-0 flex-1" inputMode="numeric" placeholder="کد اتاق دوستت" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 1776)))} />
          <button className="btn-lapis px-4 py-2" onClick={() => code && void enter(code)}>ورود</button>
        </div>
        <p role="status" className="font-bold">{msg}</p>
      </div>
      {rooms.map((r, i) => (
        <div key={i} className="card flex items-center justify-between gap-2 p-3">
          <span className="min-w-0 truncate">{r.open ? '🟢' : '🔒'} <b>{r.name}</b> · {toFa(r.count)} نفر</span>
          {r.code ? <button className="btn-lapis px-3 py-1 text-sm" onClick={() => void enter(r.code!)}>ورود</button> : <span className="shrink-0 text-sm text-ink/70">خصوصی</span>}
        </div>
      ))}
    </div>
  )
}

function Game({ code }: { code: string }) {
  const [s, setS] = useState<State | null>(null)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')
  const [answers, setAnswers] = useState(empty)
  const draft = useRef(answers)
  const round = useRef(-1)
  draft.current = answers

  const send = async (action: string, extra: object = {}) => {
    const d = await ef(action, code, { answers: draft.current, ...extra })
    if (!d) return
    if (d.error) return setError(d.error === 'off' ? 'این بازی فعلاً غیرفعال است.' : d.error === 'nick' ? 'اول از صفحه‌ی اسم‌فامیل نامت را بنویس.' : 'این اتاق دیگر وجود ندارد یا پر است.')
    const next = d as State
    // دست تازه: برگه خالی می‌شود (بعد از رفرش، از سرور برمی‌گردد)
    if (next.phase === 'fill' && round.current !== next.round) {
      round.current = next.round
      draft.current = next.mine ?? empty()
      setAnswers(draft.current)
    }
    setS(next)
  }

  useEffect(() => {
    void send('join')
    const id = window.setInterval(() => void send('state'), 1500)
    return () => {
      window.clearInterval(id)
      void ef('leave', code)
    }
  }, [code])

  if (error) return <div className="card p-6 text-center">{error}</div>
  if (!s) return <div className="card p-6 text-center">در حال ورود…</div>
  const players = Object.entries(s.players).sort((a, b) => b[1].score - a[1].score)
  const host = s.me === s.host
  const hostButton = (action: string, label: string) => host
    ? <button className="btn-primary w-full py-3" disabled={players.length < 2} onClick={() => void send(action)}>{label}</button>
    : <p className="text-center">منتظر میزبان…</p>

  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
        <b>{s.name}</b>
        <span>کد: <b dir="ltr">{code}</b></span>
        <button className="btn-plain px-3 py-1" onClick={() => void copyText(`${window.location.origin}/esm/${code}`).then((ok) => setCopied(ok))}>{copied ? 'کپی شد ✓' : 'کپی لینک دعوت'}</button>
        {s.phase !== 'lobby' && <span>دست {toFa(s.round)} از {toFa(s.rounds)}</span>}
      </div>

      {s.phase === 'lobby' && (
        <div className="card space-y-3 p-4 text-center">
          <p>کد را برای دوستانت بفرست. حداقل ۲ نفر لازم است.</p>
          {hostButton('start', 'شروع بازی')}
        </div>
      )}

      {s.phase === 'pick' && (
        <div className="card space-y-3 p-4 text-center">
          <p className="font-black">{s.chooser === s.me ? 'یک حرف انتخاب کن' : `${s.players[s.chooser!]?.n ?? ''} دارد حرف انتخاب می‌کند`} · {toFa(s.left)}</p>
          <div className="flex flex-wrap justify-center gap-2">
            {LETTERS.map((l) => (
              <button key={l} className="btn-plain h-11 w-11 text-lg font-black disabled:opacity-30" disabled={s.chooser !== s.me || s.used.includes(l)} onClick={() => void send('letter', { letter: l })}>{l}</button>
            ))}
          </div>
        </div>
      )}

      {s.phase === 'fill' && (
        <div className="card p-4">
          <div className="sticky top-0 z-10 mb-3 flex items-center justify-between bg-inherit py-1 text-xl font-black">
            <span>حرف «{s.letter}»</span>
            <span role="timer">{s.left ? `${toFa(s.left)} ثانیه` : 'تمام شد!'}</span>
          </div>
          {s.stopper && <p className="mb-2 font-bold">{s.stopper} پایان را زد ✋</p>}
          <div className="grid gap-2 sm:grid-cols-2">
            {CATS.map((c, i) => (
              <label key={c} className="flex items-center gap-2">
                <span className="w-14 shrink-0 font-bold">{c}</span>
                <input className="field min-w-0 flex-1" maxLength={30} disabled={!s.left} value={answers[i]} onChange={(e) => setAnswers(answers.map((a, j) => (j === i ? e.target.value : a)))} />
              </label>
            ))}
          </div>
          <button className="btn-danger mt-4 w-full py-3 font-black" disabled={!s.left || answers.some((a) => !a.trim())} onClick={() => void send('stop')}>پایان ✋</button>
        </div>
      )}

      {s.phase === 'score' && s.result && (
        <>
          <Scores key={s.round} letter={s.letter!} result={s.result} />
          {hostButton('next', s.round >= s.rounds ? 'نتیجه‌ی نهایی' : 'دست بعدی')}
        </>
      )}

      {s.phase === 'done' && (
        <div className="card p-4 text-center">
          <p className="text-2xl font-black">🏆 {players.filter(([, p]) => p.score === players[0][1].score).map(([, p]) => p.n).join(' و ')}</p>
          <div className="mt-3">{hostButton('start', 'بازی دوباره')}</div>
        </div>
      )}

      <div className="card space-y-2 p-4">
        {players.map(([id, p]) => (
          <div key={id} className={id === s.me ? 'font-black' : ''}>
            <div className="flex justify-between gap-2"><span className="truncate">{p.n}{id === s.host ? ' 👑' : ''}</span><span>{toFa(p.score)}</span></div>
            <div className="h-2 rounded-full bg-anar-soft transition-all duration-1000" style={{ width: `${Math.max(3, (p.score / Math.max(1, players[0][1].score)) * 100)}%` }} />
          </div>
        ))}
      </div>
    </div>
  )
}

/** برگه‌ها ستون به ستون رو می‌شوند و امتیاز هر نفر بالا می‌رود */
function Scores({ letter, result }: { letter: string; result: Result[] }) {
  const [shown, setShown] = useState(0)
  useEffect(() => {
    const id = window.setInterval(() => setShown((n) => Math.min(n + 1, CATS.length)), 700)
    return () => window.clearInterval(id)
  }, [])
  const sum = (r: Result) => r.p.slice(0, shown).reduce((a, b) => a + b, 0)
  const best = Math.max(...result.map((r) => r.sum))
  return (
    <div className="space-y-2">
      <div className="card flex flex-wrap justify-center gap-3 p-3">
        <b>حرف «{letter}»</b>
        {result.map((r) => <span key={r.id} className="font-bold">{r.n}: {toFa(sum(r))}{shown === CATS.length && r.sum === best && ' 🏆'}</span>)}
      </div>
      {CATS.slice(0, shown).map((c, i) => (
        <div key={c} className="card ef-in p-3">
          <b>{c}</b>
          {result.map((r) => (
            <div key={r.id} className="flex justify-between gap-2 text-sm">
              <span className="min-w-0 break-words">{r.n}: {r.a[i] || '—'}</span>
              <b className="shrink-0">{toFa(r.p[i])}</b>
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}
