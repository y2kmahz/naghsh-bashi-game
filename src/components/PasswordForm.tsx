import { useId, useState } from 'react'

type Props = {
  title: string
  description?: string
  error?: string | null
  busy?: boolean
  submitLabel?: string
  onSubmit: (password: string) => void
  onCancel?: () => void
}

export default function PasswordForm({ title, description, error, busy, submitLabel = 'ورود به اتاق', onSubmit, onCancel }: Props) {
  const id = useId()
  const [pw, setPw] = useState('')
  const [show, setShow] = useState(false)

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (pw) onSubmit(pw)
      }}
    >
      <h2 className="mb-1 flex items-center gap-2 text-2xl font-black">
        <span aria-hidden="true">🔒</span> {title}
      </h2>
      {description && <p className="mb-4 leading-7 text-ink/75">{description}</p>}

      <label htmlFor={id} className="mb-1.5 block text-sm font-bold">
        رمز اتاق
      </label>
      <div className="flex gap-2">
        <input
          id={id}
          autoFocus
          type={show ? 'text' : 'password'}
          autoComplete="off"
          maxLength={20}
          className={`field min-w-0 flex-1 ${error ? 'border-anar bg-anar-soft' : ''}`}
          value={pw}
          onChange={(e) => setPw(e.target.value)}
        />
        <button type="button" className="btn-plain px-3 text-sm" onClick={() => setShow((v) => !v)}>
          {show ? 'پنهان' : 'نمایش'}
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-2 rounded-lg bg-anar-soft px-3 py-2 text-sm font-bold text-anar">
          {error}
        </p>
      )}

      <div className="mt-4 flex gap-2">
        <button type="submit" className="btn-primary flex-1" disabled={busy || !pw}>
          {busy ? 'در حال بررسی…' : submitLabel}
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
