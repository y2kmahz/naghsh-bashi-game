import { getToken } from '../lib/identity'
import { supabase } from '../lib/supabase'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Logo from '../components/Logo'
import NicknameField from '../components/NicknameField'
import { reportInk, useBot } from '../hooks/useBot'
import { reportSight } from '../lib/botSight'
import DrawingBoard, { type BoardHandle, type Tool } from '../components/DrawingBoard'
import Toolbar, { PALETTE } from '../components/Toolbar'
import Scoreboard from '../components/Scoreboard'
import StatusBar from '../components/StatusBar'
import GuessPanel from '../components/GuessPanel'
import WordPicker from '../components/WordPicker'
import ResultBanner from '../components/ResultBanner'
import LobbyCard from '../components/LobbyCard'
import { useToast } from '../components/Toast'
import { useNow } from '../hooks/useNow'
import { useRoomChannel } from '../hooks/useRoomChannel'
import { api, ApiError, sendAway } from '../lib/api'
import { isSoundOn, play, setSoundOn } from '../lib/sound'
import { getNickname, setNickname, validNickname } from '../lib/identity'
import { copyText, formatCode, inviteLink, toFa } from '../lib/persian'
import type { RoomState } from '../lib/types'

const FATAL_CODES = ['room_not_found', 'room_full', 'nickname_taken', 'bad_nickname', 'wrong_code', 'too_many_attempts', 'kicked']

