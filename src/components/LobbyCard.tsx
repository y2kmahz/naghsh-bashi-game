import { useState } from 'react'
import { copyText, formatCode, inviteLink, toFa } from '../lib/persian'
import type { RoomState } from '../lib/types'
import { useToast } from './Toast'

type Props = {
  state: RoomState
  busy: boolean
  onStart: () => void
}

export default function LobbyCard({ state, busy, onStart }: Props) {
  const toast = useToast()
  const { room, me, players } = state
  const [copied, setCopied] = useState(false)
  const enough = players.length >= 2
  const hasScores = players.some((p) => p.score > 0)
  const host = players.find((p) => p.is_host)

  const copy = async (text: string, msg: string) => {
    const ok = await copyText(text)
    toast.show(ok ? msg : 'کپی انجام نشد؛ دستی بردار')
    setCopied(ok)
  }

  return (
    <div className="card mx-auto mt-4 max-w-xl p-5 text-center sm:p-8">
      <h1 className="text-2xl font-black">{hasScores ? 'بازی تمام شد' : 'لابی اتاق'}</h1>
      <p className="mt-1 text-ink/70">
        «{room.name}» · {room.is_public ? 'اتاق عمومی' : 'اتاق خصوصی'} · تا {toFa(room.max_players)} نفر
      </p>

      <div className="mx-auto mt-4 w-fit rounded-2xl border-2 border-dashed border-ink bg-tile px-8 py-3">
        <div className="text-xs font-bold text-ink/60">کد اتاق</div>
        <div className="text-4xl font-black tracking-[0.2em]">{formatCode(room.code)}</div>
      </div>

      <div className="mt-4 flex flex-wrap justify-center gap-3">
        <button className="btn-plain" onClick={() => void copy(inviteLink(room.code), 'لینک دعوت کپی شد')}>
          {copied ? 'کپی شد ✓' : 'کپی لینک دعوت'}
        </button>
        <button className="btn-plain" onClick={() => void copy(room.code, 'کد اتاق کپی شد')}>
          کپی کد اتاق
        </button>
      </div>
      {!room.is_public && (
        <p className="mt-2 text-sm text-ink/70">این اتاق خصوصی است؛ کد یا لینک را فقط برای کسانی بفرست که می‌خواهی وارد شوند.</p>
      )}

      <h2 className="mb-2 mt-6 text-start text-lg font-black">
        بازیکنان ({toFa(players.length)} از {toFa(room.max_players)})
      </h2>
      <ul className="space-y-2 text-start">
        {players.map((p, i) => (
          <li key={p.id} className="flex items-center gap-3 rounded-xl border-2 border-ink bg-white px-3 py-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-lapis-soft text-sm font-black">{toFa(i + 1)}</span>
            <span className="min-w-0 flex-1 truncate font-black">{p.nickname}</span>
            {p.is_me && <span className="rounded-md bg-ink px-1.5 py-0.5 text-[11px] font-bold text-white">تو</span>}
            {p.is_host && <span className="rounded-md bg-saffron px-1.5 py-0.5 text-[11px] font-black">میزبان</span>}
            {hasScores && <span className="font-black">{toFa(p.score)} امتیاز</span>}
          </li>
        ))}
      </ul>

      <div className="mt-6">
        {me.is_host ? (
          <>
            <button className="btn-primary w-full py-4 text-xl sm:w-auto sm:px-12" disabled={!enough || busy} onClick={onStart}>
              {busy ? 'در حال شروع…' : hasScores ? 'شروع بازی تازه' : 'شروع بازی'}
            </button>
            {!enough && <p className="mt-2 text-sm font-bold text-ink/70">برای شروع حداقل ۲ بازیکن لازم است. دوستت را دعوت کن.</p>}
            {enough && <p className="mt-2 text-sm text-ink/70">هر وقت همه آماده بودند شروع را بزن. بعد از شروع هم می‌توانند وارد شوند.</p>}
          </>
        ) : (
          <p className="rounded-xl bg-saffron-soft px-4 py-3 font-bold">
            منتظر بمان تا {host?.nickname ?? 'میزبان'} بازی را شروع کند…
          </p>
        )}
      </div>
    </div>
  )
}
