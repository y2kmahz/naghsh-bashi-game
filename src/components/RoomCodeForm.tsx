import { useId, useState } from 'react'

type Props = {
  title: string
  description?: string
  error?: string | null
  busy?: boolean
  onSubmit: (input: string) => void
  onCancel?: () => void
}

// فرم وارد کردن «کد اتاق» برای ورود به اتاق خصوصی
export default function RoomCodeForm({ title, description, error, busy, onSubmit, onCancel }: Props) {
  const id = useId()
  const [value, setValue] = useState('')

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (value.trim()) onSubmit(value)
      }}
    >
      <h2 className="mb-1 flex items-center gap-2 text-2xl font-black">
        <span aria-hidden="true">🔒</span> {title}
      </h2>
      {description && <p className="mb-4 leading-7 text-ink/75">{description}</p>}

      <label htmlFor={id} className="mb-1.5 block text-sm font-bold">
        کد اتاق
      </label>
      <input
        id={id}
        autoFocus
        inputMode="numeric"
        dir="ltr"
        autoComplete="off"
        placeholder="کد ۶ رقمی یا لینک دعوت"
        className={`field text-center text-xl tracking-widest ${error ? 'border-anar bg-anar-soft' : ''}`}
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />

      {error && (
        <p role="alert" className="mt-2 rounded-lg bg-anar-soft px-3 py-2 text-sm font-bold text-anar">
          {error}
        </p>
      )}

      <div className="mt-4 flex gap-2">
        <button type="submit" className="btn-primary flex-1" disabled={busy || !value.trim()}>
          {busy ? 'در حال بررسی…' : 'ورود به اتاق'}
        </button>
        {onCancel && (
          <button type="button" className="btn-plain" onClick={onCancel}>
            بی‌خیال
          </button>
        )}
      </div>
    </form>
  )
}
