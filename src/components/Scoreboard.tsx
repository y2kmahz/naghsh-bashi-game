import type { PlayerInfo } from '../lib/types'
import { toFa } from '../lib/persian'

const TINTS = ['bg-saffron', 'bg-firuze', 'bg-anar-soft', 'bg-lapis-soft']

function tint(name: string) {
  let h = 0
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return TINTS[h % TINTS.length]
}

export default function Scoreboard({ players }: { players: PlayerInfo[] }) {
  return (
    <section aria-label="امتیازها" className="grid grid-cols-2 gap-3 lg:grid-cols-1">
      {players.map((p) => (
        <div
          key={p.id}
          className={`card flex items-center gap-3 p-3 ${p.is_painter ? 'bg-saffron-soft' : ''}`}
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
            </div>
            <div className="text-xs font-bold text-ink/70">
              {p.is_painter ? 'نقاش این دور' : 'حدس‌زننده'}
            </div>
          </div>
          <div className="text-end">
            <div className="text-2xl font-black leading-none">{toFa(p.score)}</div>
            <div className="text-[11px] font-bold text-ink/60">امتیاز</div>
          </div>
        </div>
      ))}
    </section>
  )
}
