import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import EmojiAdmin from '../components/EmojiAdmin'
import WordsAdmin from '../components/WordsAdmin'
import EsmAdmin from '../components/EsmAdmin'
import TreeAdmin from '../components/TreeAdmin'
import { artOf, vectorOf } from '../lib/train'
import SupportSettings from '../components/SupportSettings'
import Logo from '../components/Logo'
import { toFa } from '../lib/persian'

type View = 'dashboard' | 'players' | 'rooms' | 'games' | 'drawings' | 'feedback' | 'emoji' | 'words' | 'esm' | 'player' | 'room' | 'game'
type Go = (view: View, id?: string) => void
type Kind = 'player' | 'room' | 'game'

const CONFIRM: Record<Kind, string> = {
  player: 'این بازیکن و امتیازهایش از تاریخچه حذف شود؟',
  room: 'این اتاق با همه‌ی بازی‌ها و نقاشی‌هایش حذف شود؟',
  game: 'این بازی و نقاشی‌هایش حذف شود؟',
}

const TABS: [View, string][] = [['dashboard', '🏠 خانه'], ['rooms', '🚪 اتاق‌ها'], ['drawings', '🎨 نقاشی‌ها'], ['feedback', '📮 پیام‌ها'], ['emoji', '🧩 ایموجی'], ['words', '📝 کلمه‌ها'], ['esm', '✍️ اسم‌فامیل']]
const STATUS: Record<string, string> = { playing: 'در حال بازی', waiting: 'منتظر شروع', closed: 'بسته شده', completed: 'کامل', aborted: 'نیمه‌تمام' }
const FILTERS: Partial<Record<View, [string, string][]>> = {
  dashboard: [['day', 'روزانه'], ['week', 'هفتگی'], ['month', 'ماهانه']],
  rooms: [['', 'همه'], ['public', 'عمومی'], ['private', 'خصوصی'], ['waiting', 'منتظر شروع'], ['playing', 'در حال بازی'], ['closed', 'بسته شده']],
  games: [['', 'همه'], ['playing', 'در حال بازی'], ['completed', 'کامل'], ['aborted', 'نیمه‌تمام']],
  drawings: [['', 'جدیدترین'], ['human', 'فقط کاربرای واقعی'], ['size', 'حجیم‌ترین']],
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
    if (view === 'emoji' || view === 'words' || view === 'esm' || view === 'rooms') return setError('')
    try {
      const params = new URLSearchParams({ view, id, q, status, from, to, page: String(page) })
      const res = await fetch(`/api/admin/data?${params}`, { signal })
      if (res.status === 401) return navigate('/', { replace: true })
      if (!res.ok) throw new Error()
      const body = await res.json()
      if (view === 'dashboard') {
        const recent = await fetch('/api/admin/data?view=games', { signal })
        body.recent = recent.ok ? ((await recent.json()) as any[]).slice(0, 5) : []
      }
      if (view === 'room') body.id = id
      setResult({ view, data: body })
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
    if (['player', 'room', 'game'].includes(view)) go(view === 'room' ? 'rooms' : view === 'game' ? 'games' : 'players')
    else void load()
  }

  const data = result && result.view === view ? result.data : null
  const isList = ['players', 'games', 'drawings'].includes(view)
  const filters = view === 'rooms' ? undefined : FILTERS[view]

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

      {HINT[view] && <p className="mb-3 text-sm text-ink/70">{HINT[view]}</p>}

      {isList && (
        <div className="mb-4 space-y-2">
          <div className="flex gap-2">
            <input className="field min-w-0 flex-1" placeholder="جست‌وجوی نام یا کد اتاق…" value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} />
            <button className="btn-plain px-3 py-2 text-sm" onClick={() => { setMore(!more); setFrom(''); setTo('') }}>📅 تاریخ</button>
          </div>
          {more && (
            <div className="flex flex-wrap gap-2">
              {([['از', from, setFrom], ['تا', to, setTo]] as const).map(([label, value, set]) => (
                <label key={label} className="text-sm font-bold">{label}
                  <input type="date" className="field w-auto" value={value} onChange={(e) => { set(e.target.value); setPage(0) }} />
                </label>
              ))}
            </div>
          )}
          {filters && <Chips options={filters} value={status} onChange={(v) => { setStatus(v); setPage(0) }} />}
        </div>
      )}

      {['player', 'room', 'game'].includes(view) && (
        <button className="btn-plain mb-3 px-3 py-2 text-sm" onClick={() => go(view === 'room' ? 'rooms' : view === 'game' ? 'games' : 'players')}>بازگشت</button>
      )}

      {error && <p role="alert" className="mb-3 rounded-lg bg-anar-soft px-3 py-2 font-bold text-anar">{error}</p>}
      {view === 'rooms' ? <TreeAdmin /> : view === 'esm' ? <EsmAdmin /> : view === 'words' ? <WordsAdmin /> : view === 'emoji' ? <EmojiAdmin /> : view === 'feedback' ? <><SupportSettings /><Inbox /></> : !data ? <div className="card p-6 text-center">در حال بارگذاری…</div> : <Body onWord={(w) => { setQ(w); setPage(0) }} query={new URLSearchParams({ view, id, q, status, from, to, page: String(page) }).toString()} reload={() => void load()} view={view} setPeriod={setStatus} period={status} data={data} go={go} remove={remove} removeRecord={removeRecord} />}

      {isList && data && (
        <div className="mt-4 flex justify-center gap-2">
          {page > 0 && <button className="btn-plain" onClick={() => setPage(page - 1)}>قبلی</button>}
          {data.length === 50 && <button className="btn-plain" onClick={() => setPage(page + 1)}>بعدی</button>}
        </div>
      )}
    </div>
  )
}

