// 家族祠堂接口。服务器只收密文：姓名、照片、留言都在浏览器里加密，钥匙只在链接 # 后面，不会发到这里。
//
// 编号和管理口令放在请求头，不放网址：访问日志会记网址；名字里带 token 的请求头，
// Cloudflare 日志默认打码。两者在库里都只存 SHA-256。
import { Hono, type Context } from 'hono'

export type FamilyBindings = {
  FAMILY?: D1Database
  ADMIN_KEY?: string
  /** 本地测试用：额外允许的来源，逗号分隔。线上不设 */
  FAMILY_ORIGINS?: string
  /** 库超过这么多 MB 就先不收新祠堂 */
  FAMILY_MAX_DB_MB?: string
}

export const LIMITS = {
  people: 12,
  photoChars: 360_000, // base64 后的密文，约 270KB
  metaChars: 600,
  personChars: 800,
  entryChars: 800,
  entriesPerDay: 200, // 每个祠堂 24 小时
  entriesTotal: 2000, // 超过就去掉最早的
  entriesShown: 100,
  createPerIpDay: 10,
  writePerIpDay: 300,
  noIpFactor: 50, // 拿不到 IP 时大家共用一个桶，放宽，免得误伤
  bodyBytes: 20_000,
  photoBodyBytes: 370_000,
}

const SITE_ORIGINS = ['https://fopusha.com', 'https://www.fopusha.com']
// Pages 那一层（frontend/functions/api/family）经服务绑定转过来时用的内部主机名，外网请求到不了这个名字
const INTERNAL_HOST = 'family.internal'

const TOKEN = /^[A-Za-z0-9_-]{22}$/
const ADMIN = /^[A-Za-z0-9_-]{43}$/
const ITEM = /^[A-Za-z0-9_-]{16}$/
const CIPHER = /^[A-Za-z0-9_-]+$/
const STAT_NAMES = ['family_create', 'family_open', 'family_incense', 'family_share'] as const

type Env = { Bindings: FamilyBindings; Variables: { body: Record<string, unknown>; idHash: string; adminHash: string } }
type C = Context<Env>

const db = (c: C) => c.env.FAMILY as D1Database
const today = () => new Date().toISOString().slice(0, 10)
const fail = (c: C, status: 400 | 403 | 404 | 405 | 409 | 413 | 429 | 500 | 503, code: string, detail: string) =>
  c.json({ status: 'error', code, detail }, status)
const gone = (c: C) => fail(c, 404, 'gone', '这个祠堂打不开了')
const bad = (c: C) => fail(c, 400, 'bad', '内容不对')

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

const isCipher = (v: unknown, max: number): v is string =>
  typeof v === 'string' && v.length >= 38 && v.length <= max && CIPHER.test(v)
const isItem = (v: unknown): v is string => typeof v === 'string' && ITEM.test(v)

/** 边读边数，超了就停，不信任 Content-Length */
async function readLimited(req: Request, max: number): Promise<string | null> {
  if (Number(req.headers.get('content-length') ?? 0) > max) return null
  if (!req.body) return ''
  const reader = req.body.getReader()
  const decoder = new TextDecoder()
  let size = 0
  let text = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return text + decoder.decode()
    size += value.byteLength
    if (size > max) {
      await reader.cancel().catch(() => {})
      return null
    }
    text += decoder.decode(value, { stream: true })
  }
}

function clientIp(c: C): string {
  const internal = new URL(c.req.url).hostname === INTERNAL_HOST
  return (internal ? c.req.header('x-family-ip') : c.req.header('cf-connecting-ip')) ?? ''
}

/** 记一次；返回是否还在限额内，以及库现在多大 */
async function hit(c: C, action: string, limit: number): Promise<{ ok: boolean; size: number }> {
  const ip = clientIp(c)
  const day = today()
  const bucket = await sha256(['family', c.env.ADMIN_KEY ?? 'fopusha-family', day, action, ip].join('|'))
  const res = await db(c)
    .prepare('INSERT INTO family_rate (bucket, day, n) VALUES (?, ?, 1) ON CONFLICT (bucket) DO UPDATE SET n = n + 1 RETURNING n')
    .bind(bucket, day)
    .all<{ n: number }>()
  return { ok: (res.results[0]?.n ?? 1) <= (ip ? limit : limit * LIMITS.noIpFactor), size: res.meta.size_after ?? 0 }
}

