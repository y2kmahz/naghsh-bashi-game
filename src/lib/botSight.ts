import { getToken } from './identity'
import { embed, packVec, parseModel, predict, rasterize, similarity, unpackVec, type Model } from './doodle'
import { supabase } from './supabase'
import { looksWritten } from './textMatch'
import type { StrokeData } from './types'

let loading: Promise<Model> | null = null
const file = async (name: string) => {
  const res = await fetch(`/doodle/${name}`)
  if (!res.ok) throw new Error(name)
  return res
}
const load = () =>
  (loading ??= Promise.all([file('group1-shard1of1.bin').then((r) => r.arrayBuffer()), file('class_names.txt').then((r) => r.text())])
    .then(([buf, names]) => parseModel(buf, names))
    .catch((e) => { loading = null; throw e }))

// نمونه‌های تأییدشده‌ی ادمین، هر پنج دقیقه تازه می‌شوند
let examples: { at: number; list: [string, Int8Array][] } = { at: 0, list: [] }
async function learned(model: Model, img: Float32Array, answer?: string) {
  if (Date.now() - examples.at > 300_000) {
    const { data } = await supabase!.rpc('bot_examples')
    examples = { at: Date.now(), list: ((data ?? []) as [string, string][]).map(([w, v]) => [w, unpackVec(v)]) }
  }
  if (!examples.list.length) return { word: null, close: false }
  const mine = embed(model, img)
  let best = 0.8, word: string | null = null, close = false
  for (const [w, v] of examples.list) {
    const s = similarity(mine, v)
    if (s > best) { best = s; word = w }
    if (w === answer && s > 0.66) close = true
  }
  return { word, close }
}

export async function reportSight(code: string, strokes: StrokeData[], background: string) {
  try {
    const img = rasterize(strokes, background)
    let labels: string[] = [] // تخته‌ی خالی: برداشت قبلی هم پاک می‌شود
    if (img) {
      const model = await load()
      const { data: hint } = await supabase!.rpc('bot_hints', { p_code: code, p_token: getToken() })
      const all = predict(model, img)
      const found = all.slice(0, 8).filter((x) => x.p >= 0.04)
      labels = found.map((x) => x.label)
      if (found.length && found[0].p < 0.3) labels.unshift('') // مطمئن نیست، پس جواب درست حساب نمی‌شود
      const { word, close } = await learned(model, img, hint?.word)
      // کاربر خودِ کلمه را نوشته است
      const written = !!hint?.word && looksWritten(strokes, hint.word, background)
      const exact = written ? (hint.word as string) : word
      if (exact) labels = [`ex:${exact}`, ...labels.filter(Boolean)]
      // مقایسه‌ی دقیق‌تر با جواب درست
      const near = close || all.slice(0, 25).some((x) => x.p >= 0.015 && (hint?.labels ?? []).includes(x.label))
      if (near) labels = [...labels.slice(0, 7), 'near']
      // بدون await (یا then) درخواست اصلاً فرستاده نمی‌شود
      await supabase!.rpc('bot_learn', { p_code: code, p_token: getToken(), p_vec: packVec(embed(model, img)) })
    }
    await supabase!.rpc('bot_see', { p_code: code, p_token: getToken(), p_labels: labels })
  } catch {
    // خطای تشخیص نباید بازی را متوقف کند
  }
}