const HINT: Partial<Record<View, string>> = {
  rooms: 'هر اتاق می‌تواند چند بازی داشته باشد. روی اتاق بزن تا آدم‌ها و بازی‌هایش را ببینی.',
  games: 'هر بازی چند دور دارد. روی بازی بزن تا دور به دور و نقاشی‌ها را ببینی.',
  players: 'روی هر نفر بزن تا بازی‌ها و هم‌بازی‌هایش را ببینی.',
}

function Chips({ options, value, onChange }: { options: [string, string][]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map(([v, label]) => (
        <button key={v} className={`rounded-full border-2 border-ink px-3 py-1 text-sm font-bold ${value === v ? 'bg-ink text-white' : 'bg-white'}`} onClick={() => onChange(v)}>{label}</button>
      ))}
    </div>
  )
}

const Title = ({ children }: { children: ReactNode }) => <h2 className="mb-2 mt-6 text-lg font-black">{children}</h2>
const Empty = () => <div className="card p-6 text-center text-ink/70">هنوز چیزی اینجا نیست.</div>

// یک ردیف: کلِ متن قابل کلیک است و دکمه‌ی حذف جداست
function Row({ icon, title, sub, badge, open, del }: { icon: string; title: ReactNode; sub: ReactNode; badge?: string; open: () => void; del?: () => void }) {
  return (
    <div className="card mb-3 flex items-center gap-2 p-3">
      <button className="flex min-w-0 flex-1 items-center gap-3 text-start" onClick={open}>
        <span className="text-2xl">{icon}</span>
        <span className="min-w-0 flex-1">
          <span className="block font-black">{title} {badge && <span className="rounded-full bg-firuze/20 px-2 text-xs">{badge}</span>}</span>
          <span className="block text-sm text-ink/70">{sub}</span>
        </span>
        <span aria-hidden>‹</span>
      </button>
      {del && <button className="px-2 text-xl" title="حذف" aria-label="حذف" onClick={del}>🗑️</button>}
    </div>
  )
}

function Chart({ title, bars }: { title: string; bars: { label: string; count: number }[] }) {
  const max = Math.max(1, ...bars.map((c) => c.count))
  return (
    <>
      <h3 className="mb-1 mt-4 font-black">{title}</h3>
      <div className="card flex h-44 items-end gap-1 overflow-x-auto p-3">
        {bars.map((c) => (
          <div key={c.label} className="flex h-full w-16 shrink-0 flex-col items-center justify-end text-xs">
            <span>{n(c.count)}</span>
            <div className="w-8 rounded-t border-2 border-ink bg-firuze" style={{ height: `${(c.count / max) * 70}%` }} />
            <span>{c.label}</span>
          </div>
        ))}
      </div>
    </>
  )
}

