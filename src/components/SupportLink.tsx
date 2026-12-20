import { SUPPORT_URL } from '../lib/config'

type Props = { variant?: 'card' | 'inline' }

export default function SupportLink({ variant = 'card' }: Props) {
  if (variant === 'inline') {
    return (
      <a
        href={SUPPORT_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 text-sm font-bold text-lapis underline decoration-2 underline-offset-4 hover:text-lapis-dark"
      >
        <span aria-hidden="true">💛</span> حمایت از نقاش‌باشی
      </a>
    )
  }
  return (
    <aside className="card flex flex-col items-start gap-3 bg-saffron-soft p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
      <div>
        <h2 className="text-lg font-black">نقاش‌باشی رایگان است 💛</h2>
        <p className="mt-1 text-sm leading-7 text-ink/80">
          همه‌ی بازی برای همه آزاد است و چیزی فروخته نمی‌شود. اگر از بازی خوشت آمد و دوست داشتی، می‌توانی داوطلبانه از ما
          حمایت کنی تا بازی را بهتر کنیم.
        </p>
      </div>
      <a href={SUPPORT_URL} target="_blank" rel="noopener noreferrer" className="btn-primary shrink-0">
        حمایت از نقاش‌باشی
      </a>
    </aside>
  )
}
