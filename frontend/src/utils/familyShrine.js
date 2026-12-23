// 家族祠堂：一个人建好，把链接发给家里人，大家看到同一批先人和上香记录。
//
// 姓名、称呼、照片、留言都在这台设备上用 AES-GCM 加密后才上传，钥匙只放在链接的 # 后面。
// 浏览器不会把 # 后面的内容发给服务器，所以服务器只有打不开的密文。
// 编号也放在 # 后面，访问日志和统计里都不会出现。
import { SITE_ORIGIN, drawInviteCard } from './familyCare.js'
import { isHantPath, toHant } from '../i18n/hant.js'

export const FAMILY_PATH = '/jia/'
export const FAMILY_LIMITS = { people: 12, photoBytes: 250 * 1024, text: 24, name: 12, message: 40, title: 12 }

const API = '/api/family'
const STORE_KEY = 'fopusha.family.v1'
const encoder = new TextEncoder()
const decoder = new TextDecoder()

export function familySupported() {
  return typeof crypto !== 'undefined' && !!crypto.subtle
}

// ── 编码、加密 ──
function toB64(bytes) {
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
function fromB64(text) {
  return Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
}
const randomB64 = (bytes) => toB64(crypto.getRandomValues(new Uint8Array(bytes)))
export const newItemId = () => randomB64(12)
const newShrineId = () => randomB64(16)

const keyCache = new Map()
function importKey(key) {
  if (!keyCache.has(key)) keyCache.set(key, crypto.subtle.importKey('raw', fromB64(key), 'AES-GCM', false, ['encrypt', 'decrypt']))
  return keyCache.get(key)
}
// label 把密文钉在它的用途和位置上：谁把两段密文对调，解的时候就会失败
const params = (iv, label) => ({ name: 'AES-GCM', iv, additionalData: encoder.encode(`fopusha-family|1|${label}`) })

export async function seal(key, label, bytes) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const body = new Uint8Array(await crypto.subtle.encrypt(params(iv, label), await importKey(key), bytes))
  const out = new Uint8Array(12 + body.length)
  out.set(iv)
  out.set(body, 12)
  return toB64(out)
}
export async function unseal(key, label, text) {
  const all = fromB64(text)
  return new Uint8Array(await crypto.subtle.decrypt(params(all.subarray(0, 12), label), await importKey(key), all.subarray(12)))
}
const sealJson = (key, label, value) => seal(key, label, encoder.encode(JSON.stringify(value)))
const unsealJson = async (key, label, text) => JSON.parse(decoder.decode(await unseal(key, label, text)))

// ── 链接 ──
// 长度固定，头尾都是字母：聊天软件认链接时常会丢掉结尾的 - _ 之类符号
export function parseHash(hash) {
  const text = String(hash || '').replace(/^#/, '')
  if (!text) return { state: 'missing' }
  const m = text.match(/^(?:j([\w-]{22})([\w-]{43})|g([\w-]{22})([\w-]{43})([\w-]{43}))z(?![\w-])/)
  if (!m) return { state: 'broken' }
  return m[1] ? { state: 'ok', id: m[1], key: m[2], admin: '' } : { state: 'ok', id: m[3], key: m[4], admin: m[5] }
}
export const familyHash = (s) => `#j${s.id}${s.key}z`
export const manageHash = (s) => `#g${s.id}${s.key}${s.admin}z`

/** 站内跳转用的地址；繁体页面留在繁体版 */
export function shrinePath(hash = '') {
  return (isHantPath(location.pathname) ? toHant(FAMILY_PATH) : FAMILY_PATH) + hash
}
/** 发给家人的完整网址；本机测试时用当前地址 */
export function shrineUrl(hash) {
  const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname)
  return (local ? location.origin : SITE_ORIGIN) + shrinePath(hash)
}

