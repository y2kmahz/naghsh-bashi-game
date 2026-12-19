const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹'

export function toFa(value: number | string): string {
  return String(value).replace(/\d/g, (d) => FA_DIGITS[Number(d)])
}

export function fromFaDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
}

export function formatCode(code: string): string {
  return toFa(code.replace(/(\d{3})(\d{3})/, '$1 $2'))
}

export function inviteLink(code: string): string {
  return `${window.location.origin}/room/${code}`
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    try {
      const el = document.createElement('textarea')
      el.value = text
      el.setAttribute('readonly', '')
      el.style.position = 'fixed'
      el.style.opacity = '0'
      document.body.appendChild(el)
      el.select()
      const ok = document.execCommand('copy')
      document.body.removeChild(el)
      return ok
    } catch {
      return false
    }
  }
}

// از هر چیزی که کاربر می‌چسباند (کد، کد با فاصله یا رقم فارسی، یا کل لینک دعوت) کد ۶ رقمی را برمی‌دارد
export function extractRoomCode(input: string): string | null {
  const text = fromFaDigits(input)
  const fromLink = text.match(/\/room\/(\d{6})(?!\d)/)
  if (fromLink) return fromLink[1]
  const compact = text.replace(/[\s\-_.،٬]/g, '')
  const m = compact.match(/(?<!\d)(\d{6})(?!\d)/)
  return m ? m[1] : null
}
