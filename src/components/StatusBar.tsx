import { toFa } from '../lib/persian'

type Props = {
  roundNumber: number
  secondsLeft: number
  totalSeconds: number
  headline: string
  detail?: string
  word?: string
  hintLength?: number | null
}

export default function StatusBar({ roundNumber, secondsLeft, totalSeconds, headline, detail, word, hintLength }: Props) {
  const ratio = totalSeconds > 0 ? Math.max(0, Math.min(1, secondsLeft / totalSeconds)) : 0
  const low = secondsLeft <= 10
  return (
    <div className="card overflow-hidden">
      <div className="flex items-center gap-3 p-3 sm:p-4">
        <div className="min-w-0 flex-1">
          <div className="text-xs font-bold text-ink/60">دور {toFa(roundNumber)}</div>
          <div className="truncate text-lg font-black sm:text-xl">{headline}</div>
          {detail && <div className="text-sm text-ink/70">{detail}</div>}
          {word && (
            <div className="mt-1 inline-block rounded-lg border-2 border-ink bg-saffron px-3 py-1 text-xl font-black">
              {word}
            </div>
          )}
          {!word && hintLength ? (
            <div className="mt-1 flex items-center gap-2" aria-label={`کلمه ${toFa(hintLength)} حرف دارد`}>
              <span className="flex gap-1" aria-hidden="true">
                {Array.from({ length: hintLength }).map((_, i) => (
                  <span key={i} className="h-1.5 w-5 rounded-full bg-ink" />
                ))}
              </span>
              <span className="text-sm font-bold text-ink/70">{toFa(hintLength)} حرف</span>
            </div>
          ) : null}
        </div>
        <div
          className={`flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl border-2 border-ink ${low ? 'bg-anar text-white' : 'bg-firuze-soft'}`}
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
