import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import Mascot from './components/Mascot'
import Emoji from './pages/Emoji'
import EsmFamil from './pages/EsmFamil'
import Home from './pages/Home'
import Room from './pages/Room'
import SupportNotice from './components/SupportNotice'
import { ToastProvider } from './components/Toast'
import { isConfigured } from './lib/supabase'

const Admin = lazy(() => import('./pages/Admin'))

export default function App() {
  if (!isConfigured) {
    return (
      <div className="mx-auto mt-24 max-w-lg px-4">
        <div className="card p-6 text-center">
          <h1 className="mb-2 text-2xl font-black">تنظیمات ناقص است</h1>
          <p className="leading-8 text-ink/80">
            آدرس و کلید عمومی Supabase تنظیم نشده است. فایل راهنمای نصب را ببین و مقدارهای
            محیطی پروژه را وارد کن.
          </p>
        </div>
      </div>
    )
  }

  return (
    <ToastProvider>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/room/:code" element={<Room />} />
        <Route path="/emoji" element={<Emoji />} />
        <Route path="/esm" element={<EsmFamil />} />
        <Route path="/esm/:code" element={<EsmFamil />} />
        <Route path="/admin" element={<Suspense fallback={null}><Admin /></Suspense>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Mascot />
      <SupportNotice />
    </ToastProvider>
  )
}