export default function Room() {
  const { code = '' } = useParams()
  const navigate = useNavigate()
  const toast = useToast()

  const [nick, setNick] = useState(getNickname())
  const [nickReady, setNickReady] = useState(validNickname(getNickname()))
  const [nickInvalid, setNickInvalid] = useState(false)
  const [state, setState] = useState<RoomState | null>(null)
  const [fatal, setFatal] = useState<{ code: string; message: string } | null>(null)
  const [connError, setConnError] = useState(false)
  const [picking, setPicking] = useState(false)
  const [starting, setStarting] = useState(false)
  const [confirmEnd, setConfirmEnd] = useState(false)
  const [soundOn, setSoundState] = useState(isSoundOn())

  const [tool, setTool] = useState<Tool>('pen')
  const [color, setColor] = useState(PALETTE[0])
  const [width, setWidth] = useState(8)

  const nickRef = useRef(nick)
  nickRef.current = nick
  const offsetRef = useRef(0)
  const inflight = useRef(false)
  const boardRef = useRef<BoardHandle>(null)
  const seenGuessId = useRef<number | null>(null)
  const prevRoundKey = useRef('')
  const prevGameOver = useRef<boolean | null>(null)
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
          await api.joinRoom(code, nickRef.current.trim())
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
      if (e instanceof ApiError && FATAL_CODES.includes(e.code)) {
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
    if (!nickReady || fatal) return
    void refresh()
    let tick = 0
    const id = window.setInterval(() => {
      tick += 1
      // تب پس‌زمینه کمتر پرس‌وجو می‌کند (هر ۶ ثانیه)
      if (document.hidden && tick % 3 !== 0) return
      void refresh()
    }, 2000)
    return () => window.clearInterval(id)
  }, [nickReady, fatal, refresh])

  // بستن تب: به سرور خبر می‌دهیم؛ برگشتن (رفرش یا برگشت از حافظه‌ی مرورگر) آن را لغو می‌کند
  useEffect(() => {
    if (!nickReady) return
    const onHide = () => sendAway(code)
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) void refresh()
    }
    window.addEventListener('pagehide', onHide)
    window.addEventListener('pageshow', onShow)
    return () => {
      onHide() // رفتن به صفحه‌ی دیگر سایت (مثلاً لوگو) هم مثل بستن تب است
      window.removeEventListener('pagehide', onHide)
      window.removeEventListener('pageshow', onShow)
    }
  }, [nickReady, code, refresh])

  const serverNow = now + offsetRef.current
  const round = state?.round ?? null
  const isPainter = Boolean(state && round && round.painter_id === state.me.id)
  const deadlineIso = round ? (round.status === 'choosing' ? round.choose_deadline : round.ends_at) : null
  const secondsLeft = deadlineIso ? Math.max(0, Math.ceil((Date.parse(deadlineIso) - serverNow) / 1000)) : 0
  const roundKey = state && round ? `${state.room.code}-${round.number}` : ''
  const botArt = useBot(state?.room.is_public ? state.room.code : '', `${roundKey}-${round?.painter_id}-${round?.status}`)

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

  // صدا: نوبت نقاشی تو، حدس درست دیگران، پایان بازی
  useEffect(() => {
    if (!state) return
    const ids = state.guesses.filter((g) => g.is_correct).map((g) => g.id)
    const maxId = ids.length ? Math.max(...ids) : 0
    if (seenGuessId.current !== null && maxId > seenGuessId.current) play('correct')
    seenGuessId.current = Math.max(maxId, seenGuessId.current ?? 0)
  }, [state])

  useEffect(() => {
    if (roundKey && roundKey !== prevRoundKey.current && isPainter && round?.status === 'choosing') play('turn')
    prevRoundKey.current = roundKey
  }, [roundKey, isPainter, round?.status])

  const gameOver = state?.room.game_over ?? null
  const [showLast, setShowLast] = useState(false)
  useEffect(() => {
    const justEnded = prevGameOver.current === false && gameOver === true
    prevGameOver.current = gameOver
    if (!justEnded) return setShowLast(false)
    play('end')
    // دست آخر: اول نتیجه‌ی همان دور، بعد امتیاز نهایی
    setShowLast(true)
    const id = window.setTimeout(() => setShowLast(false), 3500)
    return () => window.clearTimeout(id)
  }, [gameOver])

  const toggleSound = () => {
    const next = !soundOn
    setSoundOn(next)
    setSoundState(next)
    if (next) play('correct')
  }

  const kick = async (playerId: string) => {
    try {
      await api.kickPlayer(code, playerId)
      send('ping')
    } catch (e) {
      toast.show(e instanceof ApiError ? e.message : 'اخراج انجام نشد')
    }
    await refresh()
  }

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

  // کلمه‌ی دلخواه نقاش
  const pickCustom = async (word: string) => {
    const { data, error } = await supabase!.rpc('choose_custom', { p_code: code, p_token: getToken(), p_word: word })
    if (error || !data.ok) return window.alert('این کلمه قبول نشد. فقط حروف و عدد، بین ۲ تا ۳۰ کاراکتر.')
    send('ping')
    await refresh()
  }

  // پیام نقاش برای بقیه
  const chat = async (text: string): Promise<string | null> => {
    const { data, error } = await supabase!.rpc('painter_chat', { p_code: code, p_token: getToken(), p_text: text })
    if (error) return 'ارسال نشد'
    if (!data.ok) return 'کلمه را در پیام ننویس!'
    send('ping')
    await refresh()
    return null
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

  const startGame = async (cycles: number, categories: string[]) => {
    setStarting(true)
    try {
      await api.startGame(code, cycles, categories)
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
        <div className="flex items-center gap-1.5 whitespace-nowrap max-sm:[&_button]:px-2 max-sm:[&_button]:py-1.5 max-sm:[&_button]:text-xs sm:gap-2">
          <div className="hidden text-end sm:block">
            <div className="max-w-[10rem] truncate text-sm font-black">{room.name}</div>
            <div className="text-xs font-bold text-ink/60">کد: <span dir="ltr">{formatCode(room.code)}</span></div>
          </div>
          <button
            className="btn-plain px-3 py-2 text-sm"
            onClick={toggleSound}
            aria-pressed={soundOn}
            aria-label={soundOn ? 'خاموش کردن صدا' : 'روشن کردن صدا'}
            title={soundOn ? 'صدا روشن است' : 'صدا خاموش است'}
          >
            {soundOn ? '🔊' : '🔇'}
          </button>
          <button className="btn-plain px-3 py-2 text-sm" onClick={() => void copyInvite()}>
            <span className="sm:hidden">🔗 دعوت</span>
            <span className="max-sm:hidden">کپی لینک دعوت</span>
          </button>
          {inGame && me.is_host && (
            <button className={`${confirmEnd ? 'btn-danger' : 'btn-plain'} px-3 py-2 text-sm`} onClick={() => void endGame()}>
              {confirmEnd ? 'مطمئنی؟' : 'پایان'}<span className="max-sm:hidden">{confirmEnd ? ' دوباره بزن' : ' بازی'}</span>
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

      {showLast && state.last_result && (
        <div className="fixed inset-0 z-50">
          <ResultBanner result={state.last_result} myName={state.me.nickname} />
        </div>
      )}

      {!inGame ? (
        <LobbyCard state={state} busy={starting} onStart={(c, cats) => void startGame(c, cats)} onKick={(id) => void kick(id)} />
      ) : (
        <div className="grid gap-3 lg:grid-cols-[16rem_minmax(0,1fr)_20rem] lg:items-start">
          {/* روی گوشی امتیازها پایین می‌روند تا تخته و حدس‌ها بالا بمانند */}
          <div className="order-last min-w-0 lg:order-none">
            <Scoreboard
              players={state.players}
              nextPainterId={round.next_painter_id}
              onKick={me.is_host ? (id) => void kick(id) : undefined}
            />
          </div>

          <div className="flex min-w-0 flex-col gap-2 lg:gap-3">
            <StatusBar
              roundNumber={round.number}
              totalRounds={round.total_rounds}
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
              hint={!round.word && round.status === 'drawing' ? round.hint : null}
            />

            <DrawingBoard
              key={roundKey}
              ref={boardRef}
              roundKey={roundKey}
              art={!isPainter && round.status === 'drawing' ? botArt : null}
              artSkip={state.guesses.filter((g) => /[?؟]/.test(g.content ?? '') && !/ربات|bot/.test(g.content ?? '')).length}
              artPaused={(() => {
                const list = state.guesses
                let last = -1
                list.forEach((g, i) => { if (/ربات ?(ی|ای|ه|هستی|هست)( |؟|\?|$)|تو ربات|یا ربات|^ *ربات *[؟?]/.test(g.content ?? '')) last = i })
                return last >= 0 && !list.slice(last + 1).some((g) => g.content?.startsWith('آره'))
              })()}
              onInk={(ink, strokes) => {
                if (state.room.is_public) reportInk(state.room.code, ink)
                void reportSight(state.room.code, strokes, '#fffdf8')
              }}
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
                <WordPicker words={round.candidates} secondsLeft={secondsLeft} busy={picking} onPick={(w) => void pickWord(w)}
                  onCustom={state.room.allow_custom ? (w) => void pickCustom(w) : undefined} />
              )}
              {round.status === 'choosing' && !isPainter && (
                <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/85 p-4 text-center">
                  <p className="text-xl font-black">{painterNick} دارد کلمه‌ی نقاشی را انتخاب می‌کند…</p>
                </div>
              )}
              {state.last_result && serverNow - Date.parse(state.last_result.at) < 8000 && (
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
            canGuess={round.status === 'drawing' && (isPainter || !round.me_guessed)}
            solved={round.me_guessed}
            isPainter={isPainter}
            onGuess={isPainter ? chat : guess}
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
        <div className={right ? 'max-sm:[&_span:last-child]:hidden' : ''}><Logo /></div>
        {right}
      </header>
      {children}
    </div>
  )
}
