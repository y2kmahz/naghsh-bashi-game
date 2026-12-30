import type { LastResult } from '../lib/types'
import { toFa } from '../lib/persian'

export function describeSolvers(result: LastResult, myName?: string): string {
  const names = result.solvers.map((s) => (s.nickname === myName ? 'تو' : s.nickname))
  if (names.length === 0) return 'کسی درست حدس نزد'
  if (names.length === 1) return `${names[0]} درست حدس زد`
  if (names.length === 2) return `${names[0]} و ${names[1]} درست حدس زدند`
  return `${names[0]}، ${names[1]} و ${toFa(names.length - 2)} نفر دیگر درست حدس زدند`
}

export default function ResultBanner({ result, myName }: { result: LastResult; myName: string }) {
  const count = result.solvers.length
  const mine = result.solvers.find((s) => s.nickname === myName)
  const only = count === 1 ? result.solvers[0] : null
  return (
    <div className="pointer-events-none absolute inset-x-0 top-3 z-10 flex justify-center px-3">
      <div
        role="status"
        className={`pop-in rounded-xl border-2 border-ink px-4 py-2.5 text-center shadow-chunk ${count ? 'bg-firuze-soft' : 'bg-anar-soft'}`}
      >
        <div className="text-base font-black">
          {count === 0
            ? 'وقت تمام شد و کسی درست حدس نزد'
            : only && mine
              ? `آفرین! درست حدس زدی (+${toFa(mine.points)})`
              : only
                ? `🎉 ${only.nickname} درست حدس زد (+${toFa(only.points)})`
                : `🎉 ${describeSolvers(result, myName)}`}
        </div>
        <div className="text-lg font-black">کلمه «{result.word}» بود</div>
      </div>
    </div>
  )
}
