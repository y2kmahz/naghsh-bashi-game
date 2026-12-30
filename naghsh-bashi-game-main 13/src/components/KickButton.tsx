import { useEffect, useRef, useState } from 'react'

// اخراج بازیکن با تأیید دومرحله‌ای (بدون پنجره‌ی هشدار مرورگر)
export default function KickButton({ name, onKick }: { name: string; onKick: () => void }) {
  const [armed, setArmed] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  return (
    <button
      type="button"
      className={`shrink-0 rounded-lg border-2 border-ink px-2 py-0.5 text-xs font-black ${armed ? 'bg-anar text-white' : 'bg-white hover:bg-anar-soft'}`}
      aria-label={`اخراج ${name}`}
      onClick={() => {
        if (!armed) {
          setArmed(true)
          timer.current = window.setTimeout(() => setArmed(false), 3000)
          return
        }
        window.clearTimeout(timer.current)
        setArmed(false)
        onKick()
      }}
    >
      {armed ? 'مطمئنی؟' : 'اخراج'}
    </button>
  )
}