// ── 这台设备记住的祠堂 ──
export function savedShrines() {
  try {
    const list = JSON.parse(localStorage.getItem(STORE_KEY) || '[]')
    return Array.isArray(list) ? list.filter((s) => s && s.id && s.key) : []
  } catch {
    return []
  }
}
function writeShrines(list) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(list))
    return true
  } catch {
    return false
  }
}
/** 记住（或更新）一个祠堂；没有管理口令时保留原来存的那份。返回有没有存成 */
export function rememberShrine(shrine) {
  const list = savedShrines()
  const old = list.find((s) => s.id === shrine.id)
  const next = { ...old, id: shrine.id, key: shrine.key, admin: shrine.admin || old?.admin || '' }
  return writeShrines([next, ...list.filter((s) => s.id !== shrine.id)])
}
export function forgetShrine(id) {
  return writeShrines(savedShrines().filter((s) => s.id !== id))
}
const WHO_KEY = 'fopusha.family.who'
export function savedWho() {
  try { return localStorage.getItem(WHO_KEY) || '' } catch { return '' }
}
export function rememberWho(name) {
  try { name ? localStorage.setItem(WHO_KEY, name) : localStorage.removeItem(WHO_KEY) } catch { /* 存不了就下次再填 */ }
}

// ── 接口 ──
export class FamilyError extends Error {
  constructor(code, message) {
    super(message)
    this.code = code
  }
}

