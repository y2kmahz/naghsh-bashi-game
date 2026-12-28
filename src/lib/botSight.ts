import { getToken } from './identity'
import { parseModel, predict, rasterize, type Model } from './doodle'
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

export async function reportSight(code: string, strokes: StrokeData[], background: string) {
  try {
    const img = rasterize(strokes, background)
    if (!img) return
    const labels = predict(await load(), img).slice(0, 8).filter((x) => x.p >= 0.04).map((x) => x.label)
    await supabase!.rpc('bot_see', { p_code: code, p_token: getToken(), p_labels: labels })
  } catch {
    // خطای تشخیص نباید بازی را متوقف کند
  }
}
