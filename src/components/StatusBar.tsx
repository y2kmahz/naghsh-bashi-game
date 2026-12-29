import { toFa } from '../lib/persian'

type Props = {
  roundNumber: number
  totalRounds: number
  secondsLeft: number
  totalSeconds: number
  headline: string
  detail?: string
  word?: string
  hint?: string[] | null
  category?: string | null
}

// راهنما: «_» حرف پنهان، فاصله = جداکننده‌ی کلمه‌ها، و حرف‌های آشکارشده
function Hint({ hint }: { hint: string[] }) {
  const letters = hint.filter((c) => c !== ' ').length
  return (
    <div className="mt-1.5 flex flex-wrap items-end gap-1" dir="rtl" aria-label={`کلمه ${toFa(letters)} حرف دارد`}>
      {hint.map((c, i) =>
        c === ' ' ? (
          <span key={i} className="w-3" aria-hidden="true" />
        ) : (
          <span
            key={i}
            aria-hidden="true"
            className={`flex h-9 w-7 items-center justify-center rounded-lg border-2 border-ink text-xl font-black ${
              c === '_' ? 'bg-white' : 'bg-saffron pop-in'
            }`}
          >
            {c === '_' ? '' : c}
          </span>
        ),
      )}
      <span className="ms-1 text-sm font-bold text-ink/70">{toFa(letters)} حرف</span>
    </div>
  )
}

export default function StatusBar({
  roundNumber,
  totalRounds,
  secondsLeft,
  totalSeconds,
  headline,
  detail,
  word,
  hint,
  category,
}: Props) {
  const ratio = totalSeconds > 0 ? Math.max(0, Math.min(1, secondsLeft / totalSeconds)) : 0
  const low = secondsLeft <= 10
  return (
    <div className="card overflow-hidden">
      <div className="flex items-center gap-3 p-2 sm:p-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-ink/60">
            <span>
              دور {toFa(roundNumber)}
              {totalRounds > 0 ? ` از ${toFa(totalRounds)}` : ''}
            </span>
            {category && (
              <span className="rounded-md border-2 border-ink bg-lapis-soft px-1.5 py-0.5 text-[11px] font-black text-ink">
                دسته: {category}
              </span>
            )}
          </div>
          <div className={`truncate text-base font-black sm:text-xl ${word ? 'max-sm:inline-block max-sm:align-middle' : ''}`}>{headline}</div>
          {detail && <div className={`text-xs text-ink/70 sm:text-sm ${word ? 'max-sm:hidden' : ''}`}>{detail}</div>}
          {word && (
            <div className="inline-block rounded-lg border-2 border-ink bg-saffron px-3 text-lg font-black max-sm:ms-2 max-sm:align-middle sm:mt-1 sm:py-1 sm:text-xl">
              {word}
            </div>
          )}
          {!word && hint && hint.length > 0 && <Hint hint={hint} />}
        </div>
        <div
          className={`flex h-12 w-12 shrink-0 sm:h-16 sm:w-16 flex-col items-center justify-center rounded-2xl border-2 border-ink ${low ? 'bg-anar text-white' : 'bg-firuze-soft'}`}
          role="timer"
          aria-label={`${toFa(secondsLeft)} ثانیه باقی‌مانده`}
        >
          <span className="text-2xl font-black leading-none">{toFa(secondsLeft)}</span>
          <span className="text-[11px] font-bold">ثانیه</span>
        </div>
      </div>
      <div className="h-2 border-t-2 border-ink bg-white">
        <div
          className={`h-full origin-right transition-[width] duration-300 ease-linear ${low ? 'bg-anar' : 'bg-firuze'}`}
          style={{ width: `${ratio * 100}%` }}
        />
      </div>
    </div>
  )
}