async function call(path, shrine, body = {}) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 30_000)
  try {
    const res = await fetch(`${API}/${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(shrine ? { 'x-family-token': shrine.id } : {}),
        ...(shrine?.admin ? { 'x-family-admin-token': shrine.admin } : {}),
      },
      body: JSON.stringify(body),
      cache: 'no-store',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: ctrl.signal,
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok || data.status !== 'success') throw new FamilyError(data.code || 'error', data.detail || '网站这边出了点问题，过一会儿再试')
    return data
  } catch (err) {
    if (err instanceof FamilyError) throw err
    throw new FamilyError('network', '网络不太通，过一会儿再试')
  } finally {
    clearTimeout(timer)
  }
}

const clip = (text, max) => Array.from(String(text || '').replace(/\s+/g, ' ').trim()).slice(0, max).join('')
const personBody = (p) => ({ t: clip(p.text, FAMILY_LIMITS.text), n: clip(p.name, 20) })

/**
 * 把照片缩到 800 像素以内、250KB 以内，重新存成 JPEG。
 * 重新画一遍也会去掉照片里自带的拍摄地点等信息。src 是 File/Blob 或 data: 地址。
 */
export function shrinkPhoto(src) {
  const url = typeof src === 'string' ? src : URL.createObjectURL(src)
  return new Promise((resolve, reject) => {
    const fail = () => reject(new FamilyError('photo', '这张照片打不开，换一张试试'))
    const img = new Image()
    img.onerror = fail
    img.onload = async () => {
      let scale = Math.min(1, 800 / Math.max(img.naturalWidth, img.naturalHeight))
      for (let round = 0; round < 4; round += 1, scale *= 0.75) {
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
        canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
        const ctx = canvas.getContext('2d')
        ctx.fillStyle = '#fff'
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        for (const quality of [0.82, 0.7, 0.55]) {
          const blob = await new Promise((done) => canvas.toBlob(done, 'image/jpeg', quality))
          if (blob && blob.size <= FAMILY_LIMITS.photoBytes) return resolve(new Uint8Array(await blob.arrayBuffer()))
        }
      }
      fail()
    }
    img.src = url
  }).finally(() => { if (typeof src !== 'string') URL.revokeObjectURL(url) })
}

async function uploadPhoto(shrine, pid, src) {
  const data = await seal(shrine.key, `photo|${pid}`, await shrinkPhoto(src))
  await call('photo/save', shrine, { pid, data })
}

/** people: [{ text, name, photo? }]；中途失败会把传了一半的删掉 */
export async function createShrine({ title, people }, onStep = () => {}) {
  const shrine = { id: newShrineId(), key: randomB64(32), admin: randomB64(32) }
  const items = people.map((p) => ({ ...p, pid: newItemId() }))
  await call('create', shrine, {
    meta: await sealJson(shrine.key, 'meta', { title: clip(title, FAMILY_LIMITS.title) }),
    people: await Promise.all(items.map(async (p) => ({ pid: p.pid, data: await sealJson(shrine.key, `person|${p.pid}`, personBody(p)) }))),
  })
  try {
    const withPhoto = items.filter((p) => p.photo)
    for (const [i, p] of withPhoto.entries()) {
      onStep(i + 1, withPhoto.length)
      await uploadPhoto(shrine, p.pid, p.photo)
    }
  } catch (err) {
    await call('delete', shrine).catch(() => {})
    throw err
  }
  return shrine
}

export async function openShrine(shrine, { quiet = false } = {}) {
  const data = await call('open', shrine, { quiet })
  const { key } = shrine
  let meta, people
  try {
    meta = await unsealJson(key, 'meta', data.meta)
    people = await Promise.all(data.people.map(async (p) => {
      const body = await unsealJson(key, `person|${p.pid}`, p.data)
      return { pid: p.pid, text: String(body.t || ''), name: String(body.n || ''), hasPhoto: p.photo }
    }))
  } catch {
    throw new FamilyError('key', '链接不完整')
  }
  // 留言谁都能写：个别解不开的跳过，不影响其他
  const entries = (await Promise.all(data.entries.map(async (e) => {
    try {
      const body = await unsealJson(key, `entry|${e.eid}`, e.data)
      return { eid: e.eid, at: e.at, name: clip(body.n, FAMILY_LIMITS.name), message: clip(body.m, FAMILY_LIMITS.message) }
    } catch {
      return null
    }
  }))).filter(Boolean)
  return { admin: data.admin, title: String(meta.title || ''), people, entries, total: data.total }
}

/** 返回可以放进 <img> 的地址。用 data: 不用 blob:，后者在 Safari 里偶尔会被页面的安全规则当成联网拦下 */
export async function loadPhoto(shrine, pid) {
  const { data } = await call('photo', shrine, { pid })
  const bytes = new Uint8Array(await unseal(shrine.key, `photo|${pid}`, data))
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return `data:image/jpeg;base64,${btoa(bin)}`
}

export async function offerIncense(shrine, { name, message }) {
  const eid = newItemId()
  const body = { n: clip(name, FAMILY_LIMITS.name), m: clip(message, FAMILY_LIMITS.message) }
  const { at } = await call('entry', shrine, { eid, data: await sealJson(shrine.key, `entry|${eid}`, body) })
  return { eid, at, name: body.n, message: body.m }
}

// ── 只有建祠堂的人能做的 ──
export async function savePerson(shrine, person) {
  const pid = person.pid || newItemId()
  await call('person/save', shrine, { pid, data: await sealJson(shrine.key, `person|${pid}`, personBody(person)) })
  if (person.photo) await uploadPhoto(shrine, pid, person.photo)
  return pid
}
export const removePerson = (shrine, pid) => call('person/remove', shrine, { pid })
export const removeEntry = (shrine, eid) => call('entry/remove', shrine, { eid })
export const deleteShrine = (shrine) => call('delete', shrine)
export const saveTitle = async (shrine, title) =>
  call('meta/save', shrine, { meta: await sealJson(shrine.key, 'meta', { title: clip(title, FAMILY_LIMITS.title) }) })

/** 换新链接：旧链接马上打不开，先人和记录都还在 */
export async function rotateShrine(shrine) {
  const next = { ...shrine, id: newShrineId() }
  await call('rotate', shrine, { next: next.id })
  forgetShrine(shrine.id)
  rememberShrine(next)
  return next
}

export const countShare = () => { call('event', null, { name: 'family_share' }).catch(() => {}) }

// ── 发给家人 ──
export const shareText = (url) => `我把家里先人的牌位放在这里了，点开就能一起上一炷香：${url}`

/** 邀请图默认不写任何名字；names 只在建祠堂的人勾选后才传进来 */
export function familyInviteCard(url, { title = '', names = [] } = {}) {
  const shown = names.slice(0, 3).join('、')
  return drawInviteCard({
    title: title || '一起给先人上炷香',
    sub: shown ? `${shown}${names.length > 3 ? ' 等先人' : ''}` : '回不了家，也能上一炷香',
    url,
    foot: '长按识别二维码，一起来上香',
  })
}

/** 按看的人当地的日子说：今天、昨天、12月23日 */
export function dayLabel(at, now = new Date()) {
  const d = new Date(at)
  const start = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const days = Math.round((start(now) - start(d)) / 86_400_000)
  if (days <= 0) return '今天'
  if (days === 1) return '昨天'
  const md = `${d.getMonth() + 1}月${d.getDate()}日`
  return d.getFullYear() === now.getFullYear() ? md : `${d.getFullYear()}年${md}`
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const box = document.createElement('textarea')
    box.value = text
    document.body.appendChild(box)
    box.select()
    const ok = document.execCommand('copy')
    box.remove()
    return ok
  }
}
