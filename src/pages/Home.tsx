import { supabase } from '../lib/supabase'
import { useCallback, useEffect, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import Logo from '../components/Logo'
import FeedbackBox from '../components/FeedbackBox'
import NicknameField from '../components/NicknameField'
import CreateRoomDialog from '../components/CreateRoomDialog'
import RoomCodeForm from '../components/RoomCodeForm'
import SupportLink from '../components/SupportLink'
import { useToast } from '../components/Toast'
import { api, ApiError } from '../lib/api'
import { getNickname, setNickname, validNickname } from '../lib/identity'
import { copyText, extractRoomCode, formatCode, inviteLink, toFa } from '../lib/persian'
import { tryAdminLogin } from '../lib/worker'
import { addFakeRooms, openFakeRoom } from '../lib/fakeRooms'
import type { PublicRoom } from '../lib/types'

export default function Home() {
  const [esmOn, setEsmOn] = useState(false)
  useEffect(() => {
    void supabase?.rpc('ef', { p_action: 'on' }).then(({ data }) => setEsmOn(data === true))
  }, [])
  const navigate = useNavigate()
  const toast = useToast()
  const [nick, setNick] = useState(getNickname())
  const [nickInvalid, setNickInvalid] = useState(false)
  const [rooms, setRooms] = useState<PublicRoom[] | null>(null)
  const [roomsError, setRoomsError] = useState(false)
  const [showCreate, setShowCreate] = useState(false)
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const [privRoom, setPrivRoom] = useState<PublicRoom | null>(null)
  const [privBusy, setPrivBusy] = useState(false)
  const [privError, setPrivError] = useState<string | null>(null)
  const [codeBusy, setCodeBusy] = useState(false)
  const [codeInput, setCodeInput] = useState('')
  const [codeError, setCodeError] = useState<string | null>(null)

  const loadRooms = useCallback(async () => {
    try {
      setRooms(await addFakeRooms(await api.listRooms()))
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

  const enterPublic = async (room: PublicRoom) => {
    if (!requireNick()) return
    if (await openFakeRoom(room)) enter(room.code as string)
    else {
      toast.show('این اتاق دیگر در دسترس نیست')
      void loadRooms()
    }
  }

  const enterPrivate = (room: PublicRoom) => {
    if (!requireNick()) return
    setPrivError(null)
    setPrivRoom(room)
  }

  // ورود به اتاق خصوصی از فهرست: کد واردشده باید دقیقاً کدِ همین اتاق باشد
  const submitPrivateCode = async (input: string) => {
    if (!privRoom) return
    const code = extractRoomCode(input)
    if (!code) {
      setPrivError('کد اتاق ۶ رقمی است. دوباره بررسی کن.')
      return
    }
    setPrivBusy(true)
    setPrivError(null)
    try {
      // اتاق نمایشی: هیچ کدی واردش نمی‌کند؛ همان پیام کدِ اشتباه
      if (privRoom.id.startsWith('f-')) {
        await new Promise((done) => window.setTimeout(done, 500))
        throw new ApiError('wrong_code', 'کد اتاق اشتباه است. دوباره بررسی کن.')
      }
      const res = await api.joinRoom(code, nick.trim(), privRoom.id)
      navigate(`/room/${res.code}`)
    } catch (e) {
      setPrivError(e instanceof ApiError ? e.message : 'مشکلی پیش آمد.')
      if (e instanceof ApiError && e.code === 'room_not_found') void loadRooms()
    } finally {
      setPrivBusy(false)
    }
  }

  // ورود با کد (یا لینک دعوت): خطا همین‌جا و با پیام دقیق نشان داده می‌شود
  const enterByCode = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!requireNick()) return
    setCodeBusy(true)
    if (await tryAdminLogin(nick.trim(), codeInput)) {
      navigate('/admin')
      return
    }
    setCodeBusy(false)
    const code = extractRoomCode(codeInput)
    if (!code) {
      setCodeError('کد اتاق ۶ رقمی است. کد یا لینک دعوت را وارد کن.')
      return
    }
    setCodeBusy(true)
    setCodeError(null)
    try {
      const res = await api.joinRoom(code, nick.trim())
      navigate(`/room/${res.code}`)
    } catch (err) {
      setCodeError(err instanceof ApiError ? err.message : 'مشکلی پیش آمد.')
    } finally {
      setCodeBusy(false)
    }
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

      <section className="card my-4 space-y-3 p-4">
        <div id="nick-section">
          <NicknameField value={nick} onChange={updateNick} invalid={nickInvalid} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2 sm:items-start">
          <button onClick={openCreate} className="btn-primary py-3 text-xl">
            ساخت اتاق نقاشی
          </button>
            <form onSubmit={enterByCode} className="flex min-w-0 flex-col gap-1.5">
              <div className="flex gap-2">
                <input
                  className="field min-w-0 flex-1 text-center tracking-widest"
                  inputMode="numeric"
                  dir="ltr"
                  aria-label="کد اتاق"
                  placeholder="کد اتاق یا لینک"
                  value={codeInput}
                  onChange={(e) => {
                    setCodeInput(e.target.value)
                    setCodeError(null)
                  }}
                />
                <button type="submit" className="btn-lapis" disabled={codeBusy}>
                  {codeBusy ? 'در حال ورود…' : 'ورود با کد'}
                </button>
              </div>
              {codeError && <p className="text-sm font-bold text-anar">{codeError}</p>}
            </form>
        </div>
      </section>

      <section aria-labelledby="rooms-title">
        <div className="mb-4 flex items-end justify-between gap-3">
          <h2 id="rooms-title" className="text-2xl font-black">
            اتاق‌ها
          </h2>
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
            <p className="text-lg font-black">هنوز هیچ اتاقی نیست</p>
            <p className="mt-1 text-ink/70">اولین اتاق را تو بساز و دوستت را صدا بزن.</p>
          </div>
        )}

        {rooms !== null && rooms.length > 0 && (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {rooms.map((r) => {
              const full = r.player_count >= r.max_players
              return (
                <li key={r.id} className="card flex flex-col gap-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate text-lg font-black">{r.name}</h3>
                      <p className="mt-0.5 flex items-center gap-1.5 text-sm text-ink/60">
                        {!r.is_public && (
                          <span className="rounded-md border-2 border-ink bg-saffron-soft px-1.5 text-xs font-black text-ink">
                            🔒 خصوصی
                          </span>
                        )}
                        {r.code ? <>کد: <span dir="ltr">{formatCode(r.code)}</span></> : 'ورود فقط با کد اتاق'}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border-2 border-ink px-2.5 py-0.5 text-xs font-black ${
                        full ? 'bg-anar-soft' : 'bg-firuze-soft'
                      }`}
                    >
                      {full ? 'پر شده' : r.status === 'playing' ? 'در حال بازی' : 'منتظر شروع'}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5" aria-label={`${toFa(r.player_count)} از ${toFa(r.max_players)} بازیکن`}>
                    <span className="flex flex-wrap gap-1" aria-hidden="true">
                      {Array.from({ length: r.max_players }).map((_, i) => (
                        <span
                          key={i}
                          className={`h-3 w-3 rounded-full border-2 border-ink ${i < r.player_count ? 'bg-saffron' : 'bg-white'}`}
                        />
                      ))}
                    </span>
                    <span className="ms-1 shrink-0 text-sm font-bold">{toFa(r.player_count)} از {toFa(r.max_players)} نفر</span>
                  </div>

                  <div className="mt-auto flex gap-2">
                    <button
                      className="btn-lapis flex-1"
                      disabled={full}
                      onClick={() => (r.code ? void enterPublic(r) : enterPrivate(r))}
                    >
                      {full ? 'اتاق پر است' : r.code ? 'ورود به اتاق' : 'ورود با کد اتاق'}
                    </button>
                    {r.code && (
                      <button className="btn-plain px-3" onClick={() => void copyInvite(r.code as string)} title="کپی لینک دعوت" aria-label="کپی لینک دعوت">
                      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <rect x="9" y="9" width="12" height="12" rx="2.5" />
                        <path d="M5 15V6a2 2 0 0 1 2-2h9" />
                      </svg>
                    </button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <nav className="mt-8 grid gap-2 sm:grid-cols-2" aria-label="بازی‌های دیگر">
        {esmOn && <Link to="/esm" className="card p-3 text-center font-black">✍️ اسم‌فامیل</Link>}
        <Link to="/emoji" className="card p-3 text-center font-black">🧩 کسی آنلاین نیست؟ بیا اینجا :)</Link>
      </nav>

      <section className="mt-8" aria-label="حمایت از نقاش‌باشی">
        <SupportLink />
      </section>

      {privRoom && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-ink/60 p-4 sm:items-center"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setPrivRoom(null)
          }}
        >
          <div role="dialog" aria-modal="true" className="card pop-in w-full max-w-md p-5 sm:p-6">
            <RoomCodeForm
              title="ورود به اتاق خصوصی"
              description={`برای ورود به «${privRoom.name}» کد اتاق را وارد کن. سازنده‌ی اتاق کد را به دوستانش می‌دهد.`}
              error={privError}
              busy={privBusy}
              onSubmit={(v) => void submitPrivateCode(v)}
              onCancel={() => setPrivRoom(null)}
            />
          </div>
        </div>
      )}

      <FeedbackBox />

      {showCreate && (
        <CreateRoomDialog busy={creating} error={createError} onClose={() => setShowCreate(false)} onCreate={createRoom} />
      )}
    </div>
  )
}