const bump = (c: C, name: (typeof STAT_NAMES)[number]) =>
  db(c)
    .prepare('INSERT INTO family_stats (day, name, n) VALUES (?, ?, 1) ON CONFLICT (day, name) DO UPDATE SET n = n + 1')
    .bind(today(), name)

const findSid = async (c: C) =>
  (await db(c).prepare('SELECT sid FROM family_shrines WHERE id_hash = ?').bind(c.get('idHash')).first<{ sid: number }>())?.sid

async function adminSid(c: C): Promise<number | Response> {
  const row = await db(c)
    .prepare('SELECT sid, admin_hash FROM family_shrines WHERE id_hash = ?')
    .bind(c.get('idHash'))
    .first<{ sid: number; admin_hash: string }>()
  if (!row) return gone(c)
  if (!c.get('adminHash') || row.admin_hash !== c.get('adminHash')) return fail(c, 403, 'not_admin', '只有建祠堂的人才能改')
  if (!(await hit(c, 'write', LIMITS.writePerIpDay)).ok) return tooMany(c)
  return row.sid
}

const tooMany = (c: C) => fail(c, 429, 'too_many', '今天操作的次数太多了，明天再来')

export const family = new Hono<Env>()

// 出错只记类型，不记请求内容
family.onError((err, c) => {
  console.error('[family] request failed:', err.name)
  return fail(c as C, 500, 'error', '网站这边出了点问题，过一会儿再试')
})

// 只许本站页面调用；全部用 POST，网址里不带任何编号
family.use('*', async (c, next) => {
  const origin = c.req.header('origin')
  const extra = (c.env.FAMILY_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean)
  const allowed = origin !== undefined && [...SITE_ORIGINS, ...extra].includes(origin)
  if (origin !== undefined && !allowed) return fail(c, 403, 'origin', '不能从别的网站访问')
  c.header('Cache-Control', 'no-store')
  c.header('Vary', 'Origin')
  if (allowed) c.header('Access-Control-Allow-Origin', origin)
  if (c.req.method === 'OPTIONS') {
    c.header('Access-Control-Allow-Methods', 'POST')
    c.header('Access-Control-Allow-Headers', 'content-type, x-family-token, x-family-admin-token')
    return c.body(null, 204)
  }
  if (!c.env.FAMILY) return fail(c, 503, 'off', '家族祠堂暂时没有开放')
  await next()
})

// 看次数：GET /family/stats，请求头 x-admin-key。只有每天的数字。
family.get('/stats', async (c) => {
  const expected = c.env.ADMIN_KEY ?? ''
  if (expected.length < 16 || (await sha256(c.req.header('x-admin-key') ?? '')) !== (await sha256(expected))) {
    return c.json({ detail: 'Not found' }, 404)
  }
  const [stats, live] = await db(c).batch<Record<string, unknown>>([
    db(c).prepare('SELECT day, name, n FROM family_stats ORDER BY day DESC, name LIMIT 400'),
    db(c).prepare('SELECT COUNT(*) AS n FROM family_shrines'),
  ])
  return c.json({ shrines: live.results[0]?.n ?? 0, days: stats.results, dbBytes: live.meta.size_after ?? null })
})

