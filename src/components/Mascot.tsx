import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import catOpen from '../assets/cat-open.webp'
import cat from '../assets/cat.webp'
import { SUPPORT_URL } from '../lib/config'

const SEEN = 'cat-closed'

function wasClosed() {
  try {
    return localStorage.getItem(SEEN) === '1'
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
    // ۱۰ ثانیه بعد؛ اگر کاربر قبلاً بسته باشد دیگر خودش باز نمی‌شود
    const timer = window.setTimeout(() => {
      if (!wasClosed()) setOpen(true)
    }, 10_000)
    return () => window.clearTimeout(timer)
  }, [pathname])

  if (pathname === '/admin' || pathname === '/emoji' || pathname.startsWith('/esm')) return null

  const close = () => {
    setOpen(false)
    try {
      localStorage.setItem(SEEN, '1')
    } catch {
      // حافظه‌ی مرورگر در دسترس نیست
    }
  }

  // کادر و هر دو عکس جای ثابتی دارند تا با باز شدن پیام، گربه جابه‌جا نشود
  return (
    <div className={`fixed bottom-2 left-2 z-30 ${inRoom ? 'hidden md:block' : ''}`}>
      {open && (
        <div className="card pop-in absolute bottom-full left-0 mb-2 w-52 p-3 text-xs leading-6">
          <button className="absolute left-2 top-1 text-base font-black" onClick={close} aria-label="بستن">×</button>
          <p className="font-black">🐱 میو… یه لحظه!</p>
          <p>نقاش‌باشی برای همه رایگانه و رایگان می‌مونه ❤️ اگه بهت خوش گذشته، یه دونیت کوچولو بهمون انرژی می‌ده 🥹🐾</p>
          <a href={SUPPORT_URL} target="_blank" rel="noopener noreferrer" className="btn-primary mt-2 block py-1.5 text-center text-xs">
            انرژی می‌دم 💛
          </a>
        </div>
      )}
      <button
        onClick={() => (open ? close() : setOpen(true))}
        aria-label="حمایت از نقاش‌باشی"
        className="relative block h-20 w-[4.5rem] transition hover:scale-105 sm:h-32 sm:w-28"
      >
        {[cat, catOpen].map((image, i) => (
          <img
            key={image}
            src={image}
            alt={i === 0 ? 'گربه‌ی نقاش‌باشی' : ''}
            className={`absolute inset-0 h-full w-full object-contain object-bottom drop-shadow-lg ${open === (i === 1) ? '' : 'opacity-0'}`}
          />
        ))}
      </button>
    </div>
  )
}
