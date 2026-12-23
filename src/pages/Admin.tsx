import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import Logo from '../components/Logo'
import { toFa } from '../lib/persian'

type View = 'dashboard' | 'players' | 'rooms' | 'games' | 'drawings' | 'player' | 'room' | 'game'
type Go = (view: View, id?: string) => void
type Kind = 'player' | 'room' | 'game'

const CONFIRM: Record<Kind, string> = {
  player: 'این بازیکن و امتیازهایش از تاریخچه حذف شود؟',
  room: 'این اتاق با همه‌ی بازی‌ها و نقاشی‌هایش حذف شود؟',
  game: 'این بازی و نقاشی‌هایش حذف شود؟',
}

const TABS: [View, string][] = [['dashboard', 'خانه'], ['games', 'بازی‌ها'], ['players', 'بازیکنان'], ['drawings', 'نقاشی‌ها']]
const STATUS: Record<string, string> = { playing: 'در حال بازی', waiting: 'منتظر شروع', closed: 'بسته شده', completed: 'کامل', aborted: 'نیمه‌تمام' }
const FILTERS: Partial<Record<View, [string, string][]>> = {
  dashboard: [['day', 'روزانه'], ['week', 'هفتگی'], ['month', 'ماهانه']],
  rooms: [['', 'همه'], ['public', 'عمومی'], ['private', 'خصوصی'], ['waiting', 'منتظر شروع'], ['playing', 'در حال بازی'], ['closed', 'بسته شده']],
  games: [['', 'همه'], ['playing', 'در حال بازی'], ['completed', 'کامل'], ['aborted', 'نیمه‌تمام']],
  drawings: [['', 'جدیدترین'], ['size', 'حجیم‌ترین']],
}

const when = (s?: string | null) => (s ? new Date(s).toLocaleString('fa-IR', { dateStyle: 'short', timeStyle: 'short' }) : '—')
const size = (b: number) => (b < 1048576 ? `${toFa((b / 1024).toFixed(1))} کیلوبایت` : `${toFa((b / 1048576).toFixed(1))} مگابایت`)
const n = (v: number) => toFa(v ?? 0)
const src = (id: string) => `/api/admin/drawing/${id}`

// گروه‌بندی آمار روزانه بر اساس تقویم شمسی (هفته از شنبه)
const fa = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleDateString('fa-IR', { timeZone: 'UTC', ...o })

function group(days: { date: string; count: number }[], period: string) {
  const out = new Map<string, { label: string; count: number }>()
  for (const { date, count } of days) {
    const d = new Date(date)
    if (period === 'week') d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 1) % 7))
    const label = period === 'month' ? fa(d, { month: 'long', year: 'numeric' }) : fa(d, { day: 'numeric', month: 'short' })
    const item = out.get(label) ?? { label, count: 0 }
    item.count += count
    out.set(label, item)
  }
  return [...out.values()].slice(-30)
}

