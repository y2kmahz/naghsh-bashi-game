import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'

type ToastApi = { show: (message: string) => void }
const ToastContext = createContext<ToastApi>({ show: () => {} })

export function useToast() {
  return useContext(ToastContext)
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null)
  const timer = useRef<number | undefined>(undefined)

  const show = useCallback((msg: string) => {
    setMessage(msg)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setMessage(null), 2600)
  }, [])

  return (
    <ToastContext.Provider value={{ show }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4"
      >
        {message && (
          <div className="pop-in rounded-xl border-2 border-ink bg-ink px-5 py-3 text-sm font-bold text-white shadow-chunk">
            {message}
          </div>
        )}
      </div>
    </ToastContext.Provider>
  )
}
