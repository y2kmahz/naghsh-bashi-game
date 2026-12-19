import { Link } from 'react-router-dom'

export function BrushMark({ className = 'h-10 w-10' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="#3a3fb8" stroke="#1b1740" strokeWidth="3" />
      <path
        d="M16 46c6-2 8-8 12-14 4-6 10-12 20-14-2 10-8 16-14 20-6 4-12 6-18 8z"
        fill="#ffb703"
        stroke="#1b1740"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <circle cx="19" cy="47" r="5" fill="#e63950" stroke="#1b1740" strokeWidth="3" />
    </svg>
  )
}

export default function Logo({ size = 'md' }: { size?: 'md' | 'lg' }) {
  return (
    <Link to="/" className="inline-flex items-center gap-3" aria-label="نقاش‌باشی؛ صفحه‌ی اصلی">
      <BrushMark className={size === 'lg' ? 'h-14 w-14 -rotate-6' : 'h-10 w-10 -rotate-6'} />
      <span className={`font-black leading-none ${size === 'lg' ? 'text-4xl' : 'text-2xl'}`}>
        نقاش‌باشی
      </span>
    </Link>
  )
}
