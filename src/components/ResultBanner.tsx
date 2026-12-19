import type { LastResult } from '../lib/types'
import { toFa } from '../lib/persian'

export default function ResultBanner({ result, myId }: { result: LastResult; myId: string }) {
  const solved = Boolean(result.guesser_id)
  return (
    <div className="pointer-events-none absolute inset-x-0 top-3 z-10 flex justify-center px-3">
      <div
        role="status"
        className={`pop-in rounded-xl border-2 border-ink px-4 py-2.5 text-center shadow-chunk ${solved ? 'bg-firuze-soft' : 'bg-anar-soft'}`}
      >
        <div className="text-sm font-bold">
          {solved
            ? result.guesser_id === myId
              ? 'آفرین! درست حدس زدی'
              : `${result.guesser_nickname} درست حدس زد`
            : 'وقت تمام شد و کسی حدس نزد'}
        </div>
        <div className="text-lg font-black">
          کلمه «{result.word}» بود{solved ? ` (+${toFa(result.points)})` : ''}
        </div>
      </div>
    </div>
  )
}
