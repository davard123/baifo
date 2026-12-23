// 家族祠堂接口测试。会自己起一个 wrangler dev 和临时的本地 D1，不碰线上。
//   cd worker && node --test test/family.test.mjs
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const wrangler = path.join(root, 'node_modules/wrangler/bin/wrangler.js')
const state = mkdtempSync(path.join(os.tmpdir(), 'family-d1-'))
const PORT = 8797
const ORIGIN = 'https://fopusha.com'
const TABLES = ['family_shrines', 'family_people', 'family_photos', 'family_entries']
let server
let log = ''

const rnd = (n) => Buffer.from(crypto.getRandomValues(new Uint8Array(n))).toString('base64url')
const newShrine = () => ({ id: rnd(16), key: rnd(32), admin: rnd(32) })
// 和前端一样的加密：12 字节 IV + AES-GCM 密文
async function seal(s, text) {
  const key = await crypto.subtle.importKey('raw', Buffer.from(s.key, 'base64url'), 'AES-GCM', false, ['encrypt'])
  const iv = crypto.getRandomValues(new Uint8Array(12))
  return Buffer.concat([iv, Buffer.from(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, Buffer.from(text)))]).toString('base64url')
}
async function api(route, s, body = {}, { origin = ORIGIN, ip = '203.0.113.1', admin = true, raw, method = 'POST' } = {}) {
  const res = await fetch(`http://127.0.0.1:${PORT}/family/${route}`, {
    method,
    headers: {
      'content-type': 'application/json', 'cf-connecting-ip': ip,
      ...(origin ? { origin } : {}),
      ...(s ? { 'x-family-token': s.id, ...(admin && s.admin ? { 'x-family-admin-token': s.admin } : {}) } : {}),
    },
    ...(method === 'POST' ? { body: raw ?? JSON.stringify(body) } : {}),
  })
  return { ...(await res.json().catch(() => ({}))), status: res.status, headers: res.headers }
}
function dbFile() {
  const find = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? find(path.join(dir, e.name)) : e.name.endsWith('.sqlite') ? [path.join(dir, e.name)] : [])
  return find(state).find((f) => {
    const db = new DatabaseSync(f, { readOnly: true })
    try { return !!db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'family_shrines'").get() } finally { db.close() }
  })
}
function sql(query, ...args) {
  const db = new DatabaseSync(dbFile())
  try { return db.prepare(query).all(...args) } finally { db.close() }
}
const counts = () => Object.fromEntries(TABLES.map((t) => [t, sql(`SELECT COUNT(*) AS n FROM ${t}`)[0].n]))
let ipSeq = 1
async function create(people = 1) {
  const s = newShrine()
  s.pids = Array.from({ length: people }, () => rnd(12))
  const res = await api('create', s, {
    meta: await seal(s, '{"title":"测试祠堂"}'),
    people: await Promise.all(s.pids.map(async (pid) => ({ pid, data: await seal(s, '{"t":"先父 顾望舒测试 大人之位"}') }))),
  }, { ip: `198.51.100.${ipSeq++}` })
  assert.equal(res.status, 200, JSON.stringify(res))
  return s
}

