import { useEffect, useState } from 'react'

export default function SupportSettings() {
  const [data, setData] = useState<{ on: boolean; minutes: number } | null>(null)
  const [minutes, setMinutes] = useState('10')
  const call = async (body?: object) => {
    const res = await fetch('/api/admin/support', body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined).catch(() => null)
    if (!res?.ok) return body ? window.alert('ذخیره نشد. دوباره تلاش کن.') : undefined
    const next = await res.json()
    setData(next)
    setMinutes(String(next.minutes))
  }
  useEffect(() => { void call() }, [])
  if (!data) return null
  return (
    <div className="card mb-4 flex flex-wrap items-center gap-2 p-3 text-sm">
      <b>💛 پیام حمایت</b>
      <button className={`rounded-lg border-2 border-ink px-3 py-1 font-black ${data.on ? 'bg-green-600 text-white' : 'bg-white'}`} onClick={() => void call({ on: !data.on })}>
        {data.on ? 'روشن' : 'خاموش'}
      </button>
      <span>بعد از</span>
      <input className="field w-20 text-center" type="number" min={1} max={240} aria-label="دقیقه" value={minutes} onChange={(e) => setMinutes(e.target.value)} />
      <span>دقیقه</span>
      <button className="btn-lapis px-3 py-1" disabled={!Number(minutes) || Number(minutes) === data.minutes} onClick={() => void call({ minutes: Number(minutes) })}>ذخیره</button>
    </div>
  )
}
