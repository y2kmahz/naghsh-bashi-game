import { useCallback, useEffect, useRef, useState } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

export type ChannelHandlers = {
  onDraw?: (payload: any) => void
  onPing?: () => void
  onSyncRequest?: (payload: any) => void
}

// نام کانال از یک کلید تصادفی می‌آید که فقط به اعضای اتاق داده می‌شود.
// یک کانال زنده برای هر اتاق: انتقال خطوط نقاشی و اعلان تغییر وضعیت
export function useRoomChannel(channelKey: string | null, handlers: ChannelHandlers) {
  const handlersRef = useRef(handlers)
  handlersRef.current = handlers
  const channelRef = useRef<RealtimeChannel | null>(null)
  const [subscribed, setSubscribed] = useState(false)

  useEffect(() => {
    if (!channelKey) return
    const channel = supabase.channel(`naqqash-room-${channelKey}`, {
      config: { broadcast: { self: false, ack: false } },
    })
    channel
      .on('broadcast', { event: 'draw' }, ({ payload }) => handlersRef.current.onDraw?.(payload))
      .on('broadcast', { event: 'ping' }, () => handlersRef.current.onPing?.())
      .on('broadcast', { event: 'sync' }, ({ payload }) =>
        handlersRef.current.onSyncRequest?.(payload),
      )
      .subscribe((status) => {
        setSubscribed(status === 'SUBSCRIBED')
      })
    channelRef.current = channel
    return () => {
      setSubscribed(false)
      channelRef.current = null
      supabase.removeChannel(channel)
    }
  }, [channelKey])

  const send = useCallback((event: 'draw' | 'ping' | 'sync', payload: unknown = {}) => {
    const ch = channelRef.current
    if (!ch) return
    void ch.send({ type: 'broadcast', event, payload })
  }, [])

  return { send, subscribed }
}