function Switches() {
  const [flags, setFlags] = useState<Record<string, boolean> | null>(null)
  const call = async (init?: RequestInit) => {
    const res = await fetch('/api/admin/settings', init).catch(() => null)
    if (res?.ok) setFlags(await res.json())
    else window.alert('تنظیمات در دسترس نیست.')
  }
  useEffect(() => { void call() }, [])
  if (!flags) return null
  return (
    <div className="card mt-6 space-y-2 p-3">
      {([['bots', 'ربات‌ها و اتاق‌های عمومی نمایشی'], ['private_demo', 'اتاق‌های خصوصی نمایشی']] as const).map(([key, label]) => (
        <div key={key} className="flex items-center justify-between gap-3">
          <span className="text-sm font-bold">{label}: {flags[key] ? '🟢 روشن' : '🔴 خاموش'}</span>
          <button
            className={`${flags[key] ? 'btn-danger' : 'btn-lapis'} px-3 py-1 text-sm`}
            onClick={() => void call({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key, on: !flags[key] }) })}
          >
            {flags[key] ? 'خاموش کن' : 'روشن کن'}
          </button>
        </div>
      ))}
    </div>
  )
}

function Drawings({ data, remove, query, reload, onWord }: { data: any[]; remove: (id: string) => void; query: string; reload: () => void; onWord: (word: string) => void }) {
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState('')
  const [train, setTrain] = useState<{ trained: string[]; known: string[]; bots: string[]; all: boolean; auto: boolean; words: [string, number][] } | null>(null)
  const [working, setWorking] = useState('')
  const callTrain = async (body?: object) => {
    const res = await fetch('/api/admin/train', body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined).catch(() => null)
    if (res?.ok) setTrain(await res.json())
    else if (body) window.alert('ثبت نشد. دوباره تلاش کن.')
  }
  useEffect(() => { void callTrain() }, [])
  const toggleTrain = async (id: string) => {
    setWorking(id)
    try {
      if (train?.trained.includes(id)) await callTrain({ action: 'remove', id })
      else {
        const vec = await vectorOf(src(id))
        if (vec) await callTrain({ action: 'add', id, vec })
        else window.alert('این نقاشی خالی است.')
      }
    } catch {
      window.alert('ثبت نشد. دوباره تلاش کن.')
    }
    setWorking('')
  }
  const [allWords, setAllWords] = useState<string[]>([])
  useEffect(() => {
    void fetch('/api/admin/words').then((r) => (r.ok ? r.json() : [])).then((l: { word: string }[]) => setAllWords(l.map((w) => w.word))).catch(() => {})
  }, [])
  // نقاشی‌هایی که ربات خودش هم از رویشان می‌کشد
  const [drawn, setDrawn] = useState<string[]>([])
  const callArt = async (body?: object) => {
    const res = await fetch('/api/admin/art', body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined).catch(() => null)
    if (res?.ok) setDrawn(await res.json())
    else if (body) window.alert('ثبت نشد. دوباره تلاش کن.')
  }
  useEffect(() => { void callArt() }, [])
  const toggleArt = async (id: string) => {
    setWorking(id)
    if (drawn.includes(id)) await callArt({ action: 'remove', id })
    else {
      const art = await artOf(src(id)).catch(() => null)
      if (art) await callArt({ action: 'add', id, art })
      else window.alert('این نقاشی را نمی‌شود برای ربات ثبت کرد.')
    }
    setWorking('')
  }
  // همه‌ی نقاشی‌های آدم‌ها که هنوز در حافظه‌ی ربات نیستند
  const trainAll = async () => {
    if (!train) return
    if (train.all) return void callTrain({ action: 'train_all:off' })
    await callTrain({ action: 'train_all:on' })
    let done = 0
    for (let page = 0; ; page++) {
      const res = await fetch(`/api/admin/data?view=drawings&page=${page}`).catch(() => null)
      if (!res?.ok) { window.alert('کامل نشد. دوباره خاموش و روشن کن.'); break }
      const rows = (await res.json()) as { id: string; word: string | null }[]
      for (const d of rows) {
        if (!d.word || train.known.includes(d.id) || train.bots.includes(d.id)) continue
        setBusy(`ربات دارد یاد می‌گیرد… ${toFa(++done)}`)
        const vec = await vectorOf(src(d.id)).catch(() => null)
        if (vec) await callTrain({ action: 'bulk', id: d.id, vec })
      }
      if (rows.length < 50) break
    }
    setBusy('')
  }
  // با تغییر جست‌وجو یا فیلتر، انتخاب‌ها پاک می‌شوند
  const filter = query.replace(/&page=\d+/, '')
  useEffect(() => setPicked(new Set()), [filter])

  const toggle = (id: string) => {
    const next = new Set(picked)
    if (!next.delete(id)) next.add(id)
    setPicked(next)
  }

  const selectAll = async () => {
    setBusy('در حال انتخاب…')
    const ids: string[] = []
    for (let page = 0; ; page++) {
      const res = await fetch(`/api/admin/data?${filter}&page=${page}`).catch(() => null)
      if (!res?.ok) { window.alert('انتخاب همه کامل نشد.'); break }
      const rows = (await res.json()) as { id: string }[]
      ids.push(...rows.map((r) => r.id))
      if (rows.length < 50) break
    }
    setPicked(new Set(ids))
    setBusy('')
  }

  const removePicked = async () => {
    if (!window.confirm(`${toFa(picked.size)} نقاشی برای همیشه حذف شود؟`)) return
    const left = new Set(picked)
    let done = 0
    for (const id of picked) {
      setBusy(`در حال حذف ${toFa(++done)} از ${toFa(picked.size)}…`)
      const res = await fetch(src(id), { method: 'DELETE' }).catch(() => null)
      if (res?.ok || res?.status === 404) left.delete(id)
    }
    setPicked(left)
    setBusy('')
    if (left.size) window.alert(`${toFa(left.size)} نقاشی حذف نشد.`)
    reload()
  }

  return (
    <>
      {train && (
        <div className="card mb-3 flex flex-wrap items-center gap-2 p-3 text-sm">
          <button className={`rounded-lg border-2 border-ink px-3 py-2 font-black ${train.all ? 'bg-green-600 text-white' : 'bg-white'}`} disabled={!!busy} onClick={() => void trainAll()}>
            🎓 آموزش از همه‌ی نقاشی‌ها: {train.all ? 'روشن' : 'خاموش'}
          </button>
          <button className={`rounded-lg border-2 border-ink px-3 py-2 font-black ${train.auto ? 'bg-green-600 text-white' : 'bg-white'}`} onClick={() => void callTrain({ action: `train_auto:${train.auto ? 'off' : 'on'}` })}>
            ♻️ آموزش خودکار از نقاشی‌های بعدی: {train.auto ? 'روشن' : 'خاموش'}
          </button>
          <input
            className="field w-full" list="all-words" placeholder="🔎 نقاشی‌های کدام کلمه؟" aria-label="فیلتر کلمه" value={new URLSearchParams(query).get('q') ?? ''}
            onChange={(e) => onWord(e.target.value)}
          />
          <datalist id="all-words">{allWords.map((w) => <option key={w} value={w} />)}</datalist>
        </div>
      )}
      <div className="card sticky top-2 z-10 mb-3 flex flex-wrap items-center gap-2 p-3">
        <button className="btn-plain px-3 py-2 text-sm" disabled={!!busy} onClick={() => void selectAll()}>☑️ انتخاب همه</button>
        {picked.size > 0 && (
          <>
            <button className="btn-plain px-3 py-2 text-sm" disabled={!!busy} onClick={() => setPicked(new Set())}>لغو انتخاب</button>
            <button className="btn-danger px-3 py-2 text-sm" disabled={!!busy} onClick={() => void removePicked()}>🗑️ حذف {toFa(picked.size)} نقاشی</button>
          </>
        )}
        {busy && <span className="text-sm font-bold">{busy}</span>}
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {data.map((d: any) => (
          <figure key={d.id} className={`card flex cursor-pointer flex-col gap-2 p-2 ${picked.has(d.id) ? 'ring-4 ring-lapis' : ''}`} onClick={() => !busy && toggle(d.id)}>
            <img src={src(d.id)} alt={d.word ?? 'نقاشی'} loading="lazy" className="aspect-[4/3] w-full rounded-xl border-2 border-ink" />
            <figcaption className="text-xs leading-6">
              <input type="checkbox" className="me-2 h-5 w-5 align-middle" checked={picked.has(d.id)} readOnly />
              <b>«{d.word ?? '—'}»</b> · {d.painter ?? '—'}<br />
              اتاق {toFa(d.code)} · {when(d.created_at)} · {size(d.size_bytes)}
            </figcaption>
            {train && d.word && !train.bots.includes(d.id) && (
              <button
                className={`rounded-lg border-2 border-ink px-2 py-1 text-xs font-black ${train.trained.includes(d.id) ? 'bg-green-600 text-white' : 'bg-saffron-soft'}`}
                disabled={!!working}
                onClick={(e) => { e.stopPropagation(); void toggleTrain(d.id) }}
              >
                {working === d.id ? 'در حال ثبت…' : train.trained.includes(d.id) ? '✓ ربات یاد گرفت (لغو)' : '🎓 استفاده برای آموزش ربات'}
              </button>
            )}
            {train && d.word && !train.bots.includes(d.id) && (
              <button
                className={`rounded-lg border-2 border-ink px-2 py-1 text-xs font-black ${drawn.includes(d.id) ? 'bg-green-600 text-white' : 'bg-firuze-soft'}`}
                disabled={!!working}
                onClick={(e) => { e.stopPropagation(); void toggleArt(d.id) }}
              >
                {drawn.includes(d.id) ? '✓ ربات این‌طور هم می‌کشد (لغو)' : '✏️ ربات این‌طور هم بکشد'}
              </button>
            )}
            <div className="flex justify-between text-xs">
              <a className="font-bold text-lapis underline" href={src(d.id)} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>بزرگ‌نمایی</a>
              <button className="font-bold text-anar" onClick={(e) => { e.stopPropagation(); remove(d.id) }}>حذف</button>
            </div>
          </figure>
        ))}
      </div>
    </>
  )
}

