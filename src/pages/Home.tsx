import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Logo from '../components/Logo'
import HeroCanvas from '../components/HeroCanvas'
import NicknameField from '../components/NicknameField'
import CreateRoomDialog from '../components/CreateRoomDialog'
import { useToast } from '../components/Toast'
import { api, ApiError } from '../lib/api'
import { getNickname, setNickname, validNickname } from '../lib/identity'
import { copyText, formatCode, fromFaDigits, inviteLink, toFa } from '../lib/persian'
import type { PublicRoom } from '../lib/types'

export default function Home() {
  const navigate = useNavigate()
  const toast = useToast()
  const [nick, setNick] = useState(getNickname())
  const [nickInvalid, setNickInvalid] = useState(false)
  const [rooms, setRooms] = useState<PublicRoom[] | null>(null)
  const [roomsError, setRoomsError] = useState(false)
  const [showCreate, setShowCreate] = useState(false)
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const [codeInput, setCodeInput] = useState('')
  const [codeError, setCodeError] = useState<string | null>(null)

  const loadRooms = useCallback(async () => {
    try {
      setRooms(await api.listPublicRooms())
      setRoomsError(false)
    } catch {
      setRoomsError(true)
    }
  }, [])

  useEffect(() => {
    void loadRooms()
    const id = window.setInterval(loadRooms, 5000)
    return () => window.clearInterval(id)
  }, [loadRooms])

  const updateNick = (v: string) => {
    setNick(v)
    setNickname(v)
    if (nickInvalid && validNickname(v)) setNickInvalid(false)
  }

  const requireNick = (): boolean => {
    if (validNickname(nick)) return true
    setNickInvalid(true)
    document.getElementById('nick-section')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    return false
  }

  const openCreate = () => {
    if (!requireNick()) return
    setCreateError(null)
    setShowCreate(true)
  }

  const createRoom = async (name: string, isPublic: boolean) => {
    setCreating(true)
    setCreateError(null)
    try {
      const { code } = await api.createRoom(nick.trim(), name, isPublic)
      navigate(`/room/${code}`)
    } catch (e) {
      setCreateError(e instanceof ApiError ? e.message : 'مشکلی پیش آمد.')
    } finally {
      setCreating(false)
    }
  }

  const enter = (code: string) => {
    if (!requireNick()) return
    navigate(`/room/${code}`)
  }

  const enterByCode = (e: React.FormEvent) => {
    e.preventDefault()
    const code = fromFaDigits(codeInput).replace(/\D/g, '')
    if (code.length !== 6) {
      setCodeError('کد اتاق ۶ رقمی است.')
      return
    }
    setCodeError(null)
    enter(code)
  }

  const copyInvite = async (code: string) => {
    const ok = await copyText(inviteLink(code))
    toast.show(ok ? 'لینک دعوت کپی شد' : 'کپی انجام نشد؛ لینک را دستی بردار')
  }

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 pt-5 sm:px-6">
      <header className="flex items-center justify-between">
        <Logo />
      </header>

      <section className="grid items-center gap-10 py-10 lg:grid-cols-[1.1fr_0.9fr] lg:py-16">
        <div>
          <h1 className="text-4xl font-black leading-[1.35] sm:text-5xl">
            یکی نقاشی می‌کشد،
            <br />
            آن یکی حدس می‌زند.
          </h1>
          <p className="mt-4 max-w-md text-lg leading-8 text-ink/75">
            یک اتاق بساز، لینکش را برای دوستت بفرست و همین الان بازی را شروع کنید. ثبت‌نام
            لازم نیست.
          </p>

          <div id="nick-section" className="mt-7 max-w-sm">
            <NicknameField value={nick} onChange={updateNick} invalid={nickInvalid} />
          </div>

          <div className="mt-5 flex flex-wrap items-start gap-3">
            <button onClick={openCreate} className="btn-primary px-8 py-4 text-xl">
              ساخت اتاق
            </button>

            <form onSubmit={enterByCode} className="flex flex-col gap-1.5">
              <div className="flex gap-2">
                <input
                  className="field w-40 text-center tracking-widest"
                  inputMode="numeric"
                  aria-label="کد اتاق"
                  placeholder="کد اتاق"
                  maxLength={9}
                  value={codeInput}
                  onChange={(e) => {
                    setCodeInput(e.target.value)
                    setCodeError(null)
                  }}
                />
                <button type="submit" className="btn-lapis">
                  ورود با کد
                </button>
              </div>
              {codeError && <p className="text-sm font-bold text-anar">{codeError}</p>}
            </form>
          </div>
        </div>

        <HeroCanvas />
      </section>

      <section aria-labelledby="rooms-title">
        <div className="mb-4 flex items-end justify-between gap-3">
          <h2 id="rooms-title" className="text-2xl font-black">
            اتاق‌های عمومی
          </h2>
          <span className="text-sm text-ink/60">فهرست هر چند ثانیه تازه می‌شود</span>
        </div>

        {rooms === null && !roomsError && (
          <div className="card p-6 text-center text-ink/70">در حال بارگذاری اتاق‌ها…</div>
        )}

        {roomsError && (
          <div className="card flex flex-wrap items-center justify-between gap-3 p-5">
            <span className="font-bold text-anar">دریافت فهرست اتاق‌ها ممکن نشد.</span>
            <button className="btn-plain" onClick={() => void loadRooms()}>
              تلاش دوباره
            </button>
          </div>
        )}

        {rooms !== null && rooms.length === 0 && (
          <div className="card border-dashed p-8 text-center shadow-none">
            <p className="text-lg font-black">هنوز هیچ اتاق عمومی‌ای نیست</p>
            <p className="mt-1 text-ink/70">اولین اتاق را تو بساز و دوستت را صدا بزن.</p>
          </div>
        )}

        {rooms !== null && rooms.length > 0 && (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {rooms.map((r) => {
              const full = r.player_count >= 2
              return (
                <li key={r.code} className="card flex flex-col gap-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate text-lg font-black">{r.name}</h3>
                      <p className="mt-0.5 text-sm text-ink/60">کد: {formatCode(r.code)}</p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border-2 border-ink px-2.5 py-0.5 text-xs font-black ${
                        full ? 'bg-anar-soft' : 'bg-firuze-soft'
                      }`}
                    >
                      {full ? (r.status === 'playing' ? 'در حال بازی' : 'پر شده') : 'منتظر بازیکن'}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5" aria-label={`${toFa(r.player_count)} از ${toFa(2)} بازیکن`}>
                    {[0, 1].map((i) => (
                      <span
                        key={i}
                        className={`h-3.5 w-3.5 rounded-full border-2 border-ink ${i < r.player_count ? 'bg-saffron' : 'bg-white'}`}
                      />
                    ))}
                    <span className="ms-1 text-sm font-bold">{toFa(r.player_count)} از {toFa(2)} نفر</span>
                  </div>

                  <div className="mt-auto flex gap-2">
                    <button className="btn-lapis flex-1" disabled={full} onClick={() => enter(r.code)}>
                      {full ? 'اتاق پر است' : 'ورود به اتاق'}
                    </button>
                    <button className="btn-plain px-3" onClick={() => void copyInvite(r.code)} title="کپی لینک دعوت" aria-label="کپی لینک دعوت">
                      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <rect x="9" y="9" width="12" height="12" rx="2.5" />
                        <path d="M5 15V6a2 2 0 0 1 2-2h9" />
                      </svg>
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {showCreate && (
        <CreateRoomDialog busy={creating} error={createError} onClose={() => setShowCreate(false)} onCreate={createRoom} />
      )}
    </div>
  )
}