family.use('*', async (c, next) => {
  if (c.req.method !== 'POST') return fail(c, 405, 'method', '不支持')
  const max = c.req.path.endsWith('/photo/save') ? LIMITS.photoBodyBytes : LIMITS.bodyBytes
  const text = await readLimited(c.req.raw, max)
  if (text === null) return fail(c, 413, 'too_big', '内容太大了')
  let body: unknown
  try {
    body = text ? JSON.parse(text) : {}
  } catch {
    return bad(c)
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return bad(c)
  c.set('body', body as Record<string, unknown>)

  if (c.req.path.endsWith('/event')) return next()
  const token = c.req.header('x-family-token') ?? ''
  const admin = c.req.header('x-family-admin-token') ?? ''
  if (!TOKEN.test(token) || (admin && !ADMIN.test(admin))) return bad(c)
  c.set('idHash', await sha256(`id|${token}`))
  c.set('adminHash', admin ? await sha256(`admin|${admin}`) : '')
  await next()
})

family.post('/event', async (c) => {
  if (c.get('body').name !== 'family_share') return bad(c)
  if (!(await hit(c, 'event', LIMITS.writePerIpDay)).ok) return tooMany(c)
  await bump(c, 'family_share').run()
  return c.json({ status: 'success' })
})

family.post('/create', async (c) => {
  const { meta, people } = c.get('body')
  if (!c.get('adminHash') || !isCipher(meta, LIMITS.metaChars) || !Array.isArray(people)) return bad(c)
  if (people.length < 1 || people.length > LIMITS.people) return bad(c)
  if (!people.every((p) => p && isItem(p.pid) && isCipher(p.data, LIMITS.personChars))) return bad(c)
  if (new Set(people.map((p) => p.pid)).size !== people.length) return bad(c)

  const rate = await hit(c, 'create', LIMITS.createPerIpDay)
  if (!rate.ok) return tooMany(c)
  if (rate.size > Number(c.env.FAMILY_MAX_DB_MB ?? 450) * 1024 * 1024) {
    return fail(c, 503, 'full', '现在建祠堂的人太多，过几天再来试试')
  }
  const now = Date.now()
  const idHash = c.get('idHash')
  if (await findSid(c)) return fail(c, 409, 'exists', '请再试一次')
  await db(c).batch([
    db(c).prepare('INSERT INTO family_shrines (id_hash, admin_hash, meta, created_at) VALUES (?, ?, ?, ?)')
      .bind(idHash, c.get('adminHash'), meta, now),
    ...people.map((p, i) =>
      db(c).prepare('INSERT INTO family_people (sid, pid, data, created_at) SELECT sid, ?, ?, ? FROM family_shrines WHERE id_hash = ?')
        .bind(p.pid, p.data, now + i, idHash)),
    bump(c, 'family_create'),
    db(c).prepare("DELETE FROM family_rate WHERE day < date('now', '-1 day')"),
  ])
  return c.json({ status: 'success' })
})

family.post('/open', async (c) => {
  const shrine = await db(c).prepare('SELECT sid, admin_hash, meta FROM family_shrines WHERE id_hash = ?')
    .bind(c.get('idHash')).first<{ sid: number; admin_hash: string; meta: string }>()
  if (!shrine) return gone(c)
  const [people, entries, total] = await db(c).batch<Record<string, unknown>>([
    db(c).prepare(`SELECT p.pid, p.data, EXISTS (SELECT 1 FROM family_photos f WHERE f.sid = p.sid AND f.pid = p.pid) AS photo
      FROM family_people p WHERE p.sid = ? ORDER BY p.created_at, p.pid`).bind(shrine.sid),
    db(c).prepare('SELECT eid, data, created_at AS at FROM family_entries WHERE sid = ? ORDER BY created_at DESC LIMIT ?')
      .bind(shrine.sid, LIMITS.entriesShown),
    db(c).prepare('SELECT COUNT(*) AS n FROM family_entries WHERE sid = ?').bind(shrine.sid),
    ...(c.get('body').quiet === true ? [] : [bump(c, 'family_open')]),
  ])
  return c.json({
    status: 'success',
    admin: !!c.get('adminHash') && shrine.admin_hash === c.get('adminHash'),
    meta: shrine.meta,
    people: people.results.map((p) => ({ ...p, photo: !!p.photo })),
    entries: entries.results,
    total: total.results[0]?.n ?? 0,
  })
})

family.post('/photo', async (c) => {
  const { pid } = c.get('body')
  if (!isItem(pid)) return bad(c)
  const row = await db(c)
    .prepare('SELECT f.data FROM family_photos f JOIN family_shrines s ON s.sid = f.sid WHERE s.id_hash = ? AND f.pid = ?')
    .bind(c.get('idHash'), pid).first<{ data: string }>()
  return row ? c.json({ status: 'success', data: row.data }) : gone(c)
})

family.post('/entry', async (c) => {
  const { eid, data } = c.get('body')
  if (!isItem(eid) || !isCipher(data, LIMITS.entryChars)) return bad(c)
  const sid = await findSid(c)
  if (!sid) return gone(c)
  if (!(await hit(c, 'entry', LIMITS.writePerIpDay)).ok) return tooMany(c)
  const now = Date.now()
  // 条件写在同一句里：同时来很多条也不会超，祠堂刚被删掉也不会留下孤儿记录
  const res = await db(c).prepare(`INSERT OR IGNORE INTO family_entries (sid, eid, data, created_at)
    SELECT s.sid, ?, ?, ? FROM family_shrines s WHERE s.sid = ?
      AND (SELECT COUNT(*) FROM family_entries e WHERE e.sid = s.sid AND e.created_at > ?) < ?`)
    .bind(eid, data, now, sid, now - 86_400_000, LIMITS.entriesPerDay).run()
  if (!res.meta.changes) return tooMany(c)
  await db(c).batch([
    db(c).prepare(`DELETE FROM family_entries WHERE sid = ? AND eid IN
      (SELECT eid FROM family_entries WHERE sid = ? ORDER BY created_at DESC LIMIT -1 OFFSET ?)`)
      .bind(sid, sid, LIMITS.entriesTotal),
    bump(c, 'family_incense'),
  ])
  return c.json({ status: 'success', at: now })
})

// ── 以下只有拿着管理口令的人能做 ──

family.post('/entry/remove', async (c) => {
  const { eid } = c.get('body')
  if (!isItem(eid)) return bad(c)
  const sid = await adminSid(c)
  if (typeof sid !== 'number') return sid
  await db(c).prepare('DELETE FROM family_entries WHERE sid = ? AND eid = ?').bind(sid, eid).run()
  return c.json({ status: 'success' })
})

family.post('/meta/save', async (c) => {
  const { meta } = c.get('body')
  if (!isCipher(meta, LIMITS.metaChars)) return bad(c)
  const sid = await adminSid(c)
  if (typeof sid !== 'number') return sid
  await db(c).prepare('UPDATE family_shrines SET meta = ? WHERE sid = ?').bind(meta, sid).run()
  return c.json({ status: 'success' })
})

family.post('/person/save', async (c) => {
  const { pid, data } = c.get('body')
  if (!isItem(pid) || !isCipher(data, LIMITS.personChars)) return bad(c)
  const sid = await adminSid(c)
  if (typeof sid !== 'number') return sid
  const updated = await db(c).prepare('UPDATE family_people SET data = ? WHERE sid = ? AND pid = ?').bind(data, sid, pid).run()
  if (!updated.meta.changes) {
    const added = await db(c).prepare(`INSERT OR IGNORE INTO family_people (sid, pid, data, created_at)
      SELECT s.sid, ?, ?, ? FROM family_shrines s WHERE s.sid = ?
        AND (SELECT COUNT(*) FROM family_people p WHERE p.sid = s.sid) < ?`)
      .bind(pid, data, Date.now(), sid, LIMITS.people).run()
    if (!added.meta.changes) return fail(c, 409, 'people_full', `最多放 ${LIMITS.people} 位`)
  }
  return c.json({ status: 'success' })
})

family.post('/person/remove', async (c) => {
  const { pid } = c.get('body')
  if (!isItem(pid)) return bad(c)
  const sid = await adminSid(c)
  if (typeof sid !== 'number') return sid
  await db(c).batch([
    db(c).prepare('DELETE FROM family_photos WHERE sid = ? AND pid = ?').bind(sid, pid),
    db(c).prepare('DELETE FROM family_people WHERE sid = ? AND pid = ?').bind(sid, pid),
  ])
  return c.json({ status: 'success' })
})

family.post('/photo/save', async (c) => {
  const { pid, data } = c.get('body')
  if (!isItem(pid)) return bad(c)
  if (typeof data === 'string' && data.length > LIMITS.photoChars) return fail(c, 413, 'too_big', '照片太大了')
  if (!isCipher(data, LIMITS.photoChars)) return bad(c)
  const sid = await adminSid(c)
  if (typeof sid !== 'number') return sid
  const res = await db(c).prepare(`INSERT INTO family_photos (sid, pid, data)
    SELECT sid, pid, ? FROM family_people WHERE sid = ? AND pid = ?
    ON CONFLICT (sid, pid) DO UPDATE SET data = excluded.data`).bind(data, sid, pid).run()
  return res.meta.changes ? c.json({ status: 'success' }) : gone(c)
})

/** 换新链接：只换编号，旧编号立刻查不到任何东西；内容和钥匙不动 */
family.post('/rotate', async (c) => {
  const { next } = c.get('body')
  if (typeof next !== 'string' || !TOKEN.test(next)) return bad(c)
  const sid = await adminSid(c)
  if (typeof sid !== 'number') return sid
  await db(c).prepare('UPDATE family_shrines SET id_hash = ? WHERE sid = ?').bind(await sha256(`id|${next}`), sid).run()
  return c.json({ status: 'success' })
})

family.post('/delete', async (c) => {
  const sid = await adminSid(c)
  if (typeof sid !== 'number') return sid
  await db(c).batch(
    ['family_photos', 'family_entries', 'family_people', 'family_shrines']
      .map((table) => db(c).prepare(`DELETE FROM ${table} WHERE sid = ?`).bind(sid)),
  )
  return c.json({ status: 'success' })
})
