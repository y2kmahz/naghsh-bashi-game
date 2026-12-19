import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Logo from '../components/Logo'
import NicknameField from '../components/NicknameField'
import DrawingBoard, { type BoardHandle, type Tool } from '../components/DrawingBoard'
import Toolbar, { PALETTE } from '../components/Toolbar'
import Scoreboard from '../components/Scoreboard'
import StatusBar from '../components/StatusBar'
import GuessPanel from '../components/GuessPanel'
import WordPicker from '../components/WordPicker'
import ResultBanner from '../components/ResultBanner'
import PasswordForm from '../components/PasswordForm'
import LobbyCard from '../components/LobbyCard'
import { useToast } from '../components/Toast'
import { useNow } from '../hooks/useNow'
import { useRoomChannel } from '../hooks/useRoomChannel'
import { api, ApiError } from '../lib/api'
import { getNickname, setNickname, validNickname } from '../lib/identity'
import { copyText, formatCode, inviteLink, toFa } from '../lib/persian'
import type { RoomState } from '../lib/types'

const FATAL_CODES = ['room_not_found', 'room_full', 'nickname_taken', 'bad_nickname']
const GATE_CODES = ['password_required', 'wrong_password', 'too_many_attempts']

export default function Room() {
  const { code = '' } = useParams()
  const navigate = useNavigate()
  const toast = useToast()

  const [nick, setNick] = useState(getNickname())
  const [nickReady, setNickReady] = useState(validNickname(getNickname()))
  const [nickInvalid, setNickInvalid] = useState(false)
  const [state, setState] = useState<RoomState | null>(null)
  const [fatal, setFatal] = useState<{ code: string; message: string } | null>(null)
  const [gate, setGate] = useState<{ code: string; message: string } | null>(null)
  const [connError, setConnError] = useState(false)
  const [picking, setPicking] = useState(false)
  const [starting, setStarting] = useState(false)
  const [confirmEnd, setConfirmEnd] = useState(false)

  const [tool, setTool] = useState<Tool>('pen')
  const [color, setColor] = useState(PALETTE[0])
  const [width, setWidth] = useState(8)

  const pwRef = useRef<string | undefined>(undefined)
  const nickRef = useRef(nick)
  nickRef.current = nick
  const offsetRef = useRef(0)
  const inflight = useRef(false)
  const boardRef = useRef<BoardHandle>(null)
  const now = useNow(250)

  const refresh = useCallback(async () => {
    if (inflight.current) return
    inflight.current = true
    try {
      let s: RoomState
      try {
        s = await api.getRoomState(code)
      } catch (e) {
        if (e instanceof ApiError && e.code === 'not_member') {
          await api.joinRoom(code, nickRef.current.trim(), pwRef.current)
          s = await api.getRoomState(code)
        } else {
          throw e
        }
      }
      offsetRef.current = Date.parse(s.server_now) - Date.now()
      setState(s)
      setFatal(null)
      setConnError(false)
    } catch (e) {
      if (e instanceof ApiError && GATE_CODES.includes(e.code)) {
        pwRef.current = undefined
        setGate({ code: e.code, message: e.message })
        setConnError(false)
      } else if (e instanceof ApiError && FATAL_CODES.includes(e.code)) {
        setFatal({ code: e.code, message: e.message })
      } else {
        setConnError(true)
      }
    } finally {
      inflight.current = false
    }
  }, [code])

  const { send, subscribed } = useRoomChannel(state?.room.channel_key ?? null, {
    onDraw: (p) => boardRef.current?.handleDraw(p),
    onSyncRequest: (p) => boardRef.current?.handleSyncRequest(p),
    onPing: () => void refresh(),
  })

  useEffect(() => {
    if (!nickReady || fatal || gate) return
    void refresh()
    const id = window.setInterval(refresh, 2000)
    return () => window.clearInterval(id)
  }, [nickReady, fatal, gate, refresh])

  const serverNow = now + offsetRef.current
  const round = state?.round ?? null
  const isPainter = Boolean(state && round && round.painter_id === state.me.id)
  const deadlineIso = round ? (round.status === 'choosing' ? round.choose_deadline : round.ends_at) : null
  const secondsLeft = deadlineIso ? Math.max(0, Math.ceil((Date.parse(deadlineIso) - serverNow) / 1000)) : 0
  const roundKey = state && round ? `${state.room.code}-${round.number}` : ''

  // وقتی زمان تمام شد، سریع وضعیت را از سرور می‌گیریم
  const expired = Boolean(round) && secondsLeft === 0
  useEffect(() => {
    if (!expired) return
    const id = window.setTimeout(() => void refresh(), 400)
    return () => window.clearTimeout(id)
  }, [expired, roundKey, refresh])

  const painterNick = useMemo(
    () => state?.players.find((p) => p.id === round?.painter_id)?.nickname ?? '',
    [state, round],
  )

  const leave = async () => {
    try {
      await api.leaveRoom(code)
    } catch {
      /* ignore */
    }
    navigate('/')
  }

  const pickWord = async (w: string) => {
    setPicking(true)
    try {
      await api.chooseWord(code, w)
      send('ping')
      await refresh()
    } catch (e) {
      toast.show(e instanceof ApiError ? e.message : 'انتخاب انجام نشد')
      await refresh()
    } finally {
      setPicking(false)
    }
  }

  const guess = async (text: string): Promise<string | null> => {
    try {
      await api.submitGuess(code, text)
      send('ping')
      await refresh()
      return null
    } catch (e) {
      void refresh()
      return e instanceof ApiError ? e.message : 'ارسال نشد'
    }
  }

  const startGame = async () => {
    setStarting(true)
    try {
      await api.startGame(code)
      send('ping')
    } catch (e) {
      toast.show(e instanceof ApiError ? e.message : 'شروع بازی انجام نشد')
    } finally {
      await refresh()
      setStarting(false)
    }
  }

  const endGame = async () => {
    if (!confirmEnd) {
      setConfirmEnd(true)
      window.setTimeout(() => setConfirmEnd(false), 3000)
      return
    }
    setConfirmEnd(false)
    try {
      await api.endGame(code)
      send('ping')
    } catch (e) {
      toast.show(e instanceof ApiError ? e.message : 'پایان بازی انجام نشد')
    }
    await refresh()
  }

  const copyInvite = async () => {
    const ok = await copyText(inviteLink(code))
    toast.show(ok ? 'لینک دعوت کپی شد' : 'کپی انجام نشد؛ لینک را دستی بردار')
  }

  /* ---------- حالت‌های خاص ---------- */

  if (!nickReady) {
    return (
      <Shell>
        <div className="card mx-auto mt-10 max-w-md p-6">
          <h1 className="mb-1 text-2xl font-black">قبل از ورود، یک نام مستعار انتخاب کن</h1>
          <p className="mb-4 text-ink/70">دوستت با همین نام تو را در بازی می‌بیند.</p>
          <NicknameField value={nick} onChange={(v) => { setNick(v); setNickInvalid(false) }} invalid={nickInvalid} />
          <button
            className="btn-primary mt-4 w-full"
            onClick={() => {
              if (!validNickname(nick)) return setNickInvalid(true)
              setNickname(nick)
              setNickReady(true)
            }}
          >
            ورود به اتاق
          </button>
        </div>
      </Shell>
    )
  }

  if (fatal) {
    return (
      <Shell>
        <div className="card mx-auto mt-10 max-w-md p-6 text-center">
          <div className="mb-3 text-5xl" aria-hidden="true">😕</div>
          <h1 className="mb-2 text-2xl font-black">نشد وارد اتاق شویم</h1>
          <p className="leading-8 text-ink/80">{fatal.message}</p>
          {fatal.code === 'nickname_taken' && (
            <div className="mt-4 text-start">
              <NicknameField value={nick} onChange={(v) => { setNick(v); setNickname(v) }} />
              <button className="btn-lapis mt-3 w-full" onClick={() => { setFatal(null); void refresh() }}>
                تلاش دوباره
              </button>
            </div>
          )}
          <Link to="/" className="btn-primary mt-5">
            بازگشت به صفحه‌ی اصلی
          </Link>
        </div>
      </Shell>
    )
  }

  if (gate) {
    return (
      <Shell>
        <div className="card mx-auto mt-10 max-w-md p-6">
          <PasswordForm
            title="این اتاق خصوصی است"
            description="برای ورود، رمزی را که سازنده‌ی اتاق به تو داده وارد کن."
            error={gate.code === 'password_required' ? null : gate.message}
            onSubmit={(pw) => {
              pwRef.current = pw
              setGate(null)
            }}
            onCancel={() => navigate('/')}
          />
        </div>
      </Shell>
    )
  }

  if (!state) {
    return (
      <Shell>
        <div className="card mx-auto mt-10 max-w-sm p-6 text-center font-bold">
          {connError ? 'ارتباط با سرور برقرار نشد. دوباره تلاش می‌کنیم…' : 'در حال ورود به اتاق…'}
        </div>
      </Shell>
    )
  }

  const { room, me } = state
  const inGame = room.status === 'playing' && round

  return (
    <Shell
      right={
        <div className="flex items-center gap-2">
          <div className="hidden text-end sm:block">
            <div className="max-w-[10rem] truncate text-sm font-black">{room.name}</div>
            <div className="text-xs font-bold text-ink/60">کد: {formatCode(room.code)}</div>
          </div>
          <button className="btn-plain px-3 py-2 text-sm" onClick={() => void copyInvite()}>
            کپی لینک دعوت
          </button>
          {inGame && me.is_host && (
            <button className={`${confirmEnd ? 'btn-danger' : 'btn-plain'} px-3 py-2 text-sm`} onClick={() => void endGame()}>
              {confirmEnd ? 'مطمئنی؟ دوباره بزن' : 'پایان بازی'}
            </button>
          )}
          <button className="btn-danger px-3 py-2 text-sm" onClick={() => void leave()}>
            خروج
          </button>
        </div>
      }
    >
      {connError && (
        <div role="alert" className="mb-3 rounded-xl border-2 border-ink bg-anar-soft px-4 py-2 text-center text-sm font-bold">
          ارتباط با سرور قطع شده؛ در حال تلاش دوباره…
        </div>
      )}

      {!inGame ? (
        <LobbyCard state={state} busy={starting} onStart={() => void startGame()} />
      ) : (
        <div className="grid gap-3 lg:grid-cols-[16rem_minmax(0,1fr)_20rem] lg:items-start">
          <Scoreboard players={state.players} nextPainterId={round.next_painter_id} />

          <div className="flex min-w-0 flex-col gap-3">
            <StatusBar
              roundNumber={round.number}
              secondsLeft={secondsLeft}
              totalSeconds={round.total_seconds}
              headline={
                round.status === 'choosing'
                  ? isPainter
                    ? 'کلمه‌ات را انتخاب کن'
                    : `${painterNick} دارد کلمه انتخاب می‌کند`
                  : isPainter
                    ? 'تو نقاشی! این را بکش:'
                    : round.me_guessed
                      ? `درست حدس زدی! (+${toFa(round.my_points)})`
                      : `${painterNick} نقاشی می‌کشد`
              }
              detail={
                round.status !== 'drawing'
                  ? undefined
                  : isPainter || round.me_guessed
                    ? `${toFa(round.solved_count)} از ${toFa(round.needed)} نفر درست حدس زده‌اند`
                    : `حدس بزن چه می‌کشد · ${toFa(round.solved_count)} از ${toFa(round.needed)} نفر حدس زده‌اند`
              }
              word={round.status === 'drawing' ? round.word : undefined}
              hintLength={!round.word && round.status === 'drawing' ? round.word_length : null}
            />

            <DrawingBoard
              key={roundKey}
              ref={boardRef}
              roundKey={roundKey}
              painterId={round.painter_id}
              myId={me.id}
              canDraw={isPainter && round.status === 'drawing' && secondsLeft > 0}
              tool={tool}
              color={color}
              width={width}
              subscribed={subscribed}
              send={send}
            >
              {round.status === 'choosing' && isPainter && round.candidates && (
                <WordPicker words={round.candidates} secondsLeft={secondsLeft} busy={picking} onPick={(w) => void pickWord(w)} />
              )}
              {round.status === 'choosing' && !isPainter && (
                <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/85 p-4 text-center">
                  <p className="text-xl font-black">{painterNick} دارد کلمه‌ی نقاشی را انتخاب می‌کند…</p>
                </div>
              )}
              {state.last_result && serverNow - Date.parse(state.last_result.at) < 6000 && (
                <ResultBanner result={state.last_result} myName={me.nickname} />
              )}
            </DrawingBoard>

            {isPainter && round.status === 'drawing' && (
              <Toolbar
                tool={tool}
                onTool={setTool}
                color={color}
                onColor={setColor}
                width={width}
                onWidth={setWidth}
                onClear={() => boardRef.current?.clear()}
                onUndo={() => boardRef.current?.undo()}
              />
            )}
          </div>

          <GuessPanel
            guesses={state.guesses}
            canGuess={!isPainter && round.status === 'drawing' && !round.me_guessed}
            solved={round.me_guessed}
            isPainter={isPainter}
            onGuess={guess}
          />
        </div>
      )}
    </Shell>
  )
}

function Shell({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-7xl px-3 pb-10 pt-3 sm:px-4 lg:px-6">
      <header className="mb-3 flex items-center justify-between gap-3">
        <Logo />
        {right}
      </header>
      {children}
    </div>
  )
}
