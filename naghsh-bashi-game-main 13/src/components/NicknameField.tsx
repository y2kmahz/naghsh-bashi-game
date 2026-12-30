import { useId } from 'react'

type Props = {
  value: string
  onChange: (v: string) => void
  invalid?: boolean
}

export default function NicknameField({ value, onChange, invalid }: Props) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-bold">
        نام مستعار تو
      </label>
      <input
        id={id}
        className={`field ${invalid ? 'border-anar bg-anar-soft' : ''}`}
        value={value}
        maxLength={16}
        autoComplete="off"
        placeholder="مثلاً: پلنگ صورتی"
        onChange={(e) => onChange(e.target.value)}
      />
      {invalid && (
        <p className="mt-1.5 text-sm font-bold text-anar">
          نام مستعار باید بین ۲ تا ۱۶ حرف باشد.
        </p>
      )}
    </div>
  )
}
