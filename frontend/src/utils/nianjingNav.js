// 念经页的「找位置」：目录（品名/篇名/咒名，没有就按段落自动分段）和经文搜索。
// 只是算位置，不碰跟读逻辑；页面拿到字位置 u 后用 setCursor 跳过去。

const HAN = /\p{Script=Han}/u
const AUTO_MAX = 24 // 没有品名的短经，自动分段最多分这么多段
const LABEL_CHARS = 8

// 一行显示用的字（繁体页用转好的字），只留汉字
function lineHan(line) {
  let s = ''
  for (const t of line.tokens || []) {
    if (t.note || t.u === undefined) continue
    const ch = t.dch || t.ch
    if (HAN.test(ch)) s += ch
  }
  return s
}

/**
 * 目录项：[{ line, start, label, times, auto }]
 * 有品名/篇名/咒名（line.heading 变化处）就按它们列；不到两项的短经按段落块自动分段，
 * 用每段开头 8 个字当名字。
 */
export function buildSections(lines, blocks) {
  const out = []
  let prev = ''
  lines.forEach((l, i) => {
    if (l.heading && l.heading !== prev) out.push({ line: i, start: l.start, label: l.heading, times: l.times || '', auto: false })
    prev = l.heading || prev
  })
  if (out.length > 1) return out

  let starts = (blocks || []).filter((b) => b.lines?.length).map((b) => b.lines[0])
  // 整篇只有一两段（大悲咒这种一口气的咒）：按句分
  if (starts.length < 3) starts = lines.map((l, i) => (l.end > l.start ? i : -1)).filter((i) => i >= 0)
  if (!starts.length) return []
  const step = Math.max(1, Math.ceil(starts.length / AUTO_MAX))
  const auto = []
  for (let k = 0; k < starts.length; k += step) {
    const i = starts[k]
    const l = lines[i]
    if (!l || l.end <= l.start) continue
    // 开头一句太短就接着下一句凑够 8 个字（不越过下一段）
    const stop = k + step < starts.length ? starts[k + step] : lines.length
    let han = ''
    for (let j = i; j < stop && han.length <= LABEL_CHARS; j += 1) han += lineHan(lines[j])
    auto.push({ line: i, start: l.start, label: han.slice(0, LABEL_CHARS) + (han.length > LABEL_CHARS ? '…' : ''), times: '', auto: true })
  }
  return auto.length > 1 ? auto : []
}

/** 字位置 u 落在第几个目录项（-1 = 在第一项之前） */
export function sectionIndexOf(sections, u) {
  let k = -1
  for (let i = 0; i < sections.length; i += 1) {
    if (sections[i].start <= u) k = i
    else break
  }
  return k
}

function initialOf(py) {
  const s = String(py || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  return /^[a-z]/.test(s) ? s[0] : '~'
}

/**
 * 搜索用的索引：逐字一位，plain 是底本字（简体），disp 是显示的字（繁体页是繁体），initials 是拼音首字母。
 */
export function buildSearchIndex(units) {
  const n = units.chars.length
  const plain = units.chars.map((c) => c.ch)
  const disp = plain.slice()
  for (const l of units.lines) {
    for (const t of l.tokens || []) if (t.u !== undefined && t.dch) disp[t.u] = t.dch
  }
  const initials = units.chars.map((c) => initialOf(c.py))
  return { n, plain: plain.join(''), disp: disp.join(''), initials: initials.join(''), dispArr: disp }
}

function findAll(hay, needle, out, len) {
  if (!needle) return
  let i = hay.indexOf(needle)
  while (i !== -1) {
    out.set(i, len)
    i = hay.indexOf(needle, i + 1)
  }
}

/**
 * 搜经文：输入汉字（简繁都行）就逐字找；全是字母（至少两个）就按拼音首字母找。
 * 返回 [{ u, len }]，按位置排好，最多 limit 条。
 */
export function searchText(index, query, limit = 60) {
  const q = String(query || '').trim()
  if (!q) return []
  const han = [...q].filter((ch) => HAN.test(ch)).join('')
  const hits = new Map()
  if (han) {
    // 搜索框里的字和经文里的字逐字一位：两份都找（简体页打繁体、繁体页打简体也找得到）
    findAll(index.plain, han, hits, han.length)
    findAll(index.disp, han, hits, han.length)
  } else {
    const letters = q.toLowerCase().replace(/[^a-z]/g, '')
    if (letters.length >= 2) findAll(index.initials, letters, hits, letters.length)
  }
  return [...hits.entries()]
    .sort((a, b) => a[0] - b[0])
    .slice(0, limit)
    .map(([u, len]) => ({ u, len }))
}

/** 搜索结果前后几个字 */
export function hitContext(index, hit, around = 6) {
  const a = index.dispArr
  const from = Math.max(0, hit.u - around)
  const to = Math.min(a.length, hit.u + hit.len + around)
  return {
    before: (from > 0 ? '…' : '') + a.slice(from, hit.u).join(''),
    hit: a.slice(hit.u, hit.u + hit.len).join(''),
    after: a.slice(hit.u + hit.len, to).join('') + (to < a.length ? '…' : ''),
  }
}

/** 一句的开头几个字（拖动滑杆时的预览） */
export function linePreview(line, n = 12) {
  if (!line) return ''
  const han = lineHan(line)
  return han.slice(0, n) + (han.length > n ? '…' : '')
}
