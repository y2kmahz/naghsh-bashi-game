// سرور کوچک نقاش‌باشی: ورود مدیر، داده‌های پنل و ذخیره‌ی نقاشی‌ها
type Env = {
  ASSETS: { fetch(r: Request): Promise<Response> }
  LOGIN_LIMIT?: { limit(o: { key: string }): Promise<{ success: boolean }> }
  SUPABASE_URL: string
  SUPABASE_SECRET_KEY: string
  ADMIN_NICKNAME: string
  ADMIN_CODE: string
  SESSION_SECRET: string
}

const SESSION_SECONDS = 8 * 3600
const MAX_BODY = 5 * 1024 * 1024
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const enc = new TextEncoder()

const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers },
  })

function supa(env: Env, path: string, init: RequestInit = {}) {
  return fetch(env.SUPABASE_URL.replace(/\/+$/, '') + path, {
    ...init,
    headers: { apikey: env.SUPABASE_SECRET_KEY, Authorization: `Bearer ${env.SUPABASE_SECRET_KEY}`, ...(init.headers ?? {}) },
  })
}

async function rpc<T>(env: Env, fn: string, args: unknown): Promise<T> {
  const res = await supa(env, `/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  })
  if (!res.ok) throw new Error(`rpc ${fn}: ${res.status} ${await res.text()}`)
  const text = await res.text()
  return (text ? JSON.parse(text) : null) as T
}

async function hmac(key: string, data: string): Promise<string> {
  const k = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = await crypto.subtle.sign('HMAC', k, enc.encode(data))
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

// مقایسه با زمان ثابت
function same(a: string, b: string) {
  let diff = a.length ^ b.length
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ (b.charCodeAt(i) || 0)
  return diff === 0
}

const configured = (env: Env) => Boolean(env.ADMIN_NICKNAME && env.ADMIN_CODE && env.SESSION_SECRET)
// با تغییر کد مدیر، نشست‌های قبلی باطل می‌شوند
const sign = (env: Env, exp: string) => hmac(`${env.SESSION_SECRET}|${env.ADMIN_NICKNAME}|${env.ADMIN_CODE}`, exp)

async function isAdmin(req: Request, env: Env) {
  if (!configured(env)) return false
  const m = (req.headers.get('Cookie') ?? '').match(/(?:^|;\s*)nb_admin=(\d+)\.([0-9a-f]{64})/)
  if (!m || Number(m[1]) < Date.now() / 1000) return false
  return same(m[2], await sign(env, m[1]))
}

const cookie = (value: string, age: number) => `nb_admin=${value}; Path=/api; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict`

const latin = (s: string) =>
  s.replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0)).replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))

async function login(req: Request, env: Env) {
  const body = (await req.json().catch(() => null)) as { nickname?: unknown; code?: unknown } | null
  const nick = String(body?.nickname ?? '').trim().toLowerCase()
  if (!configured(env) || nick !== env.ADMIN_NICKNAME.trim().toLowerCase()) return json({ admin: false })
  if (env.LOGIN_LIMIT) {
    const { success } = await env.LOGIN_LIMIT.limit({ key: req.headers.get('CF-Connecting-IP') ?? 'x' })
    if (!success) return json({ admin: false })
  }
  const ok = same(latin(String(body?.code ?? '').trim()), env.ADMIN_CODE.trim())
  if ((await rpc<boolean>(env, 'admin_gate', { p_ok: ok })) !== true) return json({ admin: false })
  const exp = String(Math.floor(Date.now() / 1000) + SESSION_SECONDS)
  return json({ admin: true }, 200, { 'Set-Cookie': cookie(`${exp}.${await sign(env, exp)}`, SESSION_SECONDS) })
}

// SVG فقط از عدد و رنگِ اعتبارسنجی‌شده ساخته می‌شود؛ هیچ متنی از کاربر وارد فایل نمی‌شود
function toSvg(strokes: unknown): string | null {
  if (!Array.isArray(strokes) || strokes.length === 0) return null
  const num = (v: unknown, max: number) => Math.round(Math.min(max, Math.max(0, Number(v) || 0)))
  let out = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600"><rect width="800" height="600" fill="#fffdf8"/>'
  for (const s of strokes) {
    if (!s || !/^#[0-9a-fA-F]{3,8}$/.test(s.color) || !Array.isArray(s.pts) || !s.pts.length) continue
    const p: number[][] = s.pts.map((q: unknown[]) => [num(q?.[0], 800), num(q?.[1], 600)])
    let d = `M${p[0][0]} ${p[0][1]}`
    if (p.length === 1) d += 'l0.01 0'
    else {
      for (let i = 1; i < p.length - 1; i++) d += `Q${p[i][0]} ${p[i][1]} ${(p[i][0] + p[i + 1][0]) / 2} ${(p[i][1] + p[i + 1][1]) / 2}`
      d += `L${p[p.length - 1][0]} ${p[p.length - 1][1]}`
    }
    out += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="${num(s.width, 100) || 1}" stroke-linecap="round" stroke-linejoin="round"/>`
  }
  return out + '</svg>'
}