function Inbox() {
  const [items, setItems] = useState<any[] | null>(null)
  const [drafts, setDrafts] = useState<Record<string, string>>({})

  const call = async (body?: object) => {
    const res = await fetch('/api/admin/feedback', body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined).catch(() => null)
    if (res?.ok) setItems(await res.json())
    else window.alert('صندوق پیام در دسترس نیست.')
  }
  useEffect(() => { void call() }, [])

  if (!items) return <div className="card p-6 text-center">در حال بارگذاری…</div>
  if (!items.length) return <Empty />
  return (
    <>
      {items.map((m) => (
        <div key={m.id} className="card mb-3 space-y-2 p-3">
          <p className="text-sm"><b>👤 {m.nickname}</b> · {when(m.created_at)} {!m.reply && <span className="rounded-full bg-firuze/20 px-2 text-xs">بی‌جواب</span>}</p>
          <p className="whitespace-pre-wrap break-words">{m.message}</p>
          <textarea className="field w-full" placeholder="جواب تو…" maxLength={1000} value={drafts[m.id] ?? m.reply ?? ''} onChange={(e) => setDrafts({ ...drafts, [m.id]: e.target.value })} />
          <div className="flex justify-between">
            <button className="btn-lapis px-3 py-1 text-sm" disabled={!drafts[m.id]?.trim()} onClick={() => void call({ id: m.id, reply: drafts[m.id] })}>
              {m.reply ? 'ویرایش جواب' : 'ارسال جواب'}
            </button>
            <button className="btn-danger px-3 py-1 text-sm" onClick={() => window.confirm('این پیام حذف شود؟') && void call({ id: m.id, remove: true })}>حذف</button>
          </div>
        </div>
      ))}
    </>
  )
}

