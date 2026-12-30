import { useEffect, useState } from 'react'
import { CATS } from '../lib/esm'
import { toFa } from '../lib/persian'

type Data = { accepted: string[]; rooms: { code: string; name: string; players: { n: string; bot: boolean }[] }[]; on: boolean; bots: boolean; private: boolean; games: { id: number; room: string; letter: string; at: string; result: { id: string; n: string; a: string[]; p: number[]; sum: number }[] }[] }

const Who = ({ name, bot }: { name: string; bot: boolean }) => (
  <span className={`rounded-md border-2 border-ink px-2 text-sm font-bold ${bot ? 'bg-saffron-soft' : 'bg-firuze-soft'}`}>{bot ? '🤖 ربات' : '👤 واقعی'}: {name}</span>
)

export default function EsmAdmin() {
  const [data, setData] = useState<Data | null>(null)
  const [read, setRead] = useState<number[]>(() => {
    try { return JSON.parse(localStorage.getItem('esm_read') ?? '[]') } catch { return [] }
  })
  const markRead = (id: number) => {
    if (read.includes(id)) return
    const next = [...read, id].slice(-500)
    setRead(next)
    try { localStorage.setItem('esm_read', JSON.stringify(next)) } catch { /* بدون حافظه‌ی مرورگر */ }
  }
  const call = async (body?: object) => {
    const res = await fetch('/api/admin/esm', body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined).catch(() => null)
    if (res?.ok) setData(await res.json())
    else window.alert('انجام نشد. دوباره تلاش کن.')
  }
  useEffect(() => { void call() }, [])

  if (!data) return <div className="card p-6 text-center">در حال بارگذاری…</div>
  return (
    <>
      <div className="card mb-4 flex items-center justify-between p-3">
        <b>اسم‌فامیل در سایت: {data.on ? 'فعال' : 'غیرفعال'}</b>
        <button className={data.on ? 'btn-danger px-3 py-2' : 'btn-lapis px-3 py-2'} onClick={() => void call({ action: 'toggle', word: data.on ? 'off' : 'on' })}>{data.on ? 'غیرفعال کن' : 'فعال کن'}</button>
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        {([['esm_bots', 'ربات‌های عمومی', data.bots], ['esm_private', 'اتاق‌های خصوصی ربات', data.private]] as const).map(([key, label, on]) => (
          <button key={key} className={on ? 'btn-lapis px-3 py-2' : 'btn-plain px-3 py-2'} onClick={() => void call({ action: 'flag', word: `${key}:${on ? 'off' : 'on'}` })}>
            {label}: {on ? 'روشن' : 'خاموش'}
          </button>
        ))}
      </div>
      <h2 className="mb-2 font-black">اتاق‌های الان</h2>
      {!data.rooms.length && <p className="card mb-3 p-3 text-sm">اتاقی باز نیست.</p>}
      {data.rooms.map((r) => (
        <div key={r.code} className="card mb-2 p-3">
          <p className="font-bold">🚪 {r.name} · <span dir="ltr">{r.code}</span></p>
          <div className="mt-1 flex flex-wrap gap-2">{r.players.map((p, i) => <Who key={i} name={p.n} bot={p.bot} />)}</div>
        </div>
      ))}
      <h2 className="mb-2 mt-5 font-black">دست‌های بازی‌شده</h2>
      {!data.games.length && <p className="card p-3 text-sm">هنوز دستی بازی نشده.</p>}
      {data.games.map((g) => (
        <details key={g.id} className={`card mb-2 p-3 ${read.includes(g.id) ? 'opacity-70' : 'bg-saffron-soft'}`} onToggle={(e) => e.currentTarget.open && markRead(g.id)}>
          <summary className="cursor-pointer text-sm">{read.includes(g.id) ? <span className="ml-1 text-xs text-ink/60">✓ دیده‌شده</span> : <span className="ml-1 rounded-md bg-anar px-1.5 text-xs font-bold text-white">جدید</span>}<b>{g.room}</b> · حرف «{g.letter}» · {new Date(g.at).toLocaleString('fa-IR')}</summary>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {g.result.map((r) => (
              <div key={r.id} className="rounded-xl border-2 border-ink p-2">
                <p className="mb-1 flex items-center justify-between gap-2"><Who name={r.n} bot={r.id.startsWith('x')} /><b>{toFa(r.sum)} امتیاز</b></p>
                <ul className="divide-y divide-ink/10 text-sm">
                  {r.a.map((a, i) => (
                    <li key={i} className="flex items-center gap-2 py-1">
                      <span className="w-12 shrink-0 text-ink/60">{CATS[i]}</span>
                      <span className="min-w-0 flex-1 break-words">{a || '—'}</span>
                      {a && r.p[i] === 0 && !r.id.startsWith('x') && (data.accepted.includes(`${i}:${a}`) ? (
                        <span role="status" className="shrink-0 rounded-md bg-green-600 px-1.5 text-xs font-bold text-white">✓ قبول شد</span>
                      ) : (
                        <button className="shrink-0 rounded-md border border-ink/40 px-1.5 text-xs" title={`«${a}» برای ${CATS[i]} قبول شود`} onClick={() => window.confirm(`«${a}» از این به بعد برای ${CATS[i]} قبول شود؟`) && void call({ action: 'add', cat: i, word: a })}>قبول</button>
                      ))}
                      <b className="w-6 shrink-0 text-left">{toFa(r.p[i])}</b>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </details>
      ))}
    </>
  )
}