type Slot = { round_id: string; is_painter: boolean; by_painter: boolean | null; size: number | null; path: string | null; month: string }

async function saveDrawing(req: Request, env: Env) {
  const text = await req.text()
  if (text.length > MAX_BODY) return json({ ok: false }, 413)
  let b: { code?: string; token?: string; number?: number; strokes?: unknown }
  try {
    b = JSON.parse(text)
  } catch {
    return json({ ok: false }, 400)
  }
  if (typeof b?.token !== 'string' || b.token.length < 24 || !/^\d{6}$/.test(b.code ?? '') || !Number.isInteger(b.number))
    return json({ ok: false }, 400)
  const slot = await rpc<Slot | null>(env, 'drawing_slot', { p_code: b.code, p_token: b.token, p_number: b.number })
  if (!slot) return json({ ok: false }, 403)
  const svg = toSvg(b.strokes)
  if (!svg) return json({ ok: false }, 400)
  const size = enc.encode(svg).length
  // نسخه‌ی نقاش اولویت دارد؛ نسخه‌ی حدس‌زننده فقط اگر چیزی نیست یا کامل‌تر است
  if (!slot.is_painter && slot.path && (slot.by_painter || (slot.size ?? 0) >= size)) return json({ ok: true })
  const path = `${slot.month}/${slot.round_id}.svg`
  const up = await supa(env, `/storage/v1/object/drawings/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'image/svg+xml', 'x-upsert': 'true' },
    body: svg,
  })
  if (!up.ok) throw new Error(`upload: ${up.status} ${await up.text()}`)
  await rpc(env, 'drawing_save', { p_round: slot.round_id, p_path: path, p_size: size, p_painter: slot.is_painter })
  return json({ ok: true })
}

async function drawing(req: Request, env: Env, id: string) {
  if (!UUID.test(id)) return json({ error: 'bad_id' }, 400)
  const path = await rpc<string | null>(env, 'drawing_path', { p_round: id })
  if (!path) return json({ error: 'not_found' }, 404)
  if (req.method === 'DELETE') {
    const res = await supa(env, `/storage/v1/object/drawings/${path}`, { method: 'DELETE' })
    if (!res.ok && res.status !== 404) return json({ error: 'delete_failed' }, 502)
    await rpc(env, 'drawing_delete', { p_round: id })
    return json({ ok: true })
  }
  const res = await supa(env, `/storage/v1/object/drawings/${path}`)
  if (!res.ok) return json({ error: 'not_found' }, 404)
  return new Response(res.body, {
    headers: {
      'Content-Type': 'image/svg+xml',
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    },
  })
}

// اول فایل‌های نقاشی حذف می‌شوند، بعد رکوردها
async function remove(env: Env, kind: string, id: string) {
  if (!UUID.test(id)) return json({ error: 'bad_id' }, 400)
  const args = { p_kind: kind, p_id: id }
  const plan = await rpc<{ ok: boolean; reason?: string; paths?: string[] }>(env, 'admin_delete', { ...args, p_commit: false })
  if (!plan.ok) return json({ error: plan.reason }, 409)
  if (plan.paths?.length) {
    const res = await supa(env, '/storage/v1/object/drawings', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefixes: plan.paths }),
    })
    if (!res.ok) return json({ error: 'delete_failed' }, 502)
  }
  await rpc(env, 'admin_delete', { ...args, p_commit: true })
  return json({ ok: true })
}

async function route(req: Request, env: Env, url: URL): Promise<Response> {
  const p = url.pathname
  // درخواست‌های تغییردهنده فقط از خود سایت
  const origin = req.headers.get('Origin')
  if (req.method !== 'GET' && origin && origin !== url.origin) return json({ error: 'forbidden' }, 403)

  if (p === '/api/admin/login' && req.method === 'POST') return login(req, env)
  if (p === '/api/drawings' && req.method === 'POST') return saveDrawing(req, env)
  if (!p.startsWith('/api/admin/')) return json({ error: 'not_found' }, 404)

  if (!(await isAdmin(req, env))) return json({ error: 'unauthorized' }, 401)
  if (p === '/api/admin/logout' && req.method === 'POST') return json({ ok: true }, 200, { 'Set-Cookie': cookie('', 0) })
  if (p.startsWith('/api/admin/drawing/') && (req.method === 'GET' || req.method === 'DELETE'))
    return drawing(req, env, p.slice('/api/admin/drawing/'.length))
  // کلیدهای ربات و اتاق نمایشی
  if (p === '/api/admin/settings') {
    if (req.method === 'POST') {
      const b = (await req.json().catch(() => null)) as { key?: string; on?: boolean } | null
      if (!b || !['bots', 'private_demo'].includes(b.key ?? '') || typeof b.on !== 'boolean') return json({ error: 'bad' }, 400)
      await rpc(env, 'admin_set', { p_key: b.key, p_on: b.on })
    }
    return json(await rpc(env, 'demo_flags', {}))
  }
  // دسته‌بندی‌های ویژه
  if (p === '/api/admin/train') {
    if (req.method !== 'POST') return json(await rpc(env, 'admin_train', {}))
    const b = (await req.json().catch(() => null)) as { action?: string; id?: string; vec?: unknown } | null
    if (!b || !['add', 'bulk', 'remove', 'train_all:on', 'train_all:off', 'train_auto:on', 'train_auto:off'].includes(b.action ?? '') || (b.id && !UUID.test(b.id))) return json({ error: 'bad' }, 400)
    return json(await rpc(env, 'admin_train', { p_action: b.action, p_round: b.id || null, p_vec: String(b.vec ?? '').slice(0, 1000) }))
  }
  if (p === '/api/admin/art') {
    if (req.method !== 'POST') return json(await rpc(env, 'admin_art', {}))
    const b = (await req.json().catch(() => null)) as { action?: string; id?: string; art?: unknown } | null
    if (!b || !['add', 'remove'].includes(b.action ?? '') || !UUID.test(b.id ?? '')) return json({ error: 'bad' }, 400)
    return json(await rpc(env, 'admin_art', { p_action: b.action, p_round: b.id, p_art: String(b.art ?? '').slice(0, 3600) }))
  }
  if (p === '/api/admin/support') {
    if (req.method !== 'POST') return json(await rpc(env, 'admin_support', {}))
    const b = (await req.json().catch(() => null)) as { on?: unknown; minutes?: unknown } | null
    if (!b) return json({ error: 'bad' }, 400)
    return json(await rpc(env, 'admin_support', { p_on: typeof b.on === 'boolean' ? b.on : null, p_minutes: Number.isInteger(b.minutes) ? b.minutes : null }))
  }
  if (p === '/api/admin/draw') {
    const b = req.method === 'POST' ? ((await req.json().catch(() => null)) as { action?: string; word?: unknown; slot?: unknown; art?: unknown; vec?: unknown } | null) : null
    if (req.method === 'POST' && (!b || !['save', 'delete'].includes(b.action ?? '') || !Number.isInteger(b.slot))) return json({ error: 'bad' }, 400)
    const word = String((b ? b.word : url.searchParams.get('word')) ?? '').slice(0, 30)
    return json(await rpc(env, 'admin_draw', {
      p_action: b?.action ?? 'get', p_word: word, p_slot: b?.slot ?? null,
      p_art: String(b?.art ?? '').slice(0, 3600), p_vec: String(b?.vec ?? '').slice(0, 1000),
    }))
  }
  if (p === '/api/admin/tree') {
    const b = req.method === 'POST' ? ((await req.json().catch(() => null)) as { action?: string; kind?: string; id?: string } | null) : null
    const kind = (b ? b.kind : url.searchParams.get('kind')) ?? ''
    const id = (b ? b.id : url.searchParams.get('id')) || null
    if (!/^[a-z_]{4,12}$/.test(kind) || (id && !UUID.test(id)) || (req.method === 'POST' && !['delete', 'delete_all'].includes(b?.action ?? '')))
      return json({ error: 'bad' }, 400)
    const out = await rpc<{ paths?: string[] }>(env, 'admin_tree', { p_action: b?.action ?? 'list', p_kind: kind, p_id: id })
    for (let i = 0; i < (out.paths?.length ?? 0); i += 100)
      await supa(env, '/storage/v1/object/drawings', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: out.paths!.slice(i, i + 100) }) })
    return json(out)
  }
  if (p === '/api/admin/esm') {
    if (req.method !== 'POST') return json(await rpc(env, 'admin_ef', {}))
    const b = (await req.json().catch(() => null)) as { action?: string; cat?: number; word?: unknown } | null
    if (!b || !['toggle', 'add', 'flag'].includes(b.action ?? '')) return json({ error: 'bad' }, 400)
    return json(await rpc(env, 'admin_ef', { p_action: b.action, p_cat: Number.isInteger(b.cat) ? b.cat : null, p_word: String(b.word ?? '').slice(0, 30) }))
  }
  if (p === '/api/admin/words') {
    if (req.method !== 'POST') return json(await rpc(env, 'admin_words', {}))
    const b = (await req.json().catch(() => null)) as { action?: string; words?: unknown } | null
    if (!b || !['add', 'delete'].includes(b.action ?? '') || !Array.isArray(b.words) || !b.words.length) return json({ error: 'bad' }, 400)
    let list: unknown = []
    for (const word of b.words.slice(0, 40)) list = await rpc(env, 'admin_words', { p_action: b.action, p_word: String(word).slice(0, 30) })
    return json(list)
  }
  // بازی حدس ایموجی
  if (p === '/api/admin/emoji') {
    if (req.method !== 'POST') return json(await rpc(env, 'admin_emoji', {}))
    const b = (await req.json().catch(() => null)) as { action?: string; id?: string | null; emojis?: unknown; answers?: unknown; hint?: unknown; question?: unknown } | null
    if (!b || !['save', 'delete', 'up', 'down', 'kick'].includes(b.action ?? '') || (b.id ? !UUID.test(b.id) : b.action !== 'save'))
      return json({ error: 'bad' }, 400)
    return json(await rpc(env, 'admin_emoji', {
      p_action: b.action,
      p_id: b.id || null,
      p_emojis: String(b.emojis ?? '').slice(0, 60),
      p_answers: Array.isArray(b.answers) ? b.answers.slice(0, 10).map((a) => String(a).slice(0, 60)) : [],
      p_hint: String(b.hint ?? '').slice(0, 120),
      p_question: String(b.question ?? '').slice(0, 120),
    }))
  }
  // صندوق پیام‌ها
  if (p === '/api/admin/feedback') {
    if (req.method !== 'POST') return json(await rpc(env, 'admin_feedback', {}))
    const b = (await req.json().catch(() => null)) as { id?: string; reply?: string; remove?: boolean } | null
    if (!b?.id || !UUID.test(b.id)) return json({ error: 'bad' }, 400)
    return json(await rpc(env, 'admin_feedback', { p_id: b.id, p_reply: String(b.reply ?? ''), p_delete: b.remove === true }))
  }
  const del = p.match(/^\/api\/admin\/(game|room|player)\/([^/]+)$/)
  if (del && req.method === 'DELETE') return remove(env, del[1], del[2])
  if (p === '/api/admin/data' && req.method === 'GET') {
    const q = url.searchParams
    const id = q.get('id')
    const day = (k: string) => (/^\d{4}-\d{2}-\d{2}$/.test(q.get(k) ?? '') ? q.get(k) : null)
    return json(
      await rpc(env, 'admin_data', {
        p_view: q.get('view'),
        p_id: id && UUID.test(id) ? id : null,
        p_q: (q.get('q') ?? '').slice(0, 40),
        p_status: (q.get('status') ?? '').slice(0, 20),
        p_from: day('from'),
        p_to: day('to'),
        p_page: Math.floor(Number(q.get('page')) || 0),
      }),
    )
  }
  return json({ error: 'not_found' }, 404)
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url)
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req)
    try {
      return await route(req, env, url)
    } catch (e) {
      console.error(e instanceof Error ? e.message : e)
      return json({ error: 'server_error' }, 500)
    }
  },
}
