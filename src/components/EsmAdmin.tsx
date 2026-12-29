import { useEffect, useState } from 'react'
import { CATS } from '../lib/esm'
import { toFa } from '../lib/persian'

type Data = { on: boolean; bots: boolean; private: boolean; games: { id: number; room: string; letter: string; at: string; result: { id: string; n: string; a: string[]; p: number[]; sum: number }[] }[] }

export default function EsmAdmin() {
  const [data, setData] = useState<Data | null>(null)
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
      {!data.games.length && <p className="card p-4">هنوز دستی بازی نشده.</p>}
      {data.games.map((g) => (
        <details key={g.id} className="card mb-2 p-3">
          <summary>{g.room} · حرف «{g.letter}» · {new Date(g.at).toLocaleString('fa-IR')}</summary>
          {g.result.map((r) => (
            <div key={r.id} className="mt-2">
              <b>{r.n}: {toFa(r.sum)}</b>
              <div className="flex flex-wrap gap-2 text-sm">
                {r.a.map((a, i) => a && (
                  <span key={i}>
                    {CATS[i]}: {a} ({toFa(r.p[i])})
                    {r.p[i] === 0 && <button className="btn-plain mr-1 px-2" onClick={() => window.confirm(`«${a}» از این به بعد برای ${CATS[i]} قبول شود؟`) && void call({ action: 'add', cat: i, word: a })}>قبول کن</button>}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </details>
      ))}
    </>
  )
}
