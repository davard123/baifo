// 家族祠堂浏览器测试：两个互不相干的浏览器（建祠堂的人、家里人）走一遍全程，并检查有没有泄漏。
// 自己起本地的 Worker、D1 和 Pages；浏览器里用的是 https://fopusha.com，请求全部转到本机，
// 这样来源校验、统计脚本、_headers 都和线上一样。统计上报只记下来检查，不会真的发出去。
//
//   npm run build && PLAYWRIGHT_MODULE=<playwright/index.mjs 的 file:// 地址> node scripts/test-family-browser.mjs [截图目录]
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync, spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'

const playwright = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const engine = (playwright.default ?? playwright)[process.env.BROWSER || 'chromium']
const frontend = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const worker = path.resolve(frontend, '../worker')
const wrangler = path.join(worker, 'node_modules/wrangler/bin/wrangler.js')
const shots = process.argv[2] || ''
if (shots) mkdirSync(shots, { recursive: true })
const state = mkdtempSync(path.join(os.tmpdir(), 'family-e2e-'))
const SITE = 'https://fopusha.com'
const PAGES = 'http://127.0.0.1:8798'
const VISITOR_IP = '203.0.113.9' // 线上由 Cloudflare 填
const BEACON = 'https://static.cloudflareinsights.com/beacon.min.js/test'

const env = { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false' }
const children = []
let log = ''
function run(cwd, args) {
  const child = spawn(process.execPath, [wrangler, ...args], { cwd, env })
  child.stdout.on('data', (d) => { log += d })
  child.stderr.on('data', (d) => { log += d })
  children.push(child)
}
async function up(url) {
  for (let i = 0; i < 160; i += 1) {
    try { if ((await fetch(url)).ok) return } catch { /* 还没起来 */ }
    await new Promise((r) => setTimeout(r, 500))
  }
  throw new Error(`${url} 没起来\n${log.slice(-3000)}`)
}
function rows() {
  const find = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? find(path.join(dir, e.name)) : e.name.endsWith('.sqlite') ? [path.join(dir, e.name)] : [])
  for (const file of find(path.join(state, 'v3', 'd1'))) {
    const db = new DatabaseSync(file, { readOnly: true })
    try {
      if (!db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'family_shrines'").get()) continue
      return Object.fromEntries(['family_shrines', 'family_people', 'family_photos', 'family_entries', 'family_rate', 'family_stats']
        .map((t) => [t, db.prepare(`SELECT * FROM ${t}`).all()]))
    } finally { db.close() }
  }
}

// 编出来的名字。「范」「后」「余」在简转繁时最容易被改错，正好用来检查姓名不被改动
const FATHER = '范后山'
const MOTHER = '余秋云'
const NAMES = [FATHER, '范后水', MOTHER, '小妹阿禾', '大哥阿川', '爸，我们都好', '范家祠堂']
const secrets = new Set()
const requests = [] // { who, page, url, body, headers }
const problems = []
const passed = []
const ok = (name) => { passed.push(name); console.log(`  ✓ ${name}`) }

// 只放过故意塞进去的那两段脚本；祠堂页自己要是违反了规则，算失败
const injected = (t) => /Content.Security.Policy/i.test(t) && (t.includes('cloudflareinsights') || /inline script|its hash, its nonce/i.test(t))
async function person(browser, who, { width = 375, height = 812, locale = 'zh-CN', blockStorage = false, ua } = {}) {
  const context = await browser.newContext({
    viewport: { width, height }, locale, acceptDownloads: true, ...(ua ? { userAgent: ua } : {}),
  })
  context.on('request', (r) => requests.push({ req: r, who, page: r.frame().url(), url: r.url(), body: r.postData() || '', headers: r.headers() }))
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url())
    if (!/^http/.test(url.protocol)) return route.continue() // blob: 图片，WebKit 会送到这里
    if (url.origin === SITE) {
      // 用 Node 去取，不用 route.fetch：后者在 WebKit 里会报 Invalid URL
      const req = route.request()
      const headers = { ...await req.allHeaders(), 'cf-connecting-ip': VISITOR_IP }
      for (const k of Object.keys(headers)) if (k.startsWith(':') || /^(host|connection|content-length|accept-encoding)$/i.test(k)) delete headers[k]
      const got = await fetch(PAGES + url.pathname + url.search, {
        method: req.method(), headers, body: req.postDataBuffer() ?? undefined, redirect: 'manual',
      })
      const out = Object.fromEntries(got.headers)
      delete out['content-encoding']; delete out['content-length']; delete out['transfer-encoding']
      let body = Buffer.from(await got.arrayBuffer())
      // 线上 Cloudflare 会自动往网页里塞统计脚本：照样塞一个，看祠堂页的规则能不能拦住
      if (/\/jia\/$/.test(url.pathname) && got.ok) {
        body = body.toString('utf8').replace('</body>', `<script defer src="${BEACON}"></script><script>window.__injected = 1</script></body>`)
      }
      return route.fulfill({ status: got.status, headers: out, body })
    }
    if (url.hostname === 'www.googletagmanager.com') return route.continue()
    return route.fulfill({ status: 204, body: '' })
  })
  if (blockStorage) {
    await context.addInitScript(() => {
      for (const name of ['localStorage', 'sessionStorage']) {
        Object.defineProperty(window, name, { get() { throw new DOMException('blocked', 'SecurityError') } })
      }
    })
  }
  const page = await context.newPage()
  page.on('pageerror', (e) => problems.push(`${who}: ${e.message}`))
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|status of 40[34]/.test(m.text()) && !injected(m.text())) problems.push(`${who} console: ${m.text()}`) })
  page.on('dialog', (d) => d.accept())
  return page
}
const shot = (page, name, opts = {}) => (shots ? page.screenshot({ path: path.join(shots, `${name}.png`), fullPage: true, ...opts }) : null)
const noOverflow = async (page, label) => {
  const [scroll, client] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth])
  assert.ok(scroll <= client, `${label}: 页面左右溢出 ${scroll} > ${client}`)
}
// 牌位出来，照片也真的显示出来，才算打开了
const jia = (page) => ({ waitFor: async () => {
  await page.locator('.jia-tablets').waitFor()
  await page.waitForFunction(() => { const i = document.querySelector('.ft-photo img'); return i && i.complete && i.naturalWidth > 0 })
} })

