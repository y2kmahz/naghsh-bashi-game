import { copyText, formatCode, inviteLink } from '../lib/persian'
import { useToast } from './Toast'

export default function WaitingCard({ code, name, isPublic }: { code: string; name: string; isPublic: boolean }) {
  const toast = useToast()
  const copy = async (text: string, msg: string) => {
    const ok = await copyText(text)
    toast.show(ok ? msg : 'کپی انجام نشد؛ دستی بردار')
  }

  return (
    <div className="card mx-auto mt-6 max-w-xl p-6 text-center sm:p-8">
      <div className="mx-auto mb-4 flex h-16 w-16 animate-pulse items-center justify-center rounded-full border-2 border-ink bg-saffron text-3xl" aria-hidden="true">
        ⏳
      </div>
      <h1 className="text-2xl font-black">منتظر بازیکن دوم هستیم</h1>
      <p className="mt-2 text-ink/70">«{name}» · {isPublic ? 'اتاق عمومی' : 'اتاق خصوصی'}</p>
      <p className="mt-4 leading-8 text-ink/80">لینک دعوت را برای دوستت بفرست یا کد اتاق را بگو. به‌محض ورود او بازی شروع می‌شود.</p>

      <div className="mx-auto mt-5 w-fit rounded-2xl border-2 border-dashed border-ink bg-tile px-8 py-3">
        <div className="text-xs font-bold text-ink/60">کد اتاق</div>
        <div className="text-4xl font-black tracking-[0.2em]">{formatCode(code)}</div>
      </div>

      <div className="mt-5 flex flex-wrap justify-center gap-3">
        <button className="btn-primary" onClick={() => void copy(inviteLink(code), 'لینک دعوت کپی شد')}>
          کپی لینک دعوت
        </button>
        <button className="btn-plain" onClick={() => void copy(code, 'کد اتاق کپی شد')}>
          کپی کد اتاق
        </button>
      </div>
    </div>
  )
}
