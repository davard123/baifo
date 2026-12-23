import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { handleUnsubscribe, runDailyReminders } from './reminders'
import { family, type FamilyBindings } from './family'

type Bindings = FamilyBindings & {
  SUPABASE_URL: string
  SUPABASE_SERVICE_KEY: string
  RESEND_API_KEY: string
  RESEND_FROM?: string
  WALL: D1Database
  ADMIN_KEY?: string
}

const ADMIN_EMAIL = 'lodaviddai@gmail.com'
const SITE_NAME = '礼佛祈愿'
const SITE_URL = 'https://www.fopusha.com'
const GOLD = '#c8a96e'

const app = new Hono<{ Bindings: Bindings }>()

const openCors = cors({
  origin: '*',
  allowMethods: ['GET', 'POST', 'OPTIONS'],
  allowHeaders: ['*'],
})
// 家族祠堂只许本站页面调用，自己管来源，不套这条
app.use('*', (c, next) => (c.req.path.startsWith('/family/') ? next() : openCors(c, next)))

app.route('/family', family)

// ---- Supabase PostgREST helpers ---------------------------------------------

function sb(env: Bindings, path: string, init?: RequestInit) {
  const headers: Record<string, string> = {
    apikey: env.SUPABASE_SERVICE_KEY,
    Authorization: `Bearer ${env.SUPABASE_SERVICE_KEY}`,
    'Content-Type': 'application/json',
    ...(init?.headers as Record<string, string> | undefined),
  }
  return fetch(`${env.SUPABASE_URL}/rest/v1/${path}`, { ...init, headers })
}

// ---- Resend email helper -----------------------------------------------------

async function sendEmail(env: Bindings, opts: {
  to: string | string[]
  subject: string
  html: string
}): Promise<void> {
  const from = env.RESEND_FROM ?? 'onboarding@resend.dev'
  await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json; charset=utf-8',
    },
    body: JSON.stringify({
      from,
      to: opts.to,
      subject: opts.subject,
      html: opts.html,
    }),
  })
}

// ---- Email templates ---------------------------------------------------------

