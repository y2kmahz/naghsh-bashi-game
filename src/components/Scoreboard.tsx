import type { PlayerInfo } from '../lib/types'
import { toFa } from '../lib/persian'
import KickButton from './KickButton'

const TINTS = ['bg-saffron', 'bg-firuze', 'bg-anar-soft', 'bg-lapis-soft']

function tint(name: string) {
  let h = 0
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return TINTS[h % TINTS.length]
}

type Props = {
  players: PlayerInfo[]
  nextPainterId?: string | null
  onKick?: (playerId: string) => void
}

// بازیکنان به ترتیب نوبت نقاشی فهرست می‌شوند
export default function Scoreboard({ players, nextPainterId, onKick }: Props) {
  const top = Math.max(0, ...players.map((p) => p.score))
  return (
    <section
      aria-label="امتیازها"
      className="-mx-3 flex gap-3 overflow-x-auto px-3 pb-1 sm:-mx-4 sm:px-4 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0 lg:pb-0"
    >
      {players.map((p) => {
        const status = !p.is_active
          ? 'قطع ارتباط…'
          : p.is_painter
          ? 'نقاش این دور'
          : p.has_guessed
            ? 'درست حدس زد ✓'
            : p.id === nextPainterId
              ? 'نقاش دور بعد'
              : 'حدس‌زننده'
        return (
          <div
            key={p.id}
            className={`card flex min-w-[10.5rem] shrink-0 items-center gap-3 p-3 lg:min-w-0 ${
              !p.is_active ? 'opacity-60' : ''
            } ${
              p.is_painter ? 'bg-saffron-soft' : p.has_guessed ? 'bg-firuze-soft' : ''
            }`}
          >
            <span
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-ink text-xl font-black ${tint(p.nickname)}`}
              aria-hidden="true"
            >
              {p.nickname.trim().charAt(0)}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="truncate font-black">{p.nickname}</span>
                {p.is_me && <span className="shrink-0 rounded-md bg-ink px-1.5 py-0.5 text-[11px] font-bold text-white">تو</span>}
                {top > 0 && p.score === top && <span aria-label="صدرنشین" title="صدرنشین">👑</span>}
              </div>
              <div className="truncate text-xs font-bold text-ink/70">{status}</div>
            </div>
            {onKick && !p.is_me && <KickButton name={p.nickname} onKick={() => onKick(p.id)} />}
            <div className="text-end">
              <div className="text-2xl font-black leading-none">{toFa(p.score)}</div>
              <div className="text-[11px] font-bold text-ink/60">امتیاز</div>
            </div>
          </div>
        )
      })}
    </section>
  )
}