export default function Admin() {
  const navigate = useNavigate()
  const [{ view, id }, setPlace] = useState<{ view: View; id: string }>({ view: 'dashboard', id: '' })
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(0)
  const [result, setResult] = useState<{ view: View; data: any } | null>(null)
  const [error, setError] = useState('')
  const [more, setMore] = useState(false)

  const go: Go = (v, i = '') => {
    setPlace({ view: v, id: i })
    setQ(''); setStatus(''); setFrom(''); setTo(''); setPage(0); setMore(false)
    window.scrollTo(0, 0)
  }

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const params = new URLSearchParams({ view, id, q, status, from, to, page: String(page) })
      const res = await fetch(`/api/admin/data?${params}`, { signal })
      if (res.status === 401) return navigate('/', { replace: true })
      if (!res.ok) throw new Error()
      setResult({ view, data: await res.json() })
      setError('')
    } catch {
      if (!signal?.aborted) setError('دریافت اطلاعات ممکن نشد.')
    }
  }, [view, id, q, status, from, to, page, navigate])

  useEffect(() => {
    const ctrl = new AbortController()
    const timer = window.setTimeout(() => void load(ctrl.signal), 250)
    return () => { window.clearTimeout(timer); ctrl.abort() }
  }, [load])

  const logout = async () => {
    await fetch('/api/admin/logout', { method: 'POST' }).catch(() => {})
    navigate('/', { replace: true })
  }

  const remove = async (drawingId: string) => {
    if (!window.confirm('این نقاشی برای همیشه حذف شود؟')) return
    const res = await fetch(src(drawingId), { method: 'DELETE' }).catch(() => null)
    if (!res?.ok) return setError('حذف انجام نشد.')
    void load()
  }

  const removeRecord = async (kind: Kind, recordId: string) => {
    if (!window.confirm(CONFIRM[kind])) return
    const res = await fetch(`/api/admin/${kind}/${recordId}`, { method: 'DELETE' }).catch(() => null)
    if (res?.status === 409) return window.alert('این مورد هنوز فعال است (بازی در جریان یا اتاق باز). بعد از تمام شدن حذفش کن.')
    if (!res?.ok) return setError('حذف انجام نشد.')
    void load()
  }

  const data = result && result.view === view ? result.data : null
  const isList = ['players', 'rooms', 'games', 'drawings'].includes(view)
  const filters = FILTERS[view]

  return (
    <div className="mx-auto max-w-6xl px-3 pb-16 pt-4 sm:px-6">
      <header className="mb-4 flex items-center justify-between gap-3">
        <Logo />
        <button className="btn-danger px-3 py-2 text-sm" onClick={() => void logout()}>خروج مدیر</button>
      </header>

      <nav className="mb-4 flex flex-wrap gap-2">
        {TABS.map(([v, label]) => (
          <button key={v} className={`${view === v ? 'btn-lapis' : 'btn-plain'} px-3 py-2 text-sm`} onClick={() => go(v)}>{label}</button>
        ))}
      </nav>

      {(isList || filters) && (
        <div className="mb-4 flex flex-wrap items-end gap-2">
          {isList && <input className="field w-full sm:w-64" placeholder="جست‌وجو: نام، کد اتاق…" value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} />}
          {filters && (more || view === 'dashboard') && (
            <select className="field w-auto" aria-label="فیلتر" value={status} onChange={(e) => { setStatus(e.target.value); setPage(0) }}>
              {filters.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
            </select>
          )}
          {isList && <button className="btn-plain px-3 py-2 text-sm" onClick={() => setMore(!more)}>فیلتر</button>}
          {isList && more && ([['از', from, setFrom], ['تا', to, setTo]] as const).map(([label, value, set]) => (
            <label key={label} className="text-sm font-bold">{label}
              <input type="date" className="field w-auto" value={value} onChange={(e) => { set(e.target.value); setPage(0) }} />
            </label>
          ))}
        </div>
      )}

      {['player', 'room', 'game'].includes(view) && (
        <button className="btn-plain mb-3 px-3 py-2 text-sm" onClick={() => go(view === 'room' ? 'rooms' : view === 'game' ? 'games' : 'players')}>بازگشت</button>
      )}

      {error && <p role="alert" className="mb-3 rounded-lg bg-anar-soft px-3 py-2 font-bold text-anar">{error}</p>}
      {!data ? <div className="card p-6 text-center">در حال بارگذاری…</div> : <Body view={view} period={status} data={data} go={go} remove={remove} removeRecord={removeRecord} />}

      {isList && data && (
        <div className="mt-4 flex justify-center gap-2">
          {page > 0 && <button className="btn-plain" onClick={() => setPage(page - 1)}>قبلی</button>}
          {data.length === 50 && <button className="btn-plain" onClick={() => setPage(page + 1)}>بعدی</button>}
        </div>
      )}
    </div>
  )
}

function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  if (!rows.length) return <div className="card p-6 text-center text-ink/70">موردی نیست.</div>
  return (
    <ul className="card divide-y-2 divide-ink/10">
      {rows.map((row, i) => (
        <li key={i} className="flex items-center gap-3 p-3">
          <div className="min-w-0 flex-1">
            <div className="font-black">{row[0]}</div>
            <div className="flex flex-wrap gap-x-4 text-sm text-ink/70">
              {row.slice(1).map((c, j) => head[j + 1] && c !== '—' && <span key={j}>{head[j + 1]}: {c}</span>)}
            </div>
          </div>
          {row.map((c, j) => !head[j] && <div key={j}>{c}</div>)}
        </li>
      ))}
    </ul>
  )
}