let browser
try {
  execFileSync(process.execPath, [wrangler, 'd1', 'migrations', 'apply', 'fopusha-family', '--local', '--persist-to', state], { cwd: worker, stdio: 'pipe', env })
  run(worker, ['dev', '--port', '8799', '--inspector-port', '0', '--persist-to', state])
  await up('http://127.0.0.1:8799/')
  run(frontend, ['pages', 'dev', 'dist', '--port', '8798', '--inspector-port', '0', '--persist-to', path.join(state, 'pages')])
  await up(`${PAGES}/jia/`)
  browser = await engine.launch(process.env.BROWSER_PATH ? { executablePath: process.env.BROWSER_PATH } : {})

  // ── 建祠堂的人 ──
  const creator = await person(browser, 'creator')
  if (engine.name() === 'chromium') await creator.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await creator.goto(`${SITE}/ancestors/`)
  assert.equal(await creator.locator('.fs').count(), 0, '没有先人时不出现「和家人共用」')
  // 画一张占位头像，不用真人照片
  const portrait = Buffer.from((await creator.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 1500; c.height = 2000
    const g = c.getContext('2d'); g.fillStyle = '#b9ad98'; g.fillRect(0, 0, 1500, 2000)
    g.fillStyle = '#6d6252'; g.beginPath(); g.arc(750, 760, 330, 0, 7); g.fill()
    g.beginPath(); g.ellipse(750, 1840, 640, 680, 0, 0, 7); g.fill()
    return c.toDataURL('image/png').split(',')[1]
  })), 'base64')
  // 一张很难压缩的大图，看能不能压到 250KB 以内
  const noisy = Buffer.from((await creator.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 2400; c.height = 1800
    const g = c.getContext('2d'); const d = g.createImageData(2400, 1800)
    for (let i = 0; i < d.data.length; i += 1) d.data[i] = i % 4 === 3 ? 255 : Math.random() * 255
    g.putImageData(d, 0, 0)
    return c.toDataURL('image/jpeg', 0.95).split(',')[1]
  })), 'base64')
  async function add(rel, name, photo) {
    await creator.locator('.add-btn--big, .add-card').first().click()
    await creator.locator('.rel-chip', { hasText: rel }).first().click()
    await creator.locator('.editor-fields .name-input').fill(name)
    if (photo) await creator.locator('.photo-slot input').setInputFiles({ name: 'p.png', mimeType: 'image/png', buffer: portrait })
    await creator.locator('.dialog-actions .add-btn').click()
    await creator.locator('.setup-dialog').waitFor({ state: 'detached' })
  }
  await add('父亲', FATHER, true)
  await add('母亲', MOTHER, false)
  await add('外公', '不放进去的人', false)
  await shot(creator, '01-我的先人-手机')
  await creator.locator('.fs-btn', { hasText: '和家人共用' }).click()
  assert.equal(await creator.locator('.fs-dialog .fs-pick input:checked').count(), 0, '默认一个都不勾')
  assert.ok(await creator.locator('.fs-dialog .fs-actions .fs-btn--main').isDisabled())
  for (const name of [FATHER, MOTHER]) await creator.locator('.fs-pick', { hasText: name }).click()
  await creator.locator('#fs-title').fill('范家祠堂')
  await shot(creator, '02-确认要放谁-手机', { fullPage: false })
  await creator.locator('.fs-notice').scrollIntoViewIfNeeded()
  await shot(creator, '03-建之前说清楚-手机', { fullPage: false })
  assert.equal(requests.filter((r) => r.url.includes('/api/family')).length, 0)
  ok('点确认之前，一个字都没有上传')

  await creator.locator('.fs-actions .fs-btn--main').click()
  await creator.waitForURL(/\/jia\/#j/)
  await jia(creator).waitFor()
  const familyUrl = creator.url()
  const saved = await creator.evaluate(() => JSON.parse(localStorage.getItem('fopusha.family.v1'))[0])
  for (const s of [saved.id, saved.key, saved.admin]) secrets.add(s)
  assert.match(new URL(familyUrl).hash, /^#j[\w-]{65}z$/)
  assert.ok(!familyUrl.includes(saved.admin))
  await creator.locator('.ft-photo img').waitFor()
  assert.equal(await creator.locator('.ft').count(), 2, '只有勾选的两位')
  await noOverflow(creator, '建祠堂的人 375')
  assert.equal(await creator.evaluate(() => window.__injected), undefined, '塞进来的脚本不许运行')
  assert.equal(await creator.evaluate(() => typeof window.gtag), 'undefined')
  assert.equal(await creator.title(), '家族祠堂 - fopusha.com')
  assert.match(await creator.locator('meta[name=robots]').getAttribute('content'), /noindex/)
  const head = await fetch(`${PAGES}/jia/`)
  assert.equal(head.headers.get('referrer-policy'), 'no-referrer')
  assert.match(head.headers.get('x-robots-tag'), /noindex/)
  assert.equal((await fetch(`${PAGES}/zh-hant/jia/`)).headers.get('referrer-policy'), 'no-referrer')
  await shot(creator, '04-祠堂-建的人-手机')
  ok('建好祠堂，只放进勾选的两位，地址栏是给家人的链接')

  await creator.locator('.jia-btn', { hasText: '复制链接' }).click()
  await creator.locator('.jia-note', { hasText: '复制好了' }).waitFor()
  if (engine.name() === 'chromium') assert.ok((await creator.evaluate(() => navigator.clipboard.readText())).endsWith(familyUrl))
  await creator.locator('.jia-btn', { hasText: '做一张邀请图' }).click()
  await creator.locator('.jia-invite img').waitFor()
  const cardSrc = () => creator.locator('.jia-invite img').getAttribute('src')
  const plain = await cardSrc()
  await shot(creator, '05-邀请图默认不写名字', { fullPage: false })
  if (shots) await creator.locator('.jia-invite img').screenshot({ path: path.join(shots, '05b-邀请图.png') })
  await creator.locator('.jia-check input').check()
  await creator.waitForFunction((old) => document.querySelector('.jia-invite img').src !== old, plain)
  if (shots) await creator.locator('.jia-invite img').screenshot({ path: path.join(shots, '05c-邀请图-勾选写名字.png') })
  ok('复制链接、邀请图；勾选以后图上才有名字')

  // ── 家里人，另一台设备 ──
  const sister = await person(browser, 'sister', { width: 1280, height: 900 })
  await sister.goto(familyUrl)
  await jia(sister).waitFor()
  assert.deepEqual((await sister.locator('.ft-panel').allInnerTexts()).map((t) => t.trim()), [`先父 ${FATHER} 大人之位`, `先母 ${MOTHER} 大人之位`])
  await sister.locator('.ft-photo img').waitFor()
  assert.equal(await sister.locator('.jia-manage').count(), 0, '家里人看不到管理')
  await sister.locator('.jia-offer .jia-btn').click()
  await sister.locator('.jia-entries li', { hasText: '一位家人 今天上了一炷香' }).waitFor()
  ok('家里人点开就能看，不填名字一下就能上香')
  await sister.locator('.jia-fields input').nth(0).fill('小妹阿禾')
  await sister.locator('.jia-fields input').nth(1).fill('爸，我们都好')
  await sister.locator('.jia-offer .jia-btn').click()
  await sister.locator('.jia-entries li', { hasText: '小妹阿禾 今天上了一炷香' }).waitFor()
  await noOverflow(sister, '家里人 1280')
  await shot(sister, '06-祠堂-家里人-电脑')

  await creator.reload()
  await creator.locator('.jia-entries li', { hasText: '小妹阿禾 今天上了一炷香' }).waitFor()
  assert.ok(await creator.locator('.jia-said', { hasText: '爸，我们都好' }).isVisible())
  await creator.locator('.jia-fields input').nth(0).fill('大哥阿川')
  await creator.locator('.jia-offer .jia-btn').click()
  await creator.locator('.jia-entries li', { hasText: '大哥阿川' }).waitFor()
  await shot(creator, '07-上香记录-手机')
  await sister.reload()
  await sister.locator('.jia-entries li', { hasText: '大哥阿川 今天上了一炷香' }).waitFor()
  ok('两边都看得到对方上的香')

  // ── 日历提醒：日历常会同步到别的公司，里面不能有钥匙和名字 ──
  await creator.locator('.fc-btn', { hasText: '提醒我' }).click()
  const [ics] = await Promise.all([
    creator.waitForEvent('download'),
    creator.locator('.fc-btn', { hasText: '加到手机日历' }).click(),
  ])
  const icsText = readFileSync(await ics.path(), 'utf8')
  assert.match(icsText, /除夕/)
  const flat = icsText.replace(/\r?\n[ \t]/g, '')
  for (const s of [...NAMES, ...secrets]) assert.ok(!flat.includes(s), `日历里有 ${s}`)
  ok('提醒能加进日历，里面没有钥匙和名字')

  // ── 繁体 ──
  const uncle = await person(browser, 'uncle', { locale: 'zh-TW', ua: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36' })
  await uncle.goto(familyUrl)
  await uncle.waitForURL(/\/zh-hant\/jia\/#j/)
  await jia(uncle).waitFor()
  await uncle.locator('.jia-offer h2', { hasText: '上一炷香' }).waitFor()
  await uncle.locator('h2', { hasText: '誰來過' }).waitFor()
  assert.equal((await uncle.locator('.ft-panel').first().innerText()).trim(), `先父 ${FATHER} 大人之位`, '姓名不许被转成繁体')
  assert.equal(await uncle.locator('.jia-hall h1').innerText(), '范家祠堂')
  assert.ok(await uncle.locator('.jia-entries', { hasText: '小妹阿禾' }).isVisible())
  await noOverflow(uncle, '繁体 375')
  await shot(uncle, '08-祠堂-繁体-手机')
  const hansHref = await uncle.locator('.script-switch a').getAttribute('href')
  assert.equal(hansHref, `/jia/${new URL(familyUrl).hash}`)
  await uncle.locator('.script-switch a').click()
  await uncle.waitForURL(/fopusha\.com\/jia\/#j/)
  await jia(uncle).waitFor()
  ok('繁体自动切换，姓名原样不动，切换简繁不丢链接')

  // ── 本机存储被禁 ──
  const blocked = await person(browser, 'blocked', { blockStorage: true })
  await blocked.goto(familyUrl)
  await jia(blocked).waitFor()
  await blocked.locator('.jia-offer .jia-btn').click()
  await blocked.locator('.jia-note', { hasText: '香上好了' }).waitFor()
  const manageUrl = `${SITE}/jia/#g${saved.id}${saved.key}${saved.admin}z`
  await blocked.goto('about:blank')
  await blocked.goto(manageUrl)
  await blocked.locator('.jia-manage').waitFor()
  ok('浏览器不让存东西也能打开、上香、用管理链接管理')

  // ── 链接出问题 ──
  const lost = await person(browser, 'lost')
  await lost.goto(`${SITE}/jia/`)
  await lost.locator('h1', { hasText: '链接好像少了一截' }).waitFor()
  await shot(lost, '09-链接少了一截-手机')
  await lost.goto('about:blank')
  await lost.goto(familyUrl.slice(0, -20))
  await lost.locator('h1', { hasText: '链接好像少了一截' }).waitFor()
  const moved = await fetch(familyUrl.replace(SITE, PAGES).replace('#', '%23'), { redirect: 'manual' })
  assert.equal(moved.status, 302)
  await lost.goto('about:blank')
  await lost.goto(new URL(moved.headers.get('location'), SITE).href)
  await jia(lost).waitFor()
  assert.equal(lost.url(), familyUrl)
  await lost.goto(`${SITE}/jia/`)
  await lost.locator('.jia-btn', { hasText: '进入我们家的祠堂' }).click()
  await jia(lost).waitFor()
  ok('链接被截断有说明；# 被改成 %23 能自动修好；打开过的设备可以直接回去')

  // ── 管理 ──
  const tablet = await person(browser, 'creator2', { width: 768, height: 1024 })
  await tablet.goto(manageUrl)
  await tablet.waitForURL(/\/jia\/#j/)
  await tablet.locator('.jia-manage summary').click()
  ok('管理链接换设备能用，打开后地址栏换成普通链接')
  await tablet.locator('.jia-entries li', { hasText: '小妹阿禾' }).locator('.jia-link').click()
  await tablet.locator('.jia-entries li', { hasText: '小妹阿禾' }).waitFor({ state: 'detached' })
  await tablet.locator('.jia-people li', { hasText: MOTHER }).locator('.jia-link', { hasText: '修改' }).click()
  await tablet.locator('#jia-edit-text').fill(`慈母 ${MOTHER} 之位`)
  await tablet.locator('.jia-edit input[type=file]').setInputFiles({ name: 'p.png', mimeType: 'image/png', buffer: portrait })
  await shot(tablet, '10-管理祠堂-平板')
  await tablet.locator('.jia-edit input[type=file]').setInputFiles({ name: 'big.jpg', mimeType: 'image/jpeg', buffer: noisy })
  await tablet.locator('.jia-edit .jia-btn--main').click()
  await tablet.locator('.jia-toast', { hasText: '改好了' }).waitFor()
  await sister.reload()
  await sister.locator('.ft-panel', { hasText: `慈母 ${MOTHER} 之位` }).waitFor()
  await sister.waitForFunction(() => document.querySelectorAll('.ft-photo img').length === 2)
  const sizes = rows().family_photos.map((r) => r.data.length)
  assert.ok(sizes.length === 2 && Math.max(...sizes) < 342_000, `照片没压下来：${sizes}`)
  console.log(`    ${Math.round(noisy.length / 1024)}KB 的大图压成密文 ${Math.round(Math.max(...sizes) / 1024)}KB`)
  await tablet.locator('.jia-people li', { hasText: MOTHER }).locator('.jia-link', { hasText: '撤下' }).click()
  await tablet.locator('.jia-toast', { hasText: '已经撤下' }).waitFor()
  assert.equal(await tablet.locator('.ft').count(), 1)
  ok('删记录、改牌位、换照片、撤下，家里人都能看到变化')

  const db = rows()
  const dump = JSON.stringify(db)
  for (const s of [...NAMES, '不放进去的人', ...secrets]) assert.ok(!dump.includes(s), `库里有 ${s}`)
  assert.equal(db.family_photos.length, 1)
  ok('数据库里只有密文，没有编号、钥匙、管理口令的原文')

  await tablet.locator('.jia-btn', { hasText: '换一个新链接' }).click()
  await tablet.locator('.jia-toast', { hasText: '换好了' }).waitFor()
  const newUrl = tablet.url()
  assert.notEqual(newUrl, familyUrl)
  secrets.add(new URL(newUrl).hash.slice(2, 24))
  await sister.reload()
  await sister.locator('h1', { hasText: '这个祠堂打不开了' }).waitFor()
  await sister.goto('about:blank')
  await sister.goto(newUrl)
  await jia(sister).waitFor()
  assert.ok(await sister.locator('.jia-entries', { hasText: '大哥阿川' }).isVisible())
  ok('换新链接：旧的打不开，新的都在')

  await tablet.locator('.jia-btn--del').click()
  await tablet.locator('h1', { hasText: '祠堂已经删掉了' }).waitFor()
  await sister.reload()
  await sister.locator('h1', { hasText: '这个祠堂打不开了' }).waitFor()
  await shot(sister, '11-删掉以后家里人看到的-电脑')
  const left = rows()
  for (const t of ['family_shrines', 'family_people', 'family_photos', 'family_entries']) assert.equal(left[t].length, 0, t)
  assert.equal(await creator.evaluate(() => JSON.parse(localStorage.getItem('ancestor_my_list')).length), 3)
  ok('删掉以后库里一行不剩，旧链接有说明，本机的先人还在')

  // ── 离开祠堂去别的页面 ──
  await creator.locator('.jia-top a').click()
  await creator.waitForURL(`${SITE}/ancestors/`)
  assert.equal(await creator.evaluate(() => document.referrer), '')
  // 原来只存本机的用法照旧：修改、移除
  await creator.locator('.mini-btn', { hasText: '修改' }).first().click()
  await creator.locator('.editor-fields .name-input').fill('范后水')
  await creator.locator('.dialog-actions .add-btn').click()
  await creator.locator('.setup-dialog').waitFor({ state: 'detached' })
  await creator.locator('.mini-btn--del').last().click()
  await creator.waitForFunction(() => JSON.parse(localStorage.getItem('ancestor_my_list')).length === 2)
  const kept = await creator.evaluate(() => JSON.stringify({ ...localStorage }))
  assert.ok(kept.includes('范后水') && !kept.includes('不放进去的人'))
  ok('「我的先人」原来的修改、移除照常')
  await creator.waitForTimeout(6000) // 等统计脚本真的加载并上报
  await creator.goto('about:blank')

  // ── 泄漏检查 ──
  const forms = (s) => [s, encodeURIComponent(s), JSON.stringify(s).slice(1, -1)]
  const isApi = (r) => r.url.startsWith(`${SITE}/api/family/`)
  const ids = [...secrets]
  for (const r of requests) {
    const headers = JSON.stringify(r.headers)
    // 接口：编号和管理口令本来就要在请求头（换链接时在内容）里交给它；网址里不许有，钥匙和名字哪里都不许有
    if (isApi(r)) {
      for (const s of [...NAMES, ...ids]) assert.ok(!r.url.includes(s) && !r.url.includes(encodeURIComponent(s)), `接口网址里有 ${s}`)
      for (const s of [...NAMES, saved.key]) for (const f of forms(s)) assert.ok(!`${r.body}\n${headers}`.includes(f), `发给接口的内容里有 ${s}`)
      continue
    }
    const all = `${r.url}\n${r.body}\n${headers}`
    // 主页面导航请求在这里会带上 #（浏览器内部的地址），真正发出去的不带
    const text = r.url.startsWith(`${SITE}/`) && !r.body ? all.replace(/#[jg][\w-]+/, '') : all
    for (const s of [...NAMES, ...ids]) for (const f of forms(s)) assert.ok(!text.includes(f), `${r.who} 的请求里有 ${s}：${r.url.slice(0, 150)}`)
  }
  // 被页面规则拦下、没有发出去的不算；但要确认塞进来的统计脚本每次都是被拦下的
  const stopped = (r) => /csp/i.test(r.req.failure()?.errorText || '')
  const beacons = requests.filter((r) => r.url === BEACON)
  assert.ok(beacons.every(stopped) && (beacons.length || engine.name() !== 'chromium'), '塞进来的统计脚本要被拦下')
  // 祠堂页发出的请求从不带来源地址。带着来源的是上一页离开时补发的统计（Firefox 会算到新页面头上），内容上面已经查过
  const fromElsewhere = (r) => r.headers.referer === `${SITE}/` && /google/.test(r.url)
  const onJia = requests.filter((r) => /\/jia\//.test(r.page) && !stopped(r) && !fromElsewhere(r))
  assert.deepEqual([...new Set(onJia.map((r) => new URL(r.url)).filter((u) => /^http/.test(u.protocol)).map((u) => u.origin))], [SITE], '祠堂页只连本站')
  const ga = requests.filter((r) => /google/.test(r.url))
  assert.ok(ga.some((r) => r.url.includes('gtag/js')), '别的页面统计照常')
  const hits = ga.filter((r) => /collect/.test(r.url))
  console.log(`    查了 ${requests.length} 个请求，其中接口 ${requests.filter(isApi).length} 个、统计上报 ${hits.length} 个`)
  for (const h of hits) assert.ok(!/jia/.test(decodeURIComponent(h.url) + h.body), '统计里出现了祠堂网址')
  if (hits.length) assert.ok(hits.some((h) => (h.url + h.body).includes('family_create')), 'family_create 上报了')
  // 本机日志会打出网址；故意测 %23 的那一次网址里本来就有，去掉再查
  const serverLog = log.replace(/\/jia\/%23\S+/g, '')
  for (const s of [...NAMES, ...ids]) assert.ok(!serverLog.includes(s), `服务器日志里有 ${s}`)
  ok('接口以外没有任何请求带编号、钥匙或名字；祠堂页没有外部脚本；日志干净')
  // 限频要认得出不同的访客：Pages 那一层转过来的 IP 要真的用上，不能全都落在「没有 IP」那个桶里
  const day = new Date().toISOString().slice(0, 10)
  const hash = (ip) => createHash('sha256').update(['family', 'fopusha-family', day, 'create', ip].join('|')).digest('hex')
  const buckets = left.family_rate.map((r) => r.bucket)
  if (!buckets.includes(hash(VISITOR_IP))) problems.push('限频没有拿到访客 IP')
  const stats = Object.fromEntries(left.family_stats.map((r) => [r.name, r.n]))
  console.log('    次数：', stats)
  assert.deepEqual(Object.keys(stats).sort(), ['family_create', 'family_incense', 'family_open', 'family_share'])
  // 自动换繁体时旧页面加载到一半就被换掉，WebKit 会报这一句；全站都这样，跟祠堂无关
  assert.deepEqual(problems.filter((p) => !(engine.name() === 'webkit' && p === 'uncle console: [route-navigation] Navigation failed.')), [])
  console.log(`\nPASS ${passed.length} 项`)
} catch (err) {
  console.error(log.slice(-1500), '\n', problems)
  throw err
} finally {
  await browser?.close()
  for (const child of children) {
    if (process.platform === 'win32') { try { execFileSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' }) } catch { /* 已经退了 */ } } else child.kill()
  }
  await new Promise((r) => setTimeout(r, 800))
  rmSync(state, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
}
