import type { LastResult } from '../lib/types'
import { toFa } from '../lib/persian'

export default function ResultBanner({ result, myName }: { result: LastResult; myName: string }) {
  const count = result.solvers.length
  const mine = result.solvers.find((s) => s.nickname === myName)
  return (
    <div className="pointer-events-none absolute inset-x-0 top-3 z-10 flex justify-center px-3">
      <div
        role="status"
        className={`pop-in rounded-xl border-2 border-ink px-4 py-2.5 text-center shadow-chunk ${count ? 'bg-firuze-soft' : 'bg-anar-soft'}`}
      >
        <div className="text-sm font-bold">
          {count === 0
            ? 'وقت تمام شد و کسی درست حدس نزد'
            : mine
              ? `آفرین! درست حدس زدی (+${toFa(mine.points)})`
              : `${toFa(count)} نفر درست حدس زدند`}
        </div>
        <div className="text-lg font-black">کلمه «{result.word}» بود</div>
      </div>
    </div>
  )
}