before(async () => {
  const args = ['--persist-to', state]
  execFileSync(process.execPath, [wrangler, 'd1', 'migrations', 'apply', 'fopusha-family', '--local', ...args], { cwd: root, stdio: 'pipe', env: { ...process.env, CI: '1' } })
  server = spawn(process.execPath, [wrangler, 'dev', '--port', String(PORT), '--inspector-port', '0', '--var', 'ADMIN_KEY:local-test-admin-key-0001', ...args], { cwd: root, env: { ...process.env, CI: '1' } })
  server.stdout.on('data', (d) => { log += d })
  server.stderr.on('data', (d) => { log += d })
  for (let i = 0; i < 120; i += 1) {
    try { if ((await fetch(`http://127.0.0.1:${PORT}/`)).ok) return } catch { /* 还没起来 */ }
    await new Promise((r) => setTimeout(r, 500))
  }
  throw new Error(`wrangler dev 没起来：\n${log}`)
}, { timeout: 90_000 })
after(async () => {
  if (server) {
    const gone = new Promise((r) => server.once('exit', r))
    if (process.platform === 'win32') execFileSync('taskkill', ['/pid', String(server.pid), '/T', '/F'], { stdio: 'ignore' })
    else server.kill()
    await gone
  }
  rmSync(state, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
})

test('建、打开、放照片、上香、删除；删完一行不剩；库里和日志里没有明文、编号和口令', async () => {
  const s = await create(2)
  const photo = await seal(s, 'X'.repeat(200_000))
  assert.equal((await api('photo/save', s, { pid: s.pids[0], data: photo })).status, 200)
  assert.equal((await api('photo', s, { pid: s.pids[0] }, { admin: false })).data, photo)
  assert.equal((await api('entry', s, { eid: rnd(12), data: await seal(s, '{"n":"小妹测试","m":"爸我们都好"}') }, { admin: false })).status, 200)

  const relative = await api('open', s, {}, { admin: false })
  assert.equal(relative.admin, false)
  assert.equal(relative.people.length, 2)
  assert.deepEqual(relative.people.map((p) => p.photo).sort(), [false, true])
  assert.equal(relative.entries.length, 1)
  assert.equal((await api('open', s)).admin, true)
  assert.equal(relative.headers.get('cache-control'), 'no-store')

  const dump = TABLES.map((t) => JSON.stringify(sql(`SELECT * FROM ${t}`))).join('\n')
  const bytes = [dbFile(), `${dbFile()}-wal`].map((f) => { try { return readFileSync(f) } catch { return Buffer.alloc(0) } })
  for (const secret of ['顾望舒测试', '小妹测试', '爸我们都好', '测试祠堂', s.id, s.key, s.admin, '198.51.100.', '203.0.113.']) {
    assert.ok(!dump.includes(secret), `库里出现了 ${secret}`)
    for (const b of bytes) assert.ok(!b.includes(Buffer.from(secret)), `库文件里出现了 ${secret}`)
    if (![ '198.51.100.', '203.0.113.' ].includes(secret)) assert.ok(!log.includes(secret), `日志里出现了 ${secret}`)
  }

  assert.equal((await api('delete', s)).status, 200)
  assert.deepEqual(counts(), { family_shrines: 0, family_people: 0, family_photos: 0, family_entries: 0 })
  assert.equal((await api('open', s)).status, 404)
  assert.equal((await api('photo', s, { pid: s.pids[0] })).status, 404)
  assert.equal((await api('entry', s, { eid: rnd(12), data: await seal(s, '{}'.padEnd(30)) })).status, 404)
})

test('没有或拿错管理口令，什么都改不了', async () => {
  const s = await create()
  const eid = rnd(12)
  const data = await seal(s, '{"t":"改掉别人的牌位"}')
  await api('entry', s, { eid, data })
  const calls = [
    ['delete', {}], ['rotate', { next: rnd(16) }], ['meta/save', { meta: data }], ['person/save', { pid: s.pids[0], data }],
    ['person/remove', { pid: s.pids[0] }], ['photo/save', { pid: s.pids[0], data }], ['entry/remove', { eid }],
  ]
  for (const [route, body] of calls) {
    assert.equal((await api(route, s, body, { admin: false })).status, 403, route)
    assert.equal((await api(route, { ...s, admin: rnd(32) }, body)).status, 403, route)
  }
  const other = await create()
  assert.equal((await api('delete', { ...s, admin: other.admin })).status, 403)
  const now = await api('open', s)
  assert.deepEqual([now.people.length, now.entries.length], [1, 1])
  assert.equal((await api('entry/remove', s, { eid })).status, 200)
  assert.equal((await api('open', s)).entries.length, 0)
  await api('delete', s)
  assert.equal((await api('open', other)).status, 200, '删一个不影响另一个')
  await api('delete', other)
})

test('换新链接：旧的打不开，新的内容都在', async () => {
  const s = await create()
  await api('entry', s, { eid: rnd(12), data: await seal(s, '{"n":"大哥"}') })
  const next = { ...s, id: rnd(16) }
  assert.equal((await api('rotate', s, { next: next.id })).status, 200)
  assert.equal((await api('open', s)).status, 404)
  const res = await api('open', next)
  assert.deepEqual([res.admin, res.people.length, res.entries.length], [true, 1, 1])
  await api('delete', next)
})

test('格式不对、太大的都不收', async () => {
  const s = newShrine()
  const good = await seal(s, '{"title":"abc"}')
  const person = { pid: rnd(12), data: good }
  const bad = [
    {}, { meta: good }, { meta: good, people: [] }, { meta: good, people: 'x' }, { meta: good, people: [null] },
    { meta: '先父 明文 '.repeat(10), people: [person] }, { meta: good, people: [{ pid: "1' OR 1=1", data: good }] },
    { meta: good, people: [person, person] }, { meta: 'A'.repeat(601), people: [person] },
    { meta: good, people: [{ pid: rnd(12), data: 'A'.repeat(801) }] },
    { meta: good, people: Array.from({ length: 13 }, () => ({ pid: rnd(12), data: good })) },
  ]
  for (const body of bad) assert.equal((await api('create', s, body)).status, 400, JSON.stringify(body).slice(0, 80))
  for (const raw of ['', '{', '[]', '"x"', 'null']) assert.equal((await api('create', s, null, { raw })).status, 400, raw)
  assert.equal((await api('create', s, { meta: good, people: [person], pad: 'x'.repeat(30_000) })).status, 413)
  for (const id of ['', 'short', `${s.id}x`, "a' OR '1'='1' --aaaaaaa"]) assert.equal((await api('open', { id })).status, 400)
  assert.equal((await api('open', { ...s, admin: 'nope' })).status, 400)
  assert.equal(counts().family_shrines, 0)

  const real = await create()
  assert.equal((await api('photo/save', real, { pid: real.pids[0], data: 'A'.repeat(360_001) })).status, 413)
  assert.equal((await api('photo/save', real, { pid: real.pids[0], data: 'A'.repeat(500_000) })).status, 413)
  assert.equal((await api('photo/save', real, { pid: real.pids[0], data: 'A'.repeat(360_000) })).status, 200)
  assert.equal((await api('photo/save', real, { pid: rnd(12), data: good })).status, 404, '没有这一位就不存照片')
  assert.equal((await api('entry', real, { eid: rnd(12), data: 'A'.repeat(801) })).status, 400)
  assert.equal((await api('open', real, {}, { method: 'GET' })).status, 405)
  await api('delete', real)
})

test('别的网站调用不了', async () => {
  const s = await create()
  for (const origin of ['https://evil.example', 'null', 'https://fopusha.com.evil.example', 'http://fopusha.com']) {
    const res = await api('open', s, {}, { origin })
    assert.equal(res.status, 403, origin)
    assert.equal(res.headers.get('access-control-allow-origin'), null)
  }
  const pre = await fetch(`http://127.0.0.1:${PORT}/family/open`, { method: 'OPTIONS', headers: { origin: 'https://evil.example', 'access-control-request-method': 'POST' } })
  assert.equal(pre.status, 403)
  const ok = await api('open', s)
  assert.equal(ok.headers.get('access-control-allow-origin'), ORIGIN)
  // 原有接口的跨域设置没变
  assert.equal((await fetch(`http://127.0.0.1:${PORT}/`, { headers: { origin: 'https://a.example' } })).headers.get('access-control-allow-origin'), '*')
  await api('delete', s)
})

test('数量限制：最多 12 位、每天 200 条、一共 2000 条、每个 IP 每天建 10 个', async () => {
  const s = await create(12)
  const data = await seal(s, '{"n":"大哥","m":""}')
  assert.equal((await api('person/save', s, { pid: rnd(12), data })).code, 'people_full')
  assert.equal((await api('person/save', s, { pid: s.pids[0], data })).status, 200, '满了也能改已有的')

  const { sid } = sql('SELECT sid FROM family_shrines')[0]
  const fill = (n, at) => {
    const db = new DatabaseSync(dbFile())
    db.exec('PRAGMA busy_timeout = 5000; BEGIN')
    const ins = db.prepare('INSERT INTO family_entries VALUES (?, ?, ?, ?)')
    for (let i = 0; i < n; i += 1) ins.run(sid, rnd(12), data, at + i)
    db.exec('COMMIT')
    db.close()
  }
  fill(2000, Date.now() - 10 * 86_400_000)
  assert.equal((await api('entry', s, { eid: rnd(12), data })).status, 200)
  const res = await api('open', s)
  assert.deepEqual([res.total, res.entries.length], [2000, 100], '超过总数去掉最早的')
  fill(199, Date.now() - 3_600_000)
  assert.equal((await api('entry', s, { eid: rnd(12), data })).status, 429)
  await api('delete', s)

  const body = async () => { const x = newShrine(); return [x, { meta: await seal(x, '{"title":""}'), people: [{ pid: rnd(12), data: await seal(x, '{"t":"a"}') }] }] }
  const made = []
  for (let i = 0; i < 11; i += 1) {
    const [x, b] = await body()
    const r = await api('create', x, b, { ip: '192.0.2.77' })
    assert.equal(r.status, i < 10 ? 200 : 429, `第 ${i + 1} 个`)
    if (i < 10) made.push(x)
  }
  const [y, b] = await body()
  assert.equal((await api('create', y, b, { ip: '192.0.2.78' })).status, 200, '别人不受影响')
  for (const x of [...made, y]) assert.equal((await api('delete', x)).status, 200)
  assert.equal(counts().family_shrines, 0)
})

test('次数统计只有数字，要管理密钥才能看', async () => {
  assert.equal((await api('event', null, { name: 'family_share' })).status, 200)
  assert.equal((await api('event', null, { name: 'someone-name' })).status, 400)
  const stats = (key) => fetch(`http://127.0.0.1:${PORT}/family/stats`, { headers: key ? { 'x-admin-key': key } : {} })
  assert.equal((await stats()).status, 404)
  assert.equal((await stats('wrong')).status, 404)
  const data = await (await stats('local-test-admin-key-0001')).json()
  assert.deepEqual(data.days.map((d) => d.name).sort(), ['family_create', 'family_incense', 'family_open', 'family_share'])
  assert.ok(sql('SELECT * FROM family_rate').every((r) => /^[0-9a-f]{64}$/.test(r.bucket)))
})
