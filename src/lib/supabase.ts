import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

export const supabaseUrl = url
export const supabaseKey = key
export const isConfigured = Boolean(url && key)

// فقط کلید عمومی (Publishable) در مرورگر استفاده می‌شود.
export const supabase = createClient(
  url ?? 'https://placeholder.invalid',
  key ?? 'placeholder',
  {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    realtime: { params: { eventsPerSecond: 20 } },
  },
)
