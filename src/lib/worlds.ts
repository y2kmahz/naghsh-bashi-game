import { useEffect, useRef } from 'react'

type World = { key: 'magic' | 'blocks' | 'heroes'; icon: string; bits: string[]; wave: OscillatorType; start: number[]; end: number[] }

export const WORLDS: Record<string, World> = {
  'دنیای هری پاتر': { key: 'magic', icon: '🪄', bits: ['✨', '⭐', '🕯️'], wave: 'sine', start: [660, 880, 990, 1320], end: [1320, 990, 880, 1175, 1568] },
  'دنیای ماینکرفت': { key: 'blocks', icon: '⛏️', bits: ['🟩', '🟫', '💎'], wave: 'square', start: [196, 262, 330, 392], end: [392, 330, 392, 523] },
  'دنیای مارول': { key: 'heroes', icon: '⚡', bits: ['⚡', '💥', '🌟'], wave: 'sawtooth', start: [147, 220, 294, 440], end: [294, 294, 440, 587] },
}

export const isWorld = (name: string) => name in WORLDS

// صدا همان لحظه ساخته می‌شود؛ هیچ فایل صوتی لازم نیست
function play(world: World, notes: number[]) {
  try {
    const ctx = new AudioContext()
    notes.forEach((f, i) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      const t = ctx.currentTime + i * 0.16
      osc.type = world.wave
      osc.frequency.value = f
      gain.gain.setValueAtTime(0.07, t)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3)
      osc.connect(gain).connect(ctx.destination)
      osc.start(t)
      osc.stop(t + 0.32)
    })
    window.setTimeout(() => void ctx.close(), notes.length * 160 + 500)
  } catch {
    // مرورگر اجازه‌ی صدا نداد
  }
}

function burst(world: World) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  for (let i = 0; i < 28; i++) {
    const el = document.createElement('span')
    el.textContent = world.bits[i % world.bits.length]
    el.style.cssText = `position:fixed;top:-40px;left:${Math.random() * 96}vw;font-size:${18 + Math.random() * 18}px;pointer-events:none;z-index:60`
    document.body.appendChild(el)
    el.animate([{ transform: 'translateY(0)' }, { transform: `translateY(110vh) rotate(${Math.random() * 360}deg)` }], {
      duration: 1800 + Math.random() * 1600,
      delay: Math.random() * 500,
      fill: 'forwards',
    }).onfinish = () => el.remove()
  }
}

// تم از تنظیمات خود اتاق می‌آید، پس همه‌ی بازیکنان یک چیز می‌بینند
export function useWorld(category: string | undefined, status: string | undefined) {
  const world = category ? WORLDS[category] : undefined
  const before = useRef(status)
  useEffect(() => {
    if (!world) return
    document.body.dataset.world = world.key
    return () => {
      delete document.body.dataset.world
    }
  }, [world])
  useEffect(() => {
    const old = before.current
    before.current = status
    if (!world || !old || old === status) return
    play(world, status === 'playing' ? world.start : world.end)
    burst(world)
  }, [status, world])
}
