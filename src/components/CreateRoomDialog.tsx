import { useEffect, useRef, useState } from 'react'
import { toFa } from '../lib/persian'

type Props = {
  busy: boolean
  error: string | null
  onClose: () => void
  onCreate: (name: string, isPublic: boolean, password: string, maxPlayers: number) => void
}

export default function CreateRoomDialog({ busy, error, onClose, onCreate }: Props) {
  const [name, setName] = useState('')
  const [isPublic, setIsPublic] = useState(true)
  const [maxPlayers, setMaxPlayers] = useState(8)
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)
  const nameRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    nameRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-ink/60 p-4 sm:items-center"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div role="dialog" aria-modal="true" aria-labelledby="create-title" className="card pop-in w-full max-w-md p-5 sm:p-6">
        <h2 id="create-title" className="mb-4 text-2xl font-black">
          ساخت اتاق تازه
        </h2>

        <label htmlFor="room-name" className="mb-1.5 block text-sm font-bold">
          نام اتاق <span className="font-normal text-ink/60">(اختیاری)</span>
        </label>
        <input
          id="room-name"
          ref={nameRef}
          className="field mb-4"
          maxLength={30}
          placeholder="مثلاً: دورهمی جمعه‌شب"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />

        <div className="mb-4">
          <div className="mb-1.5 text-sm font-bold">حداکثر تعداد بازیکن</div>
          <div className="flex items-center gap-3">
            <button type="button" className="btn-plain h-10 w-10 !p-0 text-xl" aria-label="کمتر" disabled={maxPlayers <= 2} onClick={() => setMaxPlayers((n) => Math.max(2, n - 1))}>
              −
            </button>
            <span className="w-10 text-center text-2xl font-black" aria-live="polite">{toFa(maxPlayers)}</span>
            <button type="button" className="btn-plain h-10 w-10 !p-0 text-xl" aria-label="بیشتر" disabled={maxPlayers >= 12} onClick={() => setMaxPlayers((n) => Math.min(12, n + 1))}>
              +
            </button>
            <span className="text-xs leading-5 text-ink/60">بین ۲ تا ۱۲ نفر؛ بازی را میزبان شروع می‌کند</span>
          </div>
        </div>

        <fieldset className="mb-4">
          <legend className="mb-1.5 text-sm font-bold">نوع اتاق</legend>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              aria-pressed={isPublic}
              onClick={() => setIsPublic(true)}
              className={`rounded-xl border-2 border-ink p-3 text-start transition ${isPublic ? 'bg-firuze-soft shadow-chunk-sm' : 'bg-white'}`}
            >
              <span className="block font-black">عمومی</span>
              <span className="text-xs leading-5 text-ink/70">در فهرست صفحه‌ی اصلی دیده می‌شود</span>
            </button>
            <button
              type="button"
              aria-pressed={!isPublic}
              onClick={() => setIsPublic(false)}
              className={`rounded-xl border-2 border-ink p-3 text-start transition ${!isPublic ? 'bg-saffron-soft shadow-chunk-sm' : 'bg-white'}`}
            >
              <span className="block font-black">خصوصی</span>
              <span className="text-xs leading-5 text-ink/70">در فهرست هست، ولی ورود فقط با رمز</span>
            </button>
          </div>
        </fieldset>

        {!isPublic && (
          <div className="mb-4">
            <label htmlFor="room-password" className="mb-1.5 block text-sm font-bold">
              رمز اتاق <span className="font-normal text-ink/60">(۴ تا ۲۰ نویسه؛ به دوستت بگو)</span>
            </label>
            <div className="flex gap-2">
              <input
                id="room-password"
                type={showPw ? 'text' : 'password'}
                autoComplete="new-password"
                maxLength={20}
                className="field min-w-0 flex-1"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value)
                  setLocalError(null)
                }}
              />
              <button type="button" className="btn-plain px-3 text-sm" onClick={() => setShowPw((v) => !v)}>
                {showPw ? 'پنهان' : 'نمایش'}
              </button>
            </div>
          </div>
        )}

        {(localError || error) && (
          <p role="alert" className="mb-3 rounded-lg bg-anar-soft px-3 py-2 text-sm font-bold text-anar">
            {localError ?? error}
          </p>
        )}

        <div className="flex gap-2">
          <button className="btn-primary flex-1" disabled={busy} onClick={() => {
              if (!isPublic && (password.length < 4 || password.length > 20)) {
                setLocalError('رمز اتاق خصوصی باید بین ۴ تا ۲۰ نویسه باشد.')
                return
              }
              onCreate(name, isPublic, password, maxPlayers)
            }}
          >
            {busy ? 'در حال ساخت…' : 'بساز و برو تو'}
          </button>
          <button className="btn-plain" onClick={onClose}>
            بی‌خیال
          </button>
        </div>
      </div>
    </div>
  )
}
