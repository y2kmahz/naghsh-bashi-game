import { embed, packVec, parseModel, rasterize, strokesFromSvg, type Model } from './doodle'

let model: Promise<Model> | null = null
const get = async (url: string) => {
  const res = await fetch(url)
  if (!res.ok) throw new Error(url)
  return res
}

/** اثر انگشت یک نقاشی ذخیره‌شده؛ برای تخته‌ی خالی null */
export async function vectorOf(svgUrl: string) {
  model ??= Promise.all([get('/doodle/group1-shard1of1.bin').then((r) => r.arrayBuffer()), get('/doodle/class_names.txt').then((r) => r.text())])
    .then(([buf, names]) => parseModel(buf, names))
    .catch((e) => { model = null; throw e })
  const img = rasterize(strokesFromSvg(await (await get(svgUrl)).text()), '#fffdf8')
  return img ? packVec(embed(await model, img)) : null
}