const Link = ({ onClick, children }: { onClick: () => void; children: ReactNode }) => (
  <button className="font-black text-lapis underline" onClick={onClick}>{children}</button>
)
const Title = ({ children }: { children: ReactNode }) => <h2 className="mb-2 mt-6 text-xl font-black">{children}</h2>
const Stat = ({ label, value }: { label: string; value: string }) => (
  <div className="card p-4"><div className="text-sm text-ink/60">{label}</div><div className="text-2xl font-black">{value}</div></div>
)
const names = (list?: string[]) => <span className="block max-w-xs truncate" title={list?.join('، ')}>{list?.join('، ') ?? '—'}</span>

type BodyProps = { view: View; period: string; data: any; go: Go; remove: (id: string) => void; removeRecord: (kind: Kind, id: string) => void }

function Body({ view, period, data, go, remove, removeRecord }: BodyProps) {
  const del = (kind: Kind, id: string) => (
    <button className="btn-danger px-3 py-1 text-sm" onClick={() => removeRecord(kind, id)}>حذف</button>
  )
  if (view === 'dashboard') {
    const s = data.stats
    const bars = group(data.chart, period)
    const max = Math.max(1, ...bars.map((c) => c.count))
    return (
      <>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {([['games', 'بازی‌ها', n(s.games), `${n(s.playing)} در جریان`],
            ['players', 'بازیکنان', n(s.players), `${n(s.online)} آنلاین · ${n(s.active_24h)} فعال امروز`],
            ['rooms', 'اتاق‌ها', n(s.public_rooms + s.private_rooms), `${n(s.public_rooms)} عمومی · ${n(s.private_rooms)} خصوصی`],
            ['drawings', 'نقاشی‌ها', n(s.drawings), size(s.bytes)]] as const).map(([v, label, value, note]) => (
            <button key={v} className="card p-4 text-start" onClick={() => go(v)}>
              <div className="text-sm text-ink/60">{label}</div>
              <div className="text-3xl font-black">{value}</div>
              <div className="text-xs text-ink/60">{note}</div>
            </button>
          ))}
        </div>
        <Title>تعداد بازی‌ها</Title>
        <div className="card flex h-48 items-end gap-1 overflow-x-auto p-3" dir="ltr">
          {bars.map((c) => (
            <div key={c.label} className="flex h-full w-16 shrink-0 flex-col items-center justify-end text-xs">
              <span>{n(c.count)}</span>
              <div className="w-10 rounded-t border-2 border-ink bg-firuze" style={{ height: `${(c.count / max) * 70}%` }} />
              <span className="text-center" dir="rtl">{c.label}</span>
            </div>
          ))}
        </div>
      </>
    )
  }

  if (view === 'players')
    return <Table head={['نام', 'آخرین فعالیت', 'بازی‌ها', 'امتیاز', '']} rows={data.map((p: any) => [
      <Link onClick={() => go('player', p.id)}>{p.nickname}</Link>, when(p.last_seen), n(p.games), n(p.score), del('player', p.id)])} />

  if (view === 'rooms')
    return <Table head={['کد', 'نام اتاق', 'نوع', 'سازنده', 'بازیکنان', 'تعداد', 'ساخت', 'وضعیت', '']} rows={data.map((r: any) => [
      <Link onClick={() => go('room', r.id)}>{toFa(r.code)}</Link>, r.name, r.is_public ? 'عمومی' : 'خصوصی', r.creator ?? '—',
      names(r.players), n(r.players?.length), when(r.created_at), STATUS[r.status], del('room', r.id)])} />

  if (view === 'games')
    return <Table head={['شروع', 'کد', 'بازیکنان', 'وضعیت', '']} rows={data.map((g: any) => [
      <Link onClick={() => go('game', g.id)}>{when(g.started_at)}</Link>, toFa(g.code), names(g.players), STATUS[g.status], del('game', g.id)])} />

  if (view === 'drawings') {
    if (!data.length) return <div className="card p-6 text-center text-ink/70">موردی نیست.</div>
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data.map((d: any) => (
          <figure key={d.id} className="card flex flex-col gap-2 p-3">
            <a href={src(d.id)} target="_blank" rel="noreferrer">
              <img src={src(d.id)} alt={d.word ?? 'نقاشی'} loading="lazy" className="aspect-[4/3] w-full rounded-xl border-2 border-ink" />
            </a>
            <figcaption className="text-sm leading-7">
              <b>{d.painter ?? '—'}</b> · {d.word ?? '—'}<br />
              کد {toFa(d.code)} · {when(d.created_at)} · {size(d.size_bytes)}
            </figcaption>
            <button className="btn-danger py-2 text-sm" onClick={() => remove(d.id)}>حذف نقاشی</button>
          </figure>
        ))}
      </div>
    )
  }

  if (view === 'player') {
    const p = data.performance
    return (
      <>
        <h1 className="text-2xl font-black">{data.player?.nickname}</h1>
        <p className="mb-3 text-sm">نام‌های استفاده‌شده: {data.aliases?.join('، ')}<br />
          اولین ورود: {when(data.player?.first_seen)} · آخرین فعالیت: {when(data.player?.last_seen)}</p>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          {([['بازی', p.games], ['مجموع امتیاز', p.total_score], ['برد', p.wins], ['حدس درست', p.correct_guesses], ['دفعات نقاشی', p.painted]] as const)
            .map(([l, v]) => <Stat key={l} label={l} value={n(v)} />)}
        </div>
        <Title>تاریخچه‌ی بازی‌ها</Title>
        <Table head={['شروع', 'کد', 'امتیاز', 'وضعیت']} rows={data.games.map((g: any) => [
          <Link onClick={() => go('game', g.id)}>{when(g.started_at)}</Link>, toFa(g.code), n(g.score), STATUS[g.status]])} />
        <Title>هم‌بازی‌ها</Title>
        <Table head={['نام', 'بازی مشترک']} rows={data.coplayers.map((c: any) => [<Link onClick={() => go('player', c.id)}>{c.nickname}</Link>, n(c.games)])} />
      </>
    )
  }

  if (view === 'room')
    return (
      <>
        <h1 className="text-2xl font-black">{data.room?.name} · {toFa(data.room?.code ?? '')}</h1>
        <p className="text-sm">{data.room?.is_public ? 'عمومی' : 'خصوصی'} · ساخت: {when(data.room?.created_at)} · بسته شدن: {when(data.room?.closed_at)}</p>
        <Title>ورود و خروج</Title>
        <Table head={['نام', 'ورود', 'خروج', '']} rows={data.players.map((p: any) => [
          <Link onClick={() => go('player', p.id)}>{p.nickname}</Link>, when(p.joined_at), when(p.left_at), p.kicked ? 'اخراج شد' : ''])} />
        <Title>بازی‌های این اتاق</Title>
        <Table head={['شروع', 'پایان', 'وضعیت']} rows={data.games.map((g: any) => [
          <Link onClick={() => go('game', g.id)}>{when(g.started_at)}</Link>, when(g.ended_at), STATUS[g.status]])} />
      </>
    )

  const g = data.game
  return (
    <>
      <h1 className="text-2xl font-black">بازی اتاق {toFa(g?.code ?? '')}</h1>
      <p className="text-sm">{when(g?.started_at)} تا {when(g?.ended_at)} · {STATUS[g?.status]} · {n(g?.rounds_played)} از {n(g?.rounds_total)} دور</p>
      <Title>نتیجه</Title>
      <Table head={['رتبه', 'نام', 'امتیاز']} rows={data.players.map((p: any) => [n(p.rank), <Link onClick={() => go('player', p.id)}>{p.nickname}</Link>, n(p.score)])} />
      <Title>دورها</Title>
      <Table head={['دور', 'نقاش', 'کلمه', 'پاسخ‌های صحیح', 'شروع', 'نقاشی']} rows={data.rounds.map((r: any) => [
        n(r.number), r.painter ?? '—', r.word ?? '—',
        r.solvers?.map((s: any) => `${s.nickname} (+${toFa(s.points)})`).join('، ') ?? '—', when(r.started_at),
        r.size_bytes ? <a href={src(r.id)} target="_blank" rel="noreferrer"><img src={src(r.id)} alt="نقاشی دور" className="w-28 rounded border-2 border-ink" /></a> : '—'])} />
    </>
  )
}
