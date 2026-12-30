import { getToken } from './identity'
import { embed, parseModel, predict, rasterize, similarity, unpackVec, type Model } from './doodle'
import { supabase } from './supabase'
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
async function learned(model: Model, img: Float32Array) {
  if (Date.now() - examples.at > 300_000) {
    const { data } = await supabase!.rpc('bot_examples')
    examples = { at: Date.now(), list: ((data ?? []) as [string, string][]).map(([w, v]) => [w, unpackVec(v)]) }
  }
  if (!examples.list.length) return null
  const mine = embed(model, img)
  let best = 0.8, word: string | null = null
  for (const [w, v] of examples.list) {
    const s = similarity(mine, v)
    if (s > best) { best = s; word = w }
  }
  return word
}

export async function reportSight(code: string, strokes: StrokeData[], background: string) {
  try {
    const img = rasterize(strokes, background)
    let labels: string[] = [] // تخته‌ی خالی: برداشت قبلی هم پاک می‌شود
    if (img) {
      const model = await load()
      const found = predict(model, img).slice(0, 8).filter((x) => x.p >= 0.04)
      labels = found.map((x) => x.label)
      if (found.length && found[0].p < 0.3) labels.unshift('') // مطمئن نیست، پس جواب درست حساب نمی‌شود
      const word = await learned(model, img)
      if (word) labels = [`ex:${word}`, ...labels.filter(Boolean)]
    }
    await supabase!.rpc('bot_see', { p_code: code, p_token: getToken(), p_labels: labels })
  } catch {
    // خطای تشخیص نباید بازی را متوقف کند
  }
}