function emailWrapper(content: string): string {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
</head>
<body style="margin:0;padding:0;background:#f5f0eb;font-family:'Helvetica Neue',Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f5f0eb;padding:32px 0;">
  <tr><td align="center">
    <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#fff;border-radius:4px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,.06);">
      <!-- Header -->
      <tr>
        <td style="background:#1a1a1a;padding:28px 40px;text-align:center;">
          <p style="margin:0;color:${GOLD};font-size:13px;letter-spacing:.3em;text-transform:uppercase;font-weight:500;">
            ${SITE_NAME}
          </p>
          <p style="margin:4px 0 0;color:#888;font-size:11px;letter-spacing:.15em;">
            fopusha.com
          </p>
        </td>
      </tr>
      <!-- Body -->
      <tr>
        <td style="padding:40px;">
          ${content}
        </td>
      </tr>
      <!-- Footer -->
      <tr>
        <td style="background:#faf8f5;padding:20px 40px;text-align:center;border-top:1px solid #ede8e0;">
          <p style="margin:0;color:#999;font-size:11px;line-height:1.6;">
            此邮件由 <a href="${SITE_URL}" style="color:${GOLD};text-decoration:none;">${SITE_URL}</a> 自动发送，请勿直接回复。
          </p>
        </td>
      </tr>
    </table>
  </td></tr>
</table>
</body>
</html>`
}

function divider(): string {
  return `<hr style="border:none;border-top:1px solid #ede8e0;margin:24px 0;" />`
}

function badge(text: string): string {
  return `<span style="display:inline-block;background:#faf8f5;border:1px solid #ede8e0;color:#666;font-size:11px;letter-spacing:.12em;padding:3px 10px;border-radius:2px;text-transform:uppercase;">${text}</span>`
}

function blockquote(text: string): string {
  return `<table cellpadding="0" cellspacing="0" style="margin:16px 0;width:100%;">
    <tr>
      <td style="width:3px;background:${GOLD};border-radius:2px;">&nbsp;</td>
      <td style="padding:12px 16px;color:#555;font-size:15px;line-height:1.7;">${text}</td>
    </tr>
  </table>`
}

// ── 用户收到的祈愿确认 ────────────────────────────────────────────────────────
function wishConfirmationHtml(username: string, buddha: string, wish: string): string {
  return emailWrapper(`
    <p style="margin:0 0 4px;color:#999;font-size:12px;letter-spacing:.2em;text-transform:uppercase;">祈愿确认</p>
    <h1 style="margin:0 0 24px;font-size:22px;font-weight:400;color:#1a1a1a;letter-spacing:.05em;">您的祈愿已提交</h1>
    <p style="margin:0 0 16px;color:#444;font-size:15px;line-height:1.8;">
      ${username} 您好，
    </p>
    <p style="margin:0 0 8px;color:#666;font-size:14px;">您向 ${badge(buddha || '诸佛菩萨')} 的祈愿已成功记录：</p>
    ${blockquote(wish)}
    ${divider()}
    <p style="margin:0 0 16px;color:#666;font-size:14px;line-height:1.8;">
      诚心祈愿，功德回向。愿您所求蒙佛菩萨加持，心想事成，平安吉祥。
    </p>
    <p style="margin:24px 0 0;text-align:center;">
      <a href="${SITE_URL}" style="display:inline-block;background:#1a1a1a;color:#fff;text-decoration:none;font-size:12px;letter-spacing:.2em;padding:12px 32px;text-transform:uppercase;">
        返回礼佛祈愿
      </a>
    </p>
  `)
}

// ── 用户收到的祭祖确认 ────────────────────────────────────────────────────────
function ancestorConfirmationHtml(username: string, ancestorName: string, relationship: string, wish: string): string {
  return emailWrapper(`
    <p style="margin:0 0 4px;color:#999;font-size:12px;letter-spacing:.2em;text-transform:uppercase;">祭祖确认</p>
    <h1 style="margin:0 0 24px;font-size:22px;font-weight:400;color:#1a1a1a;letter-spacing:.05em;">您的祭祖祈愿已提交</h1>
    <p style="margin:0 0 16px;color:#444;font-size:15px;line-height:1.8;">
      ${username} 您好，
    </p>
    <p style="margin:0 0 8px;color:#666;font-size:14px;">
      您为 ${badge(ancestorName || '先人')}（${relationship}）的追思已成功记录：
    </p>
    ${blockquote(wish)}
    ${divider()}
    <p style="margin:0 0 16px;color:#666;font-size:14px;line-height:1.8;">
      慎终追远，思亲之情长存。愿先人在极乐世界安享清净，福泽庇护后代子孙。
    </p>
    <p style="margin:24px 0 0;text-align:center;">
      <a href="${SITE_URL}/ancestors" style="display:inline-block;background:#1a1a1a;color:#fff;text-decoration:none;font-size:12px;letter-spacing:.2em;padding:12px 32px;text-transform:uppercase;">
        返回拜祭先人
      </a>
    </p>
  `)
}

// ── 管理员收到的联系留言通知 ──────────────────────────────────────────────────
function adminContactHtml(name: string, email: string, message: string): string {
  const now = new Date().toLocaleString('zh-CN', { timeZone: 'America/Los_Angeles', hour12: false })
  return emailWrapper(`
    <p style="margin:0 0 4px;color:#999;font-size:12px;letter-spacing:.2em;text-transform:uppercase;">新留言</p>
    <h1 style="margin:0 0 24px;font-size:22px;font-weight:400;color:#1a1a1a;">来自 ${name} 的留言</h1>
    <table cellpadding="0" cellspacing="0" style="width:100%;background:#faf8f5;border:1px solid #ede8e0;border-radius:3px;margin-bottom:24px;">
      <tr>
        <td style="padding:12px 20px;border-bottom:1px solid #ede8e0;">
          <span style="color:#999;font-size:12px;letter-spacing:.1em;text-transform:uppercase;margin-right:12px;">姓名</span>
          <span style="color:#333;font-size:14px;">${name}</span>
        </td>
      </tr>
      <tr>
        <td style="padding:12px 20px;border-bottom:1px solid #ede8e0;">
          <span style="color:#999;font-size:12px;letter-spacing:.1em;text-transform:uppercase;margin-right:12px;">邮箱</span>
          <a href="mailto:${email}" style="color:${GOLD};font-size:14px;text-decoration:none;">${email}</a>
        </td>
      </tr>
      <tr>
        <td style="padding:12px 20px;">
          <span style="color:#999;font-size:12px;letter-spacing:.1em;text-transform:uppercase;margin-right:12px;">时间</span>
          <span style="color:#333;font-size:14px;">${now}（LA）</span>
        </td>
      </tr>
    </table>
    <p style="margin:0 0 8px;color:#666;font-size:13px;letter-spacing:.1em;text-transform:uppercase;">留言内容</p>
    ${blockquote(message)}
    <p style="margin:24px 0 0;text-align:center;">
      <a href="mailto:${email}?subject=Re: 您好 ${name}" style="display:inline-block;background:#1a1a1a;color:#fff;text-decoration:none;font-size:12px;letter-spacing:.2em;padding:12px 32px;text-transform:uppercase;">
        回复 ${name}
      </a>
    </p>
  `)
}

// ── 用户收到的留言自动回复 ────────────────────────────────────────────────────
function contactAutoReplyHtml(name: string, message: string): string {
  return emailWrapper(`
    <p style="margin:0 0 4px;color:#999;font-size:12px;letter-spacing:.2em;text-transform:uppercase;">已收到您的留言</p>
    <h1 style="margin:0 0 24px;font-size:22px;font-weight:400;color:#1a1a1a;">感谢您联系我们</h1>
    <p style="margin:0 0 16px;color:#444;font-size:15px;line-height:1.8;">${name} 您好，</p>
    <p style="margin:0 0 16px;color:#666;font-size:14px;line-height:1.8;">
      我们已收到您的留言，通常会在 1–2 个工作日内回复。您的留言如下：
    </p>
    ${blockquote(message)}
    ${divider()}
    <p style="margin:0;color:#666;font-size:14px;line-height:1.8;">
      如有紧急事项，可直接发邮件至
      <a href="mailto:${ADMIN_EMAIL}" style="color:${GOLD};text-decoration:none;">${ADMIN_EMAIL}</a>。
    </p>
    <p style="margin:24px 0 0;text-align:center;">
      <a href="${SITE_URL}" style="display:inline-block;background:#1a1a1a;color:#fff;text-decoration:none;font-size:12px;letter-spacing:.2em;padding:12px 32px;text-transform:uppercase;">
        访问礼佛祈愿
      </a>
    </p>
  `)
}

// ---- Validation helpers ------------------------------------------------------

function parseLimit(raw: string | undefined): number {
  const n = Number.parseInt(raw ?? '', 10)
  if (Number.isNaN(n)) return 15
  return Math.min(50, Math.max(1, n))
}

function requireNonEmpty(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) throw new Error('不能为空')
  return value.trim()
}

function asInt(value: unknown, fallback = 30): number {
  const n = Number.parseInt(String(value ?? ''), 10)
  return Number.isNaN(n) ? fallback : n
}

function asStr(value: unknown): string {
  return value == null ? '' : String(value)
}

function isValidEmail(v: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)
}

// ---- Routes -----------------------------------------------------------------

app.get('/', (c) => c.json({ status: 'ok' }))

// ---- 后台查看：旧心愿含真名、年龄，只许带管理密钥读取 ----------------------------
function isAdmin(c: { req: { header: (k: string) => string | undefined }; env: Bindings }): boolean {
  const expected = c.env.ADMIN_KEY ?? ''
  const got = c.req.header('x-admin-key') ?? ''
  if (expected.length < 16 || got.length !== expected.length) return false
  let diff = 0
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ got.charCodeAt(i)
  return diff === 0
}

// ---- 公开心愿墙 ----------------------------------------------------------------
// 只收访客在页面上明确选择"公开到心愿墙"的心愿；名字只留第一个字，其余打码。
const WALL_KINDS = new Set(['buddha', 'caishen', 'blessing', 'ancestor'])

function maskName(name: string): string {
  const chars = Array.from(name.trim())
  if (!chars.length) return '有缘人'
  return chars[0] + '**'
}

function looksLikeSpam(text: string): boolean {
  return /(https?:\/\/|www\.|\.com|\.cn|微信|vx|加v|qq|电报|telegram|\d{7,})/i.test(text)
}

async function hashIp(ip: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(salt + '|' + ip)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return [...new Uint8Array(digest)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('')
}

app.get('/wall', async (c) => {
  const limit = parseLimit(c.req.query('limit'))
  const kind = c.req.query('kind') ?? ''
  const sql = WALL_KINDS.has(kind)
    ? 'SELECT id, kind, deity, topic, display_name AS name, wish, created_at FROM public_wishes WHERE hidden = 0 AND kind = ? ORDER BY id DESC LIMIT ?'
    : 'SELECT id, kind, deity, topic, display_name AS name, wish, created_at FROM public_wishes WHERE hidden = 0 ORDER BY id DESC LIMIT ?'
  const stmt = WALL_KINDS.has(kind) ? c.env.WALL.prepare(sql).bind(kind, limit) : c.env.WALL.prepare(sql).bind(limit)
  const { results } = await stmt.all()
  return c.json(results ?? [], 200, { 'Cache-Control': 'public, max-age=30' })
})

app.post('/wall', async (c) => {
  let body: Record<string, unknown>
  try { body = await c.req.json() } catch { return c.json({ detail: '无效的请求体' }, 422) }
  const kind = asStr(body.kind)
  const wish = asStr(body.wish).trim()
  const name = asStr(body.name).trim().slice(0, 20)
  const deity = asStr(body.deity).trim().slice(0, 20)
  const topic = asStr(body.topic).trim().slice(0, 20)
  if (!WALL_KINDS.has(kind)) return c.json({ detail: '类型不对' }, 422)
  if (wish.length < 2 || wish.length > 300) return c.json({ detail: '心愿请写 2 到 300 个字' }, 422)
  if (looksLikeSpam(wish) || looksLikeSpam(name)) return c.json({ detail: '心愿里请不要留联系方式或网址' }, 422)

  const ip = c.req.header('cf-connecting-ip') ?? ''
  const ipHash = await hashIp(ip, c.env.ADMIN_KEY ?? 'fopusha-wall')
  const recent = await c.env.WALL.prepare(
    "SELECT COUNT(*) AS n FROM public_wishes WHERE ip_hash = ? AND created_at > strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-1 hour')",
  ).bind(ipHash).first<{ n: number }>()
  if (!isAdmin(c) && (recent?.n ?? 0) >= 30) return c.json({ detail: '公开得太频繁了，请稍后再试' }, 429)

  // 管理员（带 x-admin-key）发布时可署名"本站"等，原样显示；普通访客一律打码。
  const displayName = isAdmin(c) && name ? name : maskName(name)
  // 自动生成的祝福语会带上访客全名，公开前把正文里的名字也换成打码后的名字。
  const safeWish = Array.from(name).length >= 2 ? wish.split(name).join(displayName) : wish
  const row = await c.env.WALL.prepare(
    'INSERT INTO public_wishes (kind, deity, topic, display_name, wish, ip_hash) VALUES (?, ?, ?, ?, ?, ?) RETURNING id, kind, deity, topic, display_name AS name, wish, created_at',
  ).bind(kind, deity, topic, displayName, safeWish, ipHash).first()
  return c.json({ status: 'success', item: row })
})

// 真实使用统计：只返回数量，不返回任何心愿内容。
async function countRows(env: Bindings, table: string): Promise<number> {
  const res = await sb(env, `${table}?select=id&limit=1`, { headers: { Prefer: 'count=exact' } })
  const range = res.headers.get('content-range') ?? ''
  const total = Number.parseInt(range.split('/')[1] ?? '', 10)
  return Number.isNaN(total) ? 0 : total
}

// 计数表结构同 migrations-wall/0002；首次用到时自动建表（当前 wrangler 登录没有 D1 迁移权限）。
let submissionLogReady = false
async function ensureSubmissionLog(db: D1Database) {
  if (submissionLogReady) return
  await db.batch([
    db.prepare("CREATE TABLE IF NOT EXISTS submission_log (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL CHECK (kind IN ('buddha', 'caishen', 'blessing', 'ancestor')), ip_hash TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')))"),
    db.prepare('CREATE INDEX IF NOT EXISTS idx_submission_log_ip ON submission_log (ip_hash, created_at)'),
  ])
  submissionLogReady = true
}

app.get('/stats', async (c) => {
  await ensureSubmissionLog(c.env.WALL)
  const [wishes, ancestor, wall, local] = await Promise.all([
    countRows(c.env, 'users'),
    countRows(c.env, 'ancestor_wishes'),
    c.env.WALL.prepare('SELECT COUNT(*) AS n FROM public_wishes WHERE hidden = 0').first<{ n: number }>(),
    c.env.WALL.prepare('SELECT COUNT(*) AS n FROM submission_log').first<{ n: number }>(),
  ])
  return c.json({ wishes, ancestor, public: wall?.n ?? 0, local: local?.n ?? 0 }, 200, { 'Cache-Control': 'public, max-age=60' })
})

// 累计人次：访客选"仅保存在本机"时，只记一次数（类型 + 打码 IP 哈希用于限频），不收任何内容。
// 公开到心愿墙的那次已经由 public_wishes 计入，前端不会再调这里。
app.post('/count', async (c) => {
  let body: Record<string, unknown>
  try { body = await c.req.json() } catch { return c.json({ detail: '无效的请求体' }, 422) }
  const kind = asStr(body.kind)
  if (!WALL_KINDS.has(kind)) return c.json({ detail: '类型不对' }, 422)
  const ipHash = await hashIp(c.req.header('cf-connecting-ip') ?? '', c.env.ADMIN_KEY ?? 'fopusha-wall')
  await ensureSubmissionLog(c.env.WALL)
  const recent = await c.env.WALL.prepare(
    "SELECT COUNT(*) AS n FROM submission_log WHERE ip_hash = ? AND created_at > strftime('%Y-%m-%dT%H:%M:%SZ', 'now', '-1 hour')",
  ).bind(ipHash).first<{ n: number }>()
  if ((recent?.n ?? 0) >= 20) return c.json({ status: 'skipped' })
  await c.env.WALL.prepare('INSERT INTO submission_log (kind, ip_hash) VALUES (?, ?)').bind(kind, ipHash).run()
  return c.json({ status: 'success' })
})

// 管理员隐藏不合适的心愿：POST /wall/123/hide，请求头 x-admin-key
app.post('/wall/:id/hide', async (c) => {
  if (!isAdmin(c)) return c.json({ detail: 'Unauthorized' }, 401)
  const id = Number.parseInt(c.req.param('id'), 10)
  if (!id) return c.json({ detail: 'bad id' }, 422)
  await c.env.WALL.prepare('UPDATE public_wishes SET hidden = 1 WHERE id = ?').bind(id).run()
  return c.json({ status: 'success' })
})

app.get('/wishes', async (c) => {
  if (!isAdmin(c)) return c.json({ detail: 'Not found' }, 404)
  const limit = parseLimit(c.req.query('limit'))
  const username = c.req.query('username')
  let path = `users?select=id,username,age,wish,buddha,blessing,target,created_at&order=id.desc&limit=${limit}`
  if (username?.trim()) path += `&username=eq.${encodeURIComponent(username.trim())}`
  const res = await sb(c.env, path)
  if (!res.ok) return c.json({ detail: await res.text() }, 500)
  return c.json(await res.json())
})

app.post('/wishes', async (c) => {
  let body: Record<string, unknown>
  try { body = await c.req.json() } catch { return c.json({ detail: '无效的请求体' }, 422) }
  let payload
  try {
    payload = {
      username: requireNonEmpty(body.username),
      age: asInt(body.age),
      wish: requireNonEmpty(body.wish),
      buddha: asStr(body.buddha),
      blessing: asStr(body.blessing),
      target: asStr(body.target),
    }
  } catch (e) { return c.json({ detail: (e as Error).message }, 422) }

  const res = await sb(c.env, 'users', { method: 'POST', body: JSON.stringify(payload) })
  if (!res.ok) return c.json({ detail: await res.text() }, 500)

  const email = asStr(body.email)
  if (email && isValidEmail(email)) {
    c.executionCtx.waitUntil(sendEmail(c.env, {
      to: email,
      subject: `您的祈愿已提交 | ${SITE_NAME}`,
      html: wishConfirmationHtml(payload.username, payload.buddha, payload.wish),
    }))
  }
  return c.json({ status: 'success' })
})

app.get('/ancestor-wishes', async (c) => {
  if (!isAdmin(c)) return c.json({ detail: 'Not found' }, 404)
  const limit = parseLimit(c.req.query('limit'))
  const username = c.req.query('username')
  let path = `ancestor_wishes?select=id,username,age,ancestor,ancestor_name,relationship,wish,created_at&order=id.desc&limit=${limit}`
  if (username?.trim()) path += `&username=eq.${encodeURIComponent(username.trim())}`
  const res = await sb(c.env, path)
  if (!res.ok) return c.json({ detail: await res.text() }, 500)
  return c.json(await res.json())
})

app.post('/ancestor-wishes', async (c) => {
  let body: Record<string, unknown>
  try { body = await c.req.json() } catch { return c.json({ detail: '无效的请求体' }, 422) }
  let payload
  try {
    payload = {
      username: requireNonEmpty(body.username),
      age: asInt(body.age),
      ancestor: asStr(body.ancestor),
      ancestor_name: asStr(body.ancestor_name),
      relationship: asStr(body.relationship),
      wish: requireNonEmpty(body.wish),
    }
  } catch (e) { return c.json({ detail: (e as Error).message }, 422) }

  const res = await sb(c.env, 'ancestor_wishes', { method: 'POST', body: JSON.stringify(payload) })
  if (!res.ok) return c.json({ detail: await res.text() }, 500)

  const email = asStr(body.email)

  // 年度追思提醒：只有用户明确勾选 + 填了忌日月/日，才建立订阅。
  // 没勾选就绝不入库邮箱 —— 这是主动发信，默认必须是关的。
  const wantsReminder = body.remind === true || body.remind === 'true'
  const rm = asInt(body.death_month, 0)
  const rd = asInt(body.death_day, 0)
  if (wantsReminder && email && isValidEmail(email) && rm >= 1 && rm <= 12 && rd >= 1 && rd <= 31) {
    c.executionCtx.waitUntil(
      sb(c.env, 'reminder_subscriptions', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates' },
        body: JSON.stringify({
          email,
          username: payload.username,
          ancestor_name: payload.ancestor_name || payload.ancestor,
          relationship: payload.relationship,
          death_month: rm,
          death_day: rd,
          death_year: asInt(body.death_year, 0) || null,
          unsub_token: crypto.randomUUID(),
        }),
      }).then(() => undefined),
    )
  }

  if (email && isValidEmail(email)) {
    c.executionCtx.waitUntil(sendEmail(c.env, {
      to: email,
      subject: `您的祭祖祈愿已提交 | ${SITE_NAME}`,
      html: ancestorConfirmationHtml(
        payload.username,
        payload.ancestor_name || payload.ancestor,
        payload.relationship,
        payload.wish,
      ),
    }))
  }
  return c.json({ status: 'success' })
})

// ---- Contact form -----------------------------------------------------------

app.post('/contact', async (c) => {
  let body: Record<string, unknown>
  try { body = await c.req.json() } catch { return c.json({ detail: '无效的请求体' }, 422) }

  const name = asStr(body.name).trim()
  const email = asStr(body.email).trim()
  const message = asStr(body.message).trim()

  if (!name || !email || !message) return c.json({ detail: '请填写姓名、邮箱和留言' }, 422)
  if (!isValidEmail(email)) return c.json({ detail: '邮箱格式不正确' }, 422)

  await sendEmail(c.env, {
    to: ADMIN_EMAIL,
    subject: `${SITE_NAME} - 新留言：${name}`,
    html: adminContactHtml(name, email, message),
  })

  c.executionCtx.waitUntil(sendEmail(c.env, {
    to: email,
    subject: `已收到您的留言 | ${SITE_NAME}`,
    html: contactAutoReplyHtml(name, message),
  }))

  return c.json({ status: 'success' })
})

// ---- 年度提醒 ---------------------------------------------------------------
// 退订链接从提醒邮件里点进来，必须无需登录即可生效。
app.get('/reminders/unsubscribe', (c) =>
  handleUnsubscribe(c.env, c.req.query('token') ?? ''),
)

export default {
  fetch: app.fetch,
  // 定时任务：需要在 wrangler.toml 打开 [triggers] crons 才会真正触发。
  // 未开启时这段代码不会运行，属于「已就绪但未启用」。
  async scheduled(_event: ScheduledEvent, env: Bindings, ctx: ExecutionContext) {
    ctx.waitUntil(runDailyReminders(env).then(() => undefined))
  },
}
