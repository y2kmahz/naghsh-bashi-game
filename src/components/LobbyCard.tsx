import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { copyText, formatCode, inviteLink, toFa } from '../lib/persian'
import type { RoomState, WordCategory } from '../lib/types'
import SupportLink from './SupportLink'
import KickButton from './KickButton'
import { isWorld, WORLDS } from '../lib/worlds'
import { getToken } from '../lib/identity'
import { supabase } from '../lib/supabase'
import { useToast } from './Toast'

type Props = {
  state: RoomState
  busy: boolean
  onStart: (cycles: number, categories: string[]) => void
  onKick: (playerId: string) => void
}

const MEDALS = ['🥇', '🥈', '🥉']

export default function LobbyCard({ state, busy, onStart, onKick }: Props) {
  const toast = useToast()
  const { room, me, players } = state
  const [copied, setCopied] = useState(false)
  const [cycles, setCycles] = useState(2)
  const [allCats, setAllCats] = useState<WordCategory[]>([])
  const [picked, setPicked] = useState<string[] | null>(null) // null = همه
  const isHost = me.is_host
  // دنیای ویژه جدا نگه داشته می‌شود تا انتخاب‌های معمولی دست نخورند
  const [world, setWorld] = useState<string | null>(() => room.categories.find(isWorld) ?? null)
  const [asking, setAsking] = useState<string | null>(null)
  const [custom, setCustom] = useState(Boolean(room.allow_custom))
  const normalCats = allCats.filter((c) => !isWorld(c.name))
  useEffect(() => {
    if (!isHost) return
    let alive = true
    api.listCategories().then((c) => alive && setAllCats(c)).catch(() => {})
    return () => {
      alive = false
    }
  }, [isHost])
  const selected = picked ?? normalCats.map((c) => c.name)
  const toggleCat = (name: string) => {
    const cur = picked ?? normalCats.map((c) => c.name)
    const next = cur.includes(name) ? cur.filter((n) => n !== name) : [...cur, name]
    if (next.length === 0) return // حداقل یک دسته
    setPicked(next.length === normalCats.length ? null : next)
  }
  const chosenWords = normalCats.filter((c) => selected.includes(c.name)).reduce((s, c) => s + c.count, 0)
  const enough = players.length >= 2
  const over = room.game_over
  const host = players.find((p) => p.is_host)
  const ranked = [...players].sort((a, b) => b.score - a.score)
  const topScore = ranked[0]?.score ?? 0
  const winners = ranked.filter((p) => p.score === topScore && topScore > 0)

  const copy = async (text: string, msg: string) => {
    const ok = await copyText(text)
    toast.show(ok ? msg : 'کپی انجام نشد؛ دستی بردار')
    setCopied(ok)
  }

  return (
    <div className="card mx-auto mt-4 max-w-xl p-5 text-center sm:p-8">
      {over ? (
        <>
          <div className="text-5xl" aria-hidden="true">🏆</div>
          <h1 className="mt-1 text-2xl font-black">بازی تمام شد!</h1>
          {winners.length > 0 && (
            <p className="mt-1 text-lg font-black text-lapis">
              {winners.length === 1
                ? `${winners[0].nickname}${winners[0].is_me ? ' (تو)' : ''} برنده شد`
                : `${winners.map((w) => w.nickname).join(' و ')} مساوی شدند`}
            </p>
          )}
        </>
      ) : (
        <h1 className="text-2xl font-black">لابی اتاق</h1>
      )}
      {over && state.last_result && (
        <p className="mt-1 text-sm font-bold text-ink/70">کلمه‌ی آخر «{state.last_result.word}» بود.</p>
      )}
      {!isHost && !over && (
        <p className="mt-1 text-sm text-ink/70">
          دسته‌ی کلمه‌ها: {room.categories.find(isWorld) ?? (room.categories.length ? 'به انتخاب میزبان' : 'همه')}
        </p>
      )}
      <p className="mt-1 text-ink/70">
        «{room.name}» · {room.is_public ? 'اتاق عمومی' : 'اتاق خصوصی'} · تا {toFa(room.max_players)} نفر
      </p>

      {!over && (
        <>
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
        </>
      )}

      <h2 className="mb-2 mt-6 text-start text-lg font-black">
        {over ? 'جدول امتیازها' : `بازیکنان (${toFa(players.length)} از ${toFa(room.max_players)})`}
      </h2>
      <ul className="space-y-2 text-start">
        {(over ? ranked : players).map((p, i) => (
          <li
            key={p.id}
            className={`flex items-center gap-3 rounded-xl border-2 border-ink px-3 py-2 ${
              over && i === 0 && topScore > 0 ? 'bg-saffron-soft' : 'bg-white'
            } ${!p.is_active ? 'opacity-60' : ''}`}
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-lapis-soft text-sm font-black">
              {over && i < 3 && topScore > 0 ? MEDALS[i] : toFa(i + 1)}
            </span>
            <span className="min-w-0 flex-1 truncate font-black">{p.nickname}</span>
            {p.is_me && <span className="rounded-md bg-ink px-1.5 py-0.5 text-[11px] font-bold text-white">تو</span>}
            {p.is_host && <span className="rounded-md bg-saffron px-1.5 py-0.5 text-[11px] font-black">میزبان</span>}
            {!p.is_active && <span className="text-xs font-bold text-ink/60">قطع ارتباط</span>}
            {over && <span className="font-black">{toFa(p.score)} امتیاز</span>}
            {me.is_host && !p.is_me && <KickButton name={p.nickname} onKick={() => onKick(p.id)} />}
          </li>
        ))}
      </ul>

      <div className="mt-6">
        {me.is_host ? (
          <>
            <fieldset className="mb-4">
              <legend className="mb-1.5 w-full text-sm font-bold">هر نفر چند بار نقاش شود؟</legend>
              <div className="mx-auto flex max-w-xs justify-center gap-2">
                {[1, 2, 3].map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={cycles === n}
                    onClick={() => setCycles(n)}
                    className={`flex-1 rounded-xl border-2 border-ink py-2 text-lg font-black transition ${
                      cycles === n ? 'bg-lapis text-white shadow-chunk-sm' : 'bg-white hover:bg-lapis-soft'
                    }`}
                  >
                    {toFa(n)}
                  </button>
                ))}
              </div>
              {enough && (
                <p className="mt-1.5 text-xs text-ink/60">در کل {toFa(players.length * cycles)} دور بازی می‌شود.</p>
              )}
            </fieldset>

            {allCats.length > 0 && (
              <fieldset className="mb-4">
                <legend className="mb-1.5 flex w-full items-center justify-between text-sm font-bold">
                  <span>دسته‌ی کلمه‌ها</span>
                  <button
                    type="button"
                    className="text-xs font-bold text-lapis underline underline-offset-4"
                    disabled={!!world}
                    onClick={() => setPicked(null)}
                  >
                    انتخاب همه
                  </button>
                </legend>
                <div className="flex flex-wrap justify-center gap-2">
                  {normalCats.map((c) => {
                    const on = !world && selected.includes(c.name)
                    return (
                      <button
                        key={c.name}
                        type="button"
                        disabled={!!world}
                        aria-pressed={on}
                        onClick={() => toggleCat(c.name)}
                        className={`rounded-full border-2 border-ink px-3 py-1 text-sm font-black transition disabled:opacity-40 ${
                          on ? 'bg-firuze text-ink shadow-chunk-sm' : 'bg-white text-ink/60 hover:bg-firuze-soft'
                        }`}
                      >
                        {on ? '✓ ' : ''}
                        {c.name}
                      </button>
                    )
                  })}
                </div>
                <p className="mt-1.5 text-xs text-ink/60">{toFa(world ? (allCats.find((c) => c.name === world)?.count ?? 0) : chosenWords)} کلمه در دسته‌های انتخابی</p>
                <h3 className="mb-1.5 mt-4 text-sm font-black">دسته‌بندی‌های ویژه</h3>
                <div className="flex flex-wrap justify-center gap-2">
                  {WORLDS.map((name) => (
                    <button
                      key={name}
                      type="button"
                      aria-pressed={world === name}
                      onClick={() => world !== name && setAsking(name)}
                      className={`rounded-full border-2 border-ink px-3 py-1 text-sm font-black transition ${
                        world === name ? 'bg-firuze text-ink shadow-chunk-sm' : `bg-white text-ink/60 hover:bg-firuze-soft ${world ? 'opacity-40' : ''}`
                      }`}
                    >
                      {world === name ? '✓ ' : ''}
                      {name}
                    </button>
                  ))}
                </div>
                {world && (
                  <button type="button" className="mt-2 text-sm font-bold text-lapis underline" onClick={() => setWorld(null)}>
                    برگشت به دسته‌های معمولی
                  </button>
                )}
              </fieldset>
              <label className="mt-3 flex items-center justify-center gap-2 text-sm font-black">
                <input
                  type="checkbox"
                  className="h-5 w-5"
                  checked={custom}
                  onChange={(e) => {
                    setCustom(e.target.checked)
                    void supabase!.rpc('set_custom', { p_code: room.code, p_token: getToken(), p_on: e.target.checked }).then(({ error }) => {
                      if (error) setCustom(!e.target.checked)
                    })
                  }}
                />
                ✏️ نقاش بتواند کلمه‌ی خودش را بنویسد و بکشد
              </label>
            )}

            <button
              className="btn-primary w-full py-4 text-xl sm:w-auto sm:px-12"
              disabled={!enough || busy}
              onClick={() => onStart(cycles, world ? [world] : (picked ?? []))}
            >
              {busy ? 'در حال شروع…' : over ? 'شروع بازی تازه' : 'شروع بازی'}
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
      {asking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4" role="dialog" aria-modal="true">
          <div className="card max-w-sm p-5">
            <h3 className="text-lg font-black">{asking}</h3>
            <p className="my-3 text-sm">با انتخاب این دنیا، همه‌ی دسته‌بندی‌های معمولی و دو دنیای ویژه‌ی دیگر غیرفعال می‌شوند.</p>
            <div className="flex justify-center gap-2">
              <button type="button" className="btn-primary" onClick={() => { setWorld(asking); setAsking(null) }}>بله، قبول دارم</button>
              <button type="button" className="btn-plain" onClick={() => setAsking(null)}>نه، انصراف</button>
            </div>
          </div>
        </div>
      )}
      {over && (
        <div className="mt-6 text-start">
          <SupportLink />
        </div>
      )}
    </div>
  )
}
