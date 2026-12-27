import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import cat from '../assets/cat.webp'
import { SUPPORT_URL } from '../lib/config'

const SEEN = 'cat-closed'

function wasClosed() {
  try {
    return sessionStorage.getItem(SEEN) === '1'
  } catch {
    return false
  }
}

export default function Mascot() {
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const inRoom = pathname.startsWith('/room/')

  // در صفحه‌ی اصلی یک بار خودش حرف می‌زند؛ داخل اتاق مزاحم بازی نمی‌شود
  useEffect(() => {
    setOpen(false)
    if (pathname !== '/' || wasClosed()) return
    const timer = window.setTimeout(() => setOpen(true), 2500)
    return () => window.clearTimeout(timer)
  }, [pathname])

  if (pathname === '/admin') return null

  const close = () => {
    setOpen(false)
    try {
      sessionStorage.setItem(SEEN, '1')
    } catch {
      // حافظه‌ی مرورگر در دسترس نیست
    }
  }

  return (
    <div className={`fixed bottom-2 left-2 z-30 flex flex-col items-start gap-2 ${inRoom ? 'hidden md:flex' : ''}`}>
      {open && (
        <div className="card pop-in relative max-w-[17rem] p-4 text-sm leading-7">
          <button className="absolute left-2 top-1 text-lg font-black" onClick={close} aria-label="بستن">×</button>
          <p className="font-black">🐱 میو… یه لحظه وقت داری؟</p>
          <p>نقاش‌باشی برای همه رایگانه و رایگان هم می‌مونه ❤️</p>
          <p>اگه اینجا بهت خوش گذشته، یه دونیت کوچولو بهمون انرژی می‌ده تا بازی رو قشنگ‌تر کنیم 🥹🐾</p>
          <p className="mb-2">ممنون که کنارمونی!</p>
          <a href={SUPPORT_URL} target="_blank" rel="noopener noreferrer" className="btn-primary block text-center">
            انرژی می‌دم 💛
          </a>
        </div>
      )}
      <button onClick={() => (open ? close() : setOpen(true))} aria-label="حمایت از نقاش‌باشی" className="transition hover:scale-105">
        <img src={cat} alt="گربه‌ی نقاش‌باشی" className="w-16 drop-shadow-lg sm:w-28" />
      </button>
    </div>
  )
}
