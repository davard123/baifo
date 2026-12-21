// 「我的先人」：祭祀首页默认是空的，用户自己添加要祭拜的人（2026-12-21 David）。
// 只存在这台手机/电脑的 localStorage 里，不上传。
//
// 每一位：{ id, rel, call? }
//   rel  关系，决定牌位格式和用哪张牌位底图（father / waigong / custom:舅舅 …）
//   id   这位先人的照片、姓名、祈愿等存储用的键。和底图 slug 相同时（比如第一位「父亲」id 就是 father），
//        沿用以前按 slug 存的数据；同一种关系加第二位，或者外公外婆这类借用底图的，用 p 开头的新 id。
import { ANCESTORS } from '../data/ancestors.js'
import { buildInscription, MEMORIAL_NAME_FIELD, relationshipLabel } from './memorialInscription.js'
import { clearPhoto, getField, getName, getPhoto, saveField, saveName } from './localPhoto.js'

const LIST_KEY = 'ancestor_my_list'

// 添加时可选的关系，按顺序排；tpl 是用哪一页（牌位底图、说明文字）
export const RELATIONS = [
  { rel: 'father', tpl: 'father' },
  { rel: 'mother', tpl: 'mother' },
  { rel: 'grandfather', tpl: 'grandfather', label: '祖父（爷爷）' },
  { rel: 'grandmother', tpl: 'grandmother', label: '祖母（奶奶）' },
  { rel: 'waigong', tpl: 'grandfather' },
  { rel: 'waipo', tpl: 'grandmother' },
  { rel: 'husband', tpl: 'spouse' },
  { rel: 'wife', tpl: 'spouse' },
  { rel: 'child', tpl: 'child' },
  { rel: 'ancestors', tpl: 'ancestors', label: '列祖列宗' },
  { rel: 'general', tpl: 'general', label: '故人 / 朋友' },
].map((r) => ({ ...r, label: r.label || relationshipLabel(r.rel) }))

const TEMPLATE_SLUGS = new Set(ANCESTORS.map((a) => a.slug))

export function templateOf(rel) {
  if (String(rel).startsWith('custom:')) return 'general'
  return RELATIONS.find((r) => r.rel === rel)?.tpl || (TEMPLATE_SLUGS.has(rel) ? rel : 'general')
}

export function relLabel(rel) {
  return relationshipLabel(rel)
}

function read(key) {
  try { return localStorage.getItem(key) } catch { return null }
}

// 以前在哪一位牌位上填过姓名、传过照片、写过祈愿，就算已经添加过
function migrate() {
  return ANCESTORS
    .filter((a) => getName(a.slug) || getPhoto(a.slug) || getField(a.slug, MEMORIAL_NAME_FIELD) || getField(a.slug, 'wish'))
    .map((a) => ({ id: a.slug, rel: a.slug }))
}

export function loadList() {
  const raw = read(LIST_KEY)
  if (raw === null) {
    let list = []
    try { list = migrate() } catch { list = [] }
    saveList(list)
    return list
  }
  try {
    const list = JSON.parse(raw)
    return Array.isArray(list) ? list.filter((p) => p && p.id && p.rel) : []
  } catch {
    return []
  }
}

export function saveList(list) {
  try { localStorage.setItem(LIST_KEY, JSON.stringify(list)) } catch { /* 无痕模式等：这次打开还能用 */ }
}

export function findPerson(id) {
  return loadList().find((p) => p.id === id) || null
}

function newId(list, rel) {
  const tpl = templateOf(rel)
  // 第一位「父亲」直接用 father，网址干净，也接得上以前存的数据
  if (rel === tpl && !list.some((p) => p.id === tpl)) return tpl
  let id
  do { id = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5) } while (list.some((p) => p.id === id))
  return id
}

/** 添加一位，返回这一位 */
export function addPerson(rel) {
  const list = loadList()
  const person = { id: newId(list, rel), rel }
  list.push(person)
  saveList(list)
  return person
}

/** 直接从网址进来（比如搜索进来的 /ancestor/father/）并且填了姓名：顺手加进列表 */
export function ensurePerson(id, rel) {
  const list = loadList()
  if (list.some((p) => p.id === id)) return
  list.push({ id, rel })
  saveList(list)
}

export function changeRel(id, rel) {
  const list = loadList()
  const p = list.find((x) => x.id === id)
  if (!p) return
  p.rel = rel
  saveList(list)
}

/** 移除这一位，连同他的照片、姓名、祈愿草稿 */
export function removePerson(id) {
  saveList(loadList().filter((p) => p.id !== id))
  try {
    clearPhoto(id)
    saveName(id, '')
    saveField(id, MEMORIAL_NAME_FIELD, null)
    saveField(id, 'wish', null)
    saveField(id, 'photo_layout', null)
  } catch { /* 清不掉也不影响列表 */ }
}

export function personUrl(p) {
  const tpl = templateOf(p.rel)
  return p.id === tpl ? `/ancestor/${tpl}/` : { path: `/ancestor/${tpl}/`, query: { p: p.id } }
}

/** 牌位上显示的字：自己改过的全文优先，其次按姓名套格式，都没有就是「先父之位」这样的空牌位 */
export function inscriptionOf(p) {
  const saved = String(getName(p.id) || '').trim()
  if (saved) return saved
  return buildInscription(p.rel, getField(p.id, MEMORIAL_NAME_FIELD) || '', p.id === p.rel ? ANCESTORS.find((a) => a.slug === p.rel)?.title : '')
}

/** 按姓名生成牌位并保存 */
export function saveNameFor(p, personName) {
  const name = String(personName || '').trim()
  saveName(p.id, name ? buildInscription(p.rel, name) : '')
  saveField(p.id, MEMORIAL_NAME_FIELD, name || null)
}

export function personNameOf(p) {
  return getField(p.id, MEMORIAL_NAME_FIELD) || ''
}