type BodyProps = { query: string; reload: () => void; view: View; period: string; setPeriod: (v: string) => void; data: any; go: Go; remove: (id: string) => void; removeRecord: (kind: Kind, id: string) => void; onWord: (word: string) => void }

function Body({ query, reload, view, period, setPeriod, data, go, remove, removeRecord, onWord }: BodyProps) {
  const gameRow = (g: any, canDelete = false) => (
    <Row key={g.id} icon="🎮" badge={STATUS[g.status]} title={g.code ? `بازی در اتاق ${toFa(g.code)}` : `بازی ${when(g.started_at)}`}
      sub={<>{g.players ? `👥 ${g.players.join('، ')}` : g.score !== undefined ? `امتیاز او: ${n(g.score)}` : ''}{g.code && <> · {when(g.started_at)}</>}</>}
      open={() => go('game', g.id)} del={canDelete ? () => removeRecord('game', g.id) : undefined} />
  )
  const person = (p: any, note?: string) => (
    <button key={`${p.id}${note}`} className="btn-plain px-3 py-2 text-sm" onClick={() => go('player', p.id)}>👤 {p.nickname}{note && ` · ${note}`}</button>
  )
  const danger = (kind: Kind, id: string, label: string) => (
    <button className="btn-danger mt-8 w-full py-2 text-sm" onClick={() => removeRecord(kind, id)}>🗑️ {label}</button>
  )

  if (view === 'dashboard') {
    const s = data.stats
    return (
      <>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {([['rooms', '🚪 اتاق‌ها', s.public_rooms + s.private_rooms, `${n(s.public_rooms)} عمومی · ${n(s.private_rooms)} خصوصی`],
            ['games', '🎮 بازی‌ها', s.games, `${n(s.playing)} در جریان`],
            ['players', '👤 بازیکنان', s.players, `${n(s.online)} آنلاین · ${n(s.active_24h)} فعال امروز`],
            ['drawings', '🎨 نقاشی‌ها', s.drawings, size(s.bytes)]] as const).map(([v, label, value, note]) => (
            <button key={v} className="card p-4 text-start" onClick={() => go(v)}>
              <div className="text-sm font-bold">{label}</div>
              <div className="text-3xl font-black">{n(value)}</div>
              <div className="text-xs text-ink/60">{note}</div>
            </button>
          ))}
        </div>
        <Title>آخرین بازی‌ها</Title>
        {data.recent.length ? data.recent.map((g: any) => gameRow(g)) : <Empty />}
        <Switches />
        <h2 className="mb-2 mt-6 text-lg font-black">نمودارها</h2>
        <Chips options={FILTERS.dashboard!} value={period || 'day'} onChange={setPeriod} />
        <Chart title="تعداد بازی‌ها" bars={group(data.chart, period)} />
        <Chart title="کاربران جدید (بدون ربات)" bars={group(data.users ?? [], period)} />
      </>
    )
  }

  if (view === 'rooms')
    return data.length ? data.map((r: any) => (
      <Row key={r.id} icon="🚪" badge={STATUS[r.status]} title={`اتاق ${toFa(r.code)} · ${r.name}`}
        sub={`${r.is_public ? 'عمومی' : 'خصوصی'} · سازنده: ${r.creator ?? '—'} · ${n(r.players?.length ?? 0)} نفر: ${r.players?.join('، ') ?? '—'} · ${when(r.created_at)}`}
        open={() => go('room', r.id)} del={() => removeRecord('room', r.id)} />
    )) : <Empty />

  if (view === 'games') return data.length ? data.map((g: any) => gameRow(g, true)) : <Empty />

  if (view === 'players')
    return data.length ? data.map((p: any) => (
      <Row key={p.id} icon="👤" title={p.nickname} sub={`${n(p.games)} بازی · ${n(p.score)} امتیاز · آخرین حضور: ${when(p.last_seen)}`}
        open={() => go('player', p.id)} del={() => removeRecord('player', p.id)} />
    )) : <Empty />

  // کادر فیلتر حتی وقتی نتیجه‌ای نیست می‌ماند
  if (view === 'drawings') return <><Drawings data={data} remove={remove} query={query} reload={reload} onWord={onWord} />{!data.length && <Empty />}</>

  if (view === 'player') {
    const p = data.performance
    return (
      <>
        <h1 className="text-2xl font-black">👤 {data.player?.nickname}</h1>
        <p className="text-sm text-ink/70">{n(p.games)} بازی · {n(p.wins)} برد · {n(p.total_score)} امتیاز · {n(p.correct_guesses)} حدس درست · {n(p.painted)} بار نقاشی</p>
        <p className="text-sm text-ink/70">اولین ورود: {when(data.player?.first_seen)} · آخرین حضور: {when(data.player?.last_seen)} · نام‌ها: {data.aliases?.join('، ')}</p>
        <Title>با چه کسانی بازی کرده</Title>
        <div className="flex flex-wrap gap-2">{data.coplayers.map((c: any) => person(c, `${toFa(c.games)} بازی`))}</div>
        <Title>بازی‌هایش</Title>
        {data.games.length ? data.games.map((g: any) => gameRow(g)) : <Empty />}
        {danger('player', data.player?.id, 'حذف این بازیکن')}
      </>
    )
  }

  if (view === 'room') {
    const events = data.players.flatMap((p: any) => [
      { at: p.joined_at, text: `${p.nickname} وارد شد` },
      ...(p.left_at ? [{ at: p.left_at, text: `${p.nickname} ${p.kicked ? 'اخراج شد' : 'خارج شد'}` }] : []),
    ]).sort((x: any, y: any) => x.at.localeCompare(y.at))
    const unique = [...new Map<string, any>(data.players.map((p: any) => [p.id, p])).values()]
    return (
      <>
        <h1 className="text-2xl font-black">🚪 اتاق {toFa(data.room?.code ?? '')} · {data.room?.name}</h1>
        <p className="text-sm text-ink/70">{data.room?.is_public ? 'عمومی' : 'خصوصی'} · ساخته شده: {when(data.room?.created_at)}</p>
        <Title>آدم‌های این اتاق</Title>
        <div className="flex flex-wrap gap-2">{unique.map((p: any) => person(p))}</div>
        <Title>بازی‌های این اتاق</Title>
        {data.games.length ? data.games.map((g: any) => gameRow(g)) : <Empty />}
        <details className="card mt-6 p-3">
          <summary className="cursor-pointer font-black">تاریخچه‌ی ورود و خروج</summary>
          {events.map((e: any, i: number) => <p key={i} className="mt-1 text-sm">{when(e.at)} — {e.text}</p>)}
        </details>
        {danger('room', data.id, 'حذف این اتاق')}
      </>
    )
  }

  const g = data.game
  return (
    <>
      <h1 className="text-2xl font-black">🎮 بازی {when(g?.started_at)}</h1>
      <p className="mb-2 text-sm text-ink/70">{STATUS[g?.status]} · {n(g?.rounds_played)} از {n(g?.rounds_total)} دور</p>
      <button className="btn-plain px-3 py-2 text-sm" onClick={() => go('room', g?.room_id)}>🚪 اتاق {toFa(g?.code ?? '')} ‹</button>
      <Title>نتیجه</Title>
      <div className="flex flex-wrap gap-2">{data.players.map((p: any) => person(p, `${p.rank === 1 && p.score > 0 ? '🏆 ' : ''}${toFa(p.score)} امتیاز`))}</div>
      <Title>دور به دور</Title>
      {data.rounds.map((r: any) => (
        <div key={r.id} className="card mb-3 flex flex-col gap-3 p-3 sm:flex-row">
          {r.size_bytes
            ? <a href={src(r.id)} target="_blank" rel="noreferrer" className="sm:w-56"><img src={src(r.id)} alt="نقاشی دور" className="w-full rounded-xl border-2 border-ink" /></a>
            : <div className="rounded-xl bg-ink/5 p-6 text-center text-sm sm:w-56">بدون نقاشی</div>}
          <div className="text-sm leading-7">
            <b>دور {n(r.number)}</b><br />
            🎨 {r.painter ?? '—'} کلمه‌ی «{r.word ?? '—'}» را کشید<br />
            ✅ {r.solvers ? r.solvers.map((x: any) => `${x.nickname} (+${toFa(x.points)})`).join('، ') : 'کسی درست حدس نزد'}
            {r.messages && (
              <details>
                <summary className="cursor-pointer font-black">💬 پیام‌ها ({toFa(r.messages.length)})</summary>
                {r.messages.map((m: any, i: number) => <p key={i}>{m.nickname}: {m.text} {m.correct && '✅'}</p>)}
              </details>
            )}
          </div>
        </div>
      ))}
      {danger('game', g?.id, 'حذف این بازی')}
    </>
  )
}
