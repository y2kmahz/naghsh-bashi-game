import { useEffect, useState } from 'react'
import { getToken } from '../lib/identity'
import { supabase } from '../lib/supabase'
import type { ArtPlan } from '../lib/botArt'

export function reportInk(code: string, ink: number) {
  void supabase!.rpc('bot_ink', { p_code: code, p_token: getToken(), p_ink: ink }).then(() => {}, () => {})
}

export function useBot(code: string, roundKey: string): ArtPlan | null {
  const [plan, setPlan] = useState<(ArtPlan & { key: string }) | null>(null)
  useEffect(() => {
    setPlan(null) // طرح دور قبل هیچ‌وقت به دور بعد نمی‌رسد
    if (!code) return
    let alive = true
    const tick = async () => {
      try {
        const { data } = await supabase!.rpc('bot_tick', { p_code: code, p_token: getToken() })
        if (alive && data?.art) setPlan((old) => (old?.seed === data.seed ? old : { ...data, key: roundKey }))
      } catch {
        // خطای ربات نباید بازی را متوقف کند
      }
    }
    const id = window.setInterval(tick, 2000)
    return () => {
      alive = false
      window.clearInterval(id)
    }
  }, [code, roundKey])
  return plan && plan.key === roundKey ? plan : null
}
