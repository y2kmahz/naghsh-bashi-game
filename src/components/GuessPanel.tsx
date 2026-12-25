import { useEffect, useRef, useState } from 'react'
import type { GuessItem, LastResult } from '../lib/types'
import { toFa } from '../lib/persian'
import { describeSolvers } from './ResultBanner'

type Props = {
  guesses: GuessItem[]
  lastResult?: LastResult | null
  canGuess: boolean
  isPainter: boolean
  solved?: boolean
  onGuess: (text: string) => Promise<string | null>
}

export default function GuessPanel({ guesses, lastResult, canGuess, isPainter, solved, onGuess }: Props) {
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const listRef = useRef<HTMLUListElement>(null)

  useEffect(() => {
    const el = listRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [guesses.length])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const value = text.trim()
    if (!value || sending) return
    setSending(true)
    const err = await onGuess(value)
    setSending(false)
    setError(err)
    if (!err) setText('')
  }

  return (
    <section aria-label="حدس‌ها" className="card flex min-h-0 flex-col p-3 sm:p-4">
      <h2 className="mb-2 text-lg font-black">حدس‌ها</h2>

      {lastResult && (
        <p className="mb-2 rounded-lg border-2 border-ink bg-saffron-soft px-3 py-1.5 text-sm font-bold">
          دور قبل: کلمه «{lastResult.word}» بود؛ {describeSolvers(lastResult)}
        </p>
      )}

      <ul
        ref={listRef}
        className="mb-3 h-36 space-y-1.5 overflow-y-auto rounded-xl bg-tile p-2 lg:h-72"
        aria-live="polite"
      >
        {guesses.length === 0 && (
          <li className="py-6 text-center text-sm text-ink/60">
            {isPainter ? 'حدس‌های بازیکن‌ها اینجا نشان داده می‌شود.' : 'هر چه به ذهنت می‌رسد بنویس!'}
          </li>
        )}
        {guesses.map((g) => (
          <li
            key={g.id}
            className={`rounded-lg px-3 py-1.5 text-sm ${g.is_correct ? 'border-2 border-ink bg-firuze-soft font-black' : 'bg-white'}`}
          >
            {g.is_correct ? (
              <>🎉 {g.nickname} درست حدس زد! (+{toFa(g.points)})</>
            ) : (
              <>
                <span className="font-black">{g.nickname}:</span> {g.content}
                {g.is_close && <span className="ms-2 rounded-md bg-saffron px-1.5 py-0.5 text-xs font-black">🔥 نزدیک شدی!</span>}
              </>
            )}
          </li>
        ))}
      </ul>

      {canGuess ? (
        <form onSubmit={submit} className="flex gap-2">
          <input
            className="field min-w-0 flex-1"
            placeholder={isPainter ? 'برای بقیه پیام بنویس…' : 'حدست را بنویس…'}
            aria-label="حدس"
            maxLength={60}
            autoComplete="off"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <button type="submit" className="btn-primary" disabled={sending || !text.trim()}>
            ارسال
          </button>
        </form>
      ) : (
        <p className="rounded-xl bg-saffron-soft px-3 py-2 text-center text-sm font-bold">
          {isPainter
            ? 'تو نقاشی؛ فقط بکش و منتظر حدس بقیه باش.'
            : solved
              ? 'درست حدس زدی! منتظر بقیه باش و حدس‌هایشان را ببین.'
              : 'منتظر شروع نقاشی باش.'}
        </p>
      )}
      {error && <p role="alert" className="mt-2 text-sm font-bold text-anar">{error}</p>}
    </section>
  )
}
