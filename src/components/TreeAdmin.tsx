import { useEffect, useState } from 'react'
import { toFa } from '../lib/persian'

type Item = { id: string; label: string; count?: number; at?: string }
type Profile = { name: string; games: number; with: { id: string; name: string; n: number }[]; drawings: { id: string; word: string | null; has: boolean }[] }

async function tree(kind: string, id?: string, action?: string) {
  const res = await (action
    ? fetch('/api/admin/tree', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, kind, id }) })
    : fetch(`/api/admin/tree?kind=${kind}${id ? `&id=${id}` : ''}`)).catch(() => null)
  if (res?.ok) return res.json()
  window.alert('انجام نشد. دوباره تلاش کن.')
  return null
}
const sure = (text: string) => window.confirm(`${text} برای همیشه حذف شود؟`)
const STYLE: Record<string, [string, string]> = { room: ['🚪', 'bg-firuze-soft'], game: ['🎮', 'bg-saffron-soft'], player: ['👤', 'bg-anar-soft'] }
type Round = { id: string; number: number; word: string | null; painter: string | null; size_bytes: number | null; messages?: { nickname: string; text: string; correct?: boolean }[] | null }

/** چت و نقاشی‌های یک بازی، دور به دور */
function GameChat({ id, close }: { id: string; close: () => void }) {
  const [rounds, setRounds] = useState<Round[] | null>(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    void fetch(`/api/admin/data?view=game&id=${id}`).then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => setRounds(d.rounds ?? [])).catch(() => setError(true))
  }, [id])
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-ink/60 p-3 sm:items-center" onClick={(e) => e.target === e.currentTarget && close()}>
      <div role="dialog" aria-modal="true" className="card max-h-[85vh] w-full max-w-lg space-y-3 overflow-y-auto p-4">
        <div className="flex items-center justify-between gap-2"><h2 className="text-lg font-black">💬 چت و نقاشی‌های بازی</h2><button className="btn-plain px-3 py-1 text-sm" onClick={close}>بستن</button></div>
        {error ? <p>دریافت نشد. دوباره تلاش کن.</p> : !rounds ? <p>در حال بارگذاری…</p> : !rounds.length ? <p>این بازی دوری ندارد.</p> : rounds.map((r) => (
          <section key={r.id} className="rounded-xl border-2 border-ink p-3">
            <p className="font-black">دور {toFa(r.number)} · 🎨 نقاش: {r.painter ?? '—'}</p>
            <p className="text-sm">کلمه: «{r.word ?? '—'}»</p>
            {r.size_bytes ? <img src={`/api/admin/drawing/${r.id}`} alt={`نقاشی ${r.painter ?? ''}`} loading="lazy" className="mx-auto my-2 w-full max-w-64 rounded-lg border-2 border-ink bg-white" /> : null}
            {!r.messages?.length ? <p className="text-sm text-ink/60">پیامی نیست.</p> : (
              <ul className="mt-2 space-y-1 text-sm">
                {r.messages.map((m, i) => (
                  <li key={i} className={`rounded-lg px-2 py-1 ${m.correct ? 'bg-firuze-soft' : m.nickname === r.painter ? 'bg-saffron-soft' : 'bg-ink/5'}`}>
                    <b>{m.nickname}{m.nickname === r.painter ? ' (نقاش)' : ''}:</b> <span className="break-words">{m.text}</span> {m.correct && '✅'}
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </div>
  )
}

const CHILD: Record<string, string> = { rooms: 'room', room: 'game', game: 'player', players: 'player' }
const DEL: Record<string, string> = { rooms: 'rooms', room: 'games', game: 'players', players: 'players' }

function Branch({ kind, id, open, reload }: { kind: string; id?: string; open: (player: string) => void; reload?: number }) {
  const [items, setItems] = useState<Item[] | null>(null)
  const [shown, setShown] = useState<string[]>([])
  const [chat, setChat] = useState('')
  const load = () => void tree(kind, id).then((d) => d && setItems(d.items))
  useEffect(load, [kind, id, reload])
  if (!items) return <p className="p-2">در حال بارگذاری…</p>
  if (!items.length) return <p className="p-2 text-ink/60">چیزی نیست.</p>
  const child = CHILD[kind]
  const [icon, color] = STYLE[child]
  return (
    <ul className="space-y-1">
      {items.map((x) => (
        <li key={x.id}>
          <div className={`card flex items-center gap-2 p-2 ${color}`}>
            <button className="min-w-0 flex-1 text-right" onClick={() => (child === 'player' ? open(x.id) : setShown(shown.includes(x.id) ? shown.filter((i) => i !== x.id) : [...shown, x.id]))}>
              <b className="break-words">{child !== 'player' && (shown.includes(x.id) ? '▾ ' : '◂ ')}{icon} {x.label}</b>
              <span className="block text-xs text-ink/60">
                {x.count !== undefined && `${toFa(x.count)} ${child === 'room' ? 'بازی' : 'بازیکن'} · `}
                {x.at && new Date(x.at).toLocaleString('fa-IR')}
              </span>
            </button>
            {child === 'game' && <button className="shrink-0 rounded-lg border-2 border-ink bg-white px-2 py-1 text-xs font-black" onClick={() => setChat(x.id)}>💬 چت</button>}
            <button className="btn-danger px-2 py-1 text-xs" onClick={() => sure(child === 'player' ? `بازیکن «${x.label}» با همه‌ی سابقه‌اش` : `${icon} ${x.label}`) && void tree(DEL[kind], x.id, 'delete').then(load)}>حذف</button>
          </div>
          {child !== 'player' && shown.includes(x.id) && <div className="mr-3 mt-1 border-r-2 border-ink/30 pr-2"><Branch kind={child} id={x.id} open={open} /></div>}
        </li>
      ))}
      {chat && <li><GameChat id={chat} close={() => setChat('')} /></li>}
    </ul>
  )
}

function PlayerProfile({ id, open, close }: { id: string; open: (player: string) => void; close: () => void }) {
  const [p, setP] = useState<Profile | null>(null)
  const load = () => void tree('player', id).then((d) => d && setP(d.profile))
  useEffect(load, [id])
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-ink/60 p-3 sm:items-center" onClick={(e) => e.target === e.currentTarget && close()}>
      <div role="dialog" aria-modal="true" className="card max-h-[85vh] w-full max-w-lg space-y-3 overflow-y-auto p-4">
        <button className="btn-plain px-3 py-1 text-sm" onClick={close}>بستن</button>
        {!p ? <p>در حال بارگذاری…</p> : (
          <>
            <h2 className="text-xl font-black">{p.name}</h2>
            <p>{toFa(p.games)} بار بازی کرده</p>
            <b>با این‌ها بازی کرده:</b>
            <div className="flex flex-wrap gap-2">
              {p.with.map((w) => <button key={w.id} className="btn-plain px-2 py-1 text-sm" onClick={() => open(w.id)}>{w.name} ({toFa(w.n)})</button>)}
            </div>
            <b>کشیده‌ها:</b>
            <div className="grid grid-cols-2 gap-2">
              {p.drawings.map((d) => (
                <div key={d.id} className="card p-2 text-center text-sm">
                  {d.has && <a href={`/api/admin/drawing/${d.id}`} target="_blank" rel="noreferrer"><img src={`/api/admin/drawing/${d.id}`} alt={d.word ?? ''} loading="lazy" className="w-full bg-white" /></a>}
                  <p>{d.word ?? '—'}</p>
                  {d.has && <button className="btn-danger px-2 py-1 text-xs" onClick={() => sure('این نقاشی') && void tree('drawings', d.id, 'delete').then(load)}>حذف نقاشی</button>}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export default function TreeAdmin() {
  const [root, setRoot] = useState<'rooms' | 'players'>('rooms')
  const [player, setPlayer] = useState('')
  const [version, setVersion] = useState(0)
  const all = (kind: string, label: string) => (
    <button className="btn-danger px-2 py-1 text-xs" onClick={() => sure(label) && void tree(kind, undefined, 'delete_all').then(() => setVersion(version + 1))}>حذف {label}</button>
  )
  return (
    <>
      <div className="mb-3 flex flex-wrap gap-2">
        <button className={root === 'rooms' ? 'btn-lapis px-3 py-1' : 'btn-plain px-3 py-1'} onClick={() => setRoot('rooms')}>اتاق‌ها</button>
        <button className={root === 'players' ? 'btn-lapis px-3 py-1' : 'btn-plain px-3 py-1'} onClick={() => setRoot('players')}>همه‌ی بازیکنان</button>
      </div>
      <p className="mb-2 flex flex-wrap gap-2 text-xs font-bold">
        {Object.entries(STYLE).map(([k, [icon, color]]) => <span key={k} className={`rounded-md border-2 border-ink px-2 ${color}`}>{icon} {k === 'room' ? 'اتاق' : k === 'game' ? 'بازی' : 'بازیکن'}</span>)}
      </p>
      <Branch key={root} kind={root} reload={version} open={setPlayer} />
      <div className="card mt-6 flex flex-wrap gap-2 p-3">
        {all('rooms', 'همه‌ی اتاق‌ها')}
        {all('games', 'همه‌ی بازی‌ها')}
        {all('players', 'همه‌ی بازیکنان')}
        {all('drawings', 'همه‌ی نقاشی‌ها')}
        {all('bot_drawings', 'نقاشی‌های ربات')}
        {all('bot_players', 'بازیکنان ربات')}
      </div>
      {player && <PlayerProfile key={player} id={player} open={setPlayer} close={() => { setPlayer(''); setVersion(version + 1) }} />}
    </>
  )
}
