// صدا و لرزش بازی (با دکمه‌ی بلندگو در اتاق قابل خاموش شدن است)
const KEY = 'naqqash:sound'

let ctx: AudioContext | null = null

export function isSoundOn(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'off'
  } catch {
    return true
  }
}

export function setSoundOn(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off')
  } catch {
    /* ignore */
  }
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', gain = 0.07) {
  if (!ctx) return
  const osc = ctx.createOscillator()
  const g = ctx.createGain()
  osc.type = type
  osc.frequency.value = freq
  const t0 = ctx.currentTime + start
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.02)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  osc.connect(g).connect(ctx.destination)
  osc.start(t0)
  osc.stop(t0 + dur + 0.05)
}

export type SoundName = 'correct' | 'turn' | 'end'

export function play(name: SoundName) {
  if (!isSoundOn()) return
  try {
    if (!ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctor) return
      ctx = new Ctor()
    }
    if (ctx.state === 'suspended') void ctx.resume()
    if (name === 'correct') {
      tone(660, 0, 0.12, 'triangle')
      tone(880, 0.1, 0.12, 'triangle')
      tone(1320, 0.2, 0.2, 'triangle')
    } else if (name === 'turn') {
      tone(520, 0, 0.14, 'sine')
      tone(780, 0.14, 0.22, 'sine')
      navigator.vibrate?.(180)
    } else {
      tone(523, 0, 0.18, 'triangle')
      tone(659, 0.18, 0.18, 'triangle')
      tone(784, 0.36, 0.18, 'triangle')
      tone(1047, 0.54, 0.4, 'triangle')
    }
  } catch {
    /* صدا اختیاری است */
  }
}
