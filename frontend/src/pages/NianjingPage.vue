<script setup>
// 念经板块 /nianjing/：自己看着拼音出声念，页面听声音跟上（和 /jing/ 放录音跟读无关）。
// 竖屏一屏一种视图（卡拉OK / 提词器），横屏左右两栏（左一句一句、右一页一页）。
import { computed, nextTick, onBeforeUnmount, onMounted, provide, ref, shallowRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import SutraLine from '../components/nianjing/SutraLine.vue'
import SutraPage from '../components/nianjing/SutraPage.vue'
import SutraSeg from '../components/nianjing/SutraSeg.vue'
import SutraHeader from '../components/nianjing/SutraHeader.vue'
import NianjingNav from '../components/nianjing/NianjingNav.vue'
import { buildSearchIndex, buildSections, hitContext, linePreview, searchText, sectionIndexOf } from '../utils/nianjingNav.js'
import { labelTokens, labelZhuyin, sourceNote } from '../data/nianjing.js'
import { isHantPath, loadConverter } from '../i18n/hant.js'
import { hantSutraText } from '../i18n/hantSutra.js'
import { groupSegments, paginate, paginateByHeights, pagesFromRanges, LINE_H_RUBY, LINE_H_PLAIN } from '../utils/nianjingLayout.js'
import { NIANJING, buddhaImages } from '../data/nianjing.js'
import { useNianjing } from '../composables/useNianjing.js'
import { useWakeLock } from '../composables/useWakeLock.js'

const route = useRoute()
const slug = computed(() => (route.params.slug ? String(route.params.slug) : ''))
// 繁体页（/zh-hant/）：经文整行转繁体，默认标注音；简体页默认标拼音
const isHant = isHantPath(route.path)
const nj = useNianjing(slug, { hant: isHant })
const {
  meta, sutra, units, segments, blocks, total, finished, cursor, lineIndex, segmentIndex,
  running, mode, view, speed, bgm, bpm, fontSize, resumeAt, voiceState, voiceProgress, voiceError, heard,
} = nj

// 念经时人不碰手机：每念一个字都续一下常亮
const wake = useWakeLock({ idleMs: 5 * 60 * 1000 })
watch(cursor, () => wake.poke())

const listCards = NIANJING.map((s) => ({ ...s, thumb: buddhaImages(s.buddha)[0] }))

const image = ref('')
watch(
  () => meta.value?.buddha,
  (b) => {
    const imgs = b ? buddhaImages(b) : []
    image.value = imgs.length ? imgs[Math.floor(Math.random() * imgs.length)] : ''
  },
  { immediate: true },
)

const showSettings = ref(false)
const showNav = ref(false)

// ── 标音：注音 / 拼音 / 只看字（繁体、简体各记各的）──
const RUBY_KEY = isHant ? 'nianjing:ruby:hant' : 'nianjing:ruby:hans'
const RUBIES = isHant
  ? [{ key: 'zhuyin', label: '注音' }, { key: 'pinyin', label: '拼音' }, { key: 'none', label: '只看字' }]
  : [{ key: 'pinyin', label: '拼音' }, { key: 'none', label: '只看字' }]
function readRuby() {
  try {
    const v = localStorage.getItem(RUBY_KEY)
    if (RUBIES.some((r) => r.key === v)) return v
  } catch {
    /* 存不了就用默认 */
  }
  return RUBIES[0].key
}
const ruby = ref(readRuby())
watch(ruby, (v) => {
  try {
    localStorage.setItem(RUBY_KEY, v)
  } catch {
    /* 隐私模式 */
  }
})
provide('njRuby', ruby)
const hantConvert = shallowRef(null)
if (isHant) loadConverter().then((c) => (hantConvert.value = c)).catch(() => {})
const tw = (text, py = '') => (hantConvert.value ? hantSutraText(text, hantConvert.value, py) : text)
const FONT_PX = { m: 25, l: 30, xl: 36 }
const fontPx = computed(() => FONT_PX[fontSize.value] || 25)
// 经文行高：标拼音/注音要给上面的小字留地方；不标音时行距收紧，一屏多显示几行
const lineH = computed(() => (ruby.value === 'none' ? LINE_H_PLAIN : LINE_H_RUBY))
// 经题块：每行配注音；繁体页把字先整行转好（header.hant），等转换器好了再显示
const header = computed(() => {
  const h = meta.value?.header
  if (!h) return null
  if (isHant && !hantConvert.value) return null
  const out = {
    ...h,
    titleZy: labelZhuyin(h.title, h.titlePy),
    subZy: h.sub ? labelZhuyin(h.sub, h.subPy) : null,
    translatorZy: labelZhuyin(h.translator, h.translatorPy),
  }
  if (isHant) Object.assign(out, { hant: true, title: tw(h.title, h.titlePy), sub: h.sub ? tw(h.sub, h.subPy) : h.sub, translator: tw(h.translator, h.translatorPy) })
  return out
})
const headerNote = computed(() => tw(sourceNote(sutra.value?.source?.id)))
// 经题下面一两句话：这页有什么、怎么用
const headerIntro = computed(() => {
  if (!meta.value) return ''
  return tw(
    isHant
      ? `${meta.value.title}全文，每个字都标了注音；在「设置」里可以改成拼音或只看字。按「开始」出声念，念到哪一句就亮到哪一句。`
      : `${meta.value.title}全文，每个字都标了拼音。按「开始」出声念，念到哪一句就亮到哪一句。`,
  )
})
// 页面打开默认是「全文」：整篇经文连着往下排，不用点任何东西就能读完；
// 按「开始」或切到卡拉OK、提词器（横屏是左右两栏）才进入跟读。每次打开都从全文开始，不记。
const reading = ref(false)
function enterReading(v) {
  if (v) view.value = v
  reading.value = true
  nextTick(() => scrollPromptToCurrent(false))
}
// 标题和预渲染的 HTML 一致：繁体「心經全文（注音版）」，简体「心经全文（带拼音）」
const fullSuffix = isHant ? '全文（注音版）' : '全文（带拼音）'
const heading = computed(() => (meta.value ? `${meta.value.title}${fullSuffix}` : '念经'))
// 全文下面列其他经咒和相关页面（和预渲染 HTML 里的链接一样）
const otherSutras = computed(() =>
  NIANJING.filter((s) => s.slug !== slug.value).map((s) => ({ to: `/nianjing/${s.slug}/`, label: `${s.title}${fullSuffix}` })),
)
// 同一部经在 /jing/ 有女声读诵、唱诵视频：念经页主打全文注音/拼音和自己念，诵经页主打听录音、看视频（两页互相链接）
const jingLink = computed(() => {
  const j = meta.value?.jingSlug
  if (!j) return null
  const name = meta.value.slug === 'puxian' ? '普贤行愿品偈颂' : meta.value.title
  return { to: `/jing/${j}/`, label: `想听女声读诵、看诵经${isHant ? '影片' : '视频'}：${name}读诵页 →` }
})

// ── 卡拉OK：当前一段 + 前后各一段 ──
const curSeg = computed(() => segments.value[segmentIndex.value])
const prevSeg = computed(() => segments.value[segmentIndex.value - 1])
const nextSeg = computed(() => segments.value[segmentIndex.value + 1])
const curHeading = computed(() => units.value.lines[lineIndex.value]?.heading || '')
const curTimes = computed(() => units.value.lines[lineIndex.value]?.times || '')
// 经题块放在哪：一般在最前；有「卷首」仪文的经（地藏经）照流通本放在卷首之后、正文第一行之前
const headerLine = computed(() => {
  const ls = units.value.lines
  if (ls[0]?.part !== '卷首') return 0
  const i = ls.findIndex((l) => l.part !== '卷首')
  return i > 0 ? i : 0
})
const headerSeg = computed(() => (headerLine.value ? Math.max(0, segments.value.findIndex((s) => s.line >= headerLine.value)) : 0))
// 念到正文第一段时（一般就是第一段）卡拉OK上方显示经题块
const showKHeader = computed(() => !!header.value && segmentIndex.value === headerSeg.value)

// ── 提词器：整篇，当前行固定在屏幕上方约三分之一处 ──
const promptBox = ref(null)
let userScrollUntil = 0
// 用户自己滑过提词器：阅读线旁边出「从这里开始」，点了从阅读线那一句开始
const promptDetached = ref(false)
function onPromptScroll() {
  // 手指/滚轮动过之后几秒内的滚动都是用户自己滑的（自动滚动这时不会动）
  if (Date.now() < userScrollUntil && reading.value && view.value === 'prompt') promptDetached.value = true
}
function onPromptTouch() {
  // 用户手动滑动后，几秒内不自动滚回去
  userScrollUntil = Date.now() + 4000
}
function scrollPromptToCurrent(smooth = true) {
  const box = promptBox.value
  if (!box || Date.now() < userScrollUntil) return
  promptDetached.value = false
  const el = box.querySelector(`[data-line="${lineIndex.value}"]`)
  if (!el) return
  const top = el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - box.clientHeight / 3
  box.scrollTo({ top: Math.max(0, top), behavior: smooth ? 'smooth' : 'auto' })
}
watch(lineIndex, () => nextTick(() => scrollPromptToCurrent()))

// ── 书页：按容器大小把小段排进一页一页 ──
const bookBox = ref(null)
const bookSize = ref({ w: 0, h: 0 })
let ro = null
// 经题块占几行（书页第 1 页顶上）：按字号倍数粗估，宁大勿小
function headerRows(cpr) {
  const h = header.value
  if (!h) return 0
  const one = (text, scale, lh) => {
    const n = labelTokens(text).length
    return (Math.ceil((n * scale) / cpr) * scale * lh) / lineH.value
  }
  return one(h.title, 1.15, 2.1) + (h.sub ? one(h.sub, 0.95, 2.1) : 0) + one(h.translator, 0.7, 2.3) + (headerNote.value ? (0.62 * 2) / lineH.value : 0) + (headerIntro.value ? (0.6 * 1.7 * Math.ceil((headerIntro.value.length * 0.6) / cpr)) / lineH.value : 0) + 0.4
}
// 先用估算分页（立刻有页可看、偏保守），再用实测分页替换
const pagesEst = computed(() => {
  const { w, h } = bookSize.value
  if (!w || !h || !segments.value.length) return []
  const charW = fontPx.value * 1.04
  const rowH = fontPx.value * lineH.value
  const cpr = Math.max(4, Math.floor(w / charW))
  const rows = Math.max(3, Math.floor(h / rowH))
  return headerSeg.value
    ? paginate(segments.value, { width: w, fontPx: fontPx.value, rows, headerAt: headerSeg.value, headerRows: headerRows(cpr) })
    : paginate(segments.value, { width: w, fontPx: fontPx.value, rows, topRows: headerRows(cpr) })
})
const measured = shallowRef(null)
const pages = computed(() => measured.value || pagesEst.value)

// ── 实测分页：隐藏容器里和书页同宽同字号整篇排一遍，读每个小段的位置，按页高切；再逐页复核 ──
const measuring = ref(false)
const verified = ref(false)
const measureEl = ref(null)
const probing = ref(null)
const probeEl = ref(null)
const allGroups = computed(() => (measuring.value ? groupSegments(segments.value) : []))
let measureSeq = 0
let measureTimer = null

// 内联 span 的矩形只是字体框，不是行框：用「行高」和一个校准量 c 还原行框上下沿
function readBoxes(root) {
  let c = 0
  let L = 0
  const first = root.querySelector('.nj-sg')
  if (first) {
    L = parseFloat(getComputedStyle(first).lineHeight) || 0
    c = first.getClientRects()[0].top - first.parentElement.getBoundingClientRect().top
  }
  const base = root.getBoundingClientRect().top
  const boxes = new Map()
  for (const n of root.querySelectorAll('[data-sg]')) {
    const rs = n.getClientRects()
    if (!rs.length) continue
    if (n.classList.contains('nj-sg')) boxes.set(+n.dataset.sg, { top: rs[0].top - c - base, bottom: rs[rs.length - 1].top - c + L - base })
    else boxes.set(+n.dataset.sg, { top: rs[0].top - base, bottom: rs[rs.length - 1].bottom - base })
  }
  const heads = new Map()
  for (const n of root.querySelectorAll('[data-hd-for]')) {
    // 同一段前面既有经题块又有品名时，取在上面的经题块
    if (!heads.has(+n.dataset.hdFor)) heads.set(+n.dataset.hdFor, n.getBoundingClientRect().top - base - (parseFloat(getComputedStyle(n).marginTop) || 0))
  }
  return { boxes, heads }
}

async function verifyPages(id, ranges, H) {
  const segs = segments.value
  let p = 0
  let changed = false
  while (p < ranges.length) {
    if (id !== measureSeq) return
    const r = ranges[p]
    for (;;) {
      probing.value = { first: p === 0, groups: groupSegments(segs.slice(r.s, r.e)) }
      await nextTick()
      if (!probeEl.value || id !== measureSeq) return
      const { boxes } = readBoxes(probeEl.value)
      const bottom = boxes.get(segs[r.e - 1].idx)?.bottom ?? 0
      if (bottom <= H + 0.5 || r.e - r.s <= 1) break
      r.e -= 1
      changed = true
      if (ranges[p + 1]) ranges[p + 1].s = r.e
      else ranges.push({ s: r.e, e: segs.length })
    }
    p += 1
    if (p % 6 === 0) await new Promise((res) => setTimeout(res))
  }
  probing.value = null
  if (changed && id === measureSeq) measured.value = pagesFromRanges(segs, ranges)
  if (id === measureSeq) verified.value = true
}

async function runMeasure() {
  const id = ++measureSeq
  const { w, h } = bookSize.value
  const segs = segments.value
  if (!w || !h || !segs.length) return
  try {
    await document.fonts?.ready
  } catch {
    /* 没有 fonts API 就直接量 */
  }
  if (id !== measureSeq) return
  measuring.value = true
  await nextTick()
  const el = measureEl.value
  if (!el || id !== measureSeq) {
    measuring.value = false
    return
  }
  const { boxes, heads } = readBoxes(el)
  const tops = segs.map((sg) => heads.get(sg.idx) ?? boxes.get(sg.idx)?.top ?? 0)
  const bottoms = segs.map((sg) => boxes.get(sg.idx)?.bottom ?? 0)
  tops[0] = 0
  measuring.value = false
  const ranges = paginateByHeights(tops, bottoms, h)
  measured.value = pagesFromRanges(segs, ranges)
  await verifyPages(id, ranges, h)
}
function invalidateMeasure() {
  measureSeq += 1
  measuring.value = false
  verified.value = false
  probing.value = null
  measured.value = null
  clearTimeout(measureTimer)
  measureTimer = setTimeout(runMeasure, 150)
}
watch([bookSize, fontPx, segments, header, headerNote, headerIntro, ruby], invalidateMeasure)
const cursorPage = computed(() => {
  const ps = pages.value
  let i = 0
  while (i + 1 < ps.length && ps[i + 1].start <= Math.min(cursor.value, total.value - 1)) i += 1
  return i
})
const bookPage = ref(0)
watch(cursorPage, (p) => {
  bookPage.value = p
})
watch(pages, () => {
  bookPage.value = cursorPage.value
})
function flip(d) {
  bookPage.value = Math.max(0, Math.min(pages.value.length - 1, bookPage.value + d))
}
let touchX = null
function onBookTouchStart(e) {
  touchX = e.touches[0].clientX
}
function onBookTouchEnd(e) {
  if (touchX === null) return
  const dx = e.changedTouches[0].clientX - touchX
  touchX = null
  if (Math.abs(dx) > 50) flip(dx < 0 ? 1 : -1)
}

function cursorFor(seg) {
  if (!seg) return -1
  if (cursor.value >= seg.end) return Infinity
  if (cursor.value < seg.start) return -1
  return cursor.value
}

// ── 点任意一个字：从那个字接着念；字旁边冒个小气泡「从这里开始念」，点了在状态栏说一声 ──
const pickTip = ref(null) // { x, y, u }
let lastPt = null
let pickTimer = null
function onPointer(e) {
  lastPt = { x: e.clientX, y: e.clientY }
}
function pick(u) {
  nj.setCursor(u)
  resumeAt.value = 0
  clearTimeout(pickTimer)
  if (!lastPt) return
  pickTip.value = { ...lastPt, u }
  pickTimer = setTimeout(() => (pickTip.value = null), 4000)
}
const pickTipStyle = computed(() => {
  const t = pickTip.value
  if (!t) return {}
  const w = typeof window !== 'undefined' ? window.innerWidth : 400
  const below = t.y < 90
  return { left: `${Math.min(Math.max(t.x, 80), w - 80)}px`, top: `${below ? t.y + 28 : t.y - 50}px` }
})
function charsFrom(u, n = 8) {
  const a = searchIndex.value?.dispArr || []
  const s = a.slice(u, u + n).join('')
  return s + (u + n < a.length ? '…' : '')
}
function confirmPick() {
  const u = pickTip.value?.u
  pickTip.value = null
  clearTimeout(pickTimer)
  if (u === undefined) return
  nj.setCursor(u)
  resumeAt.value = 0
  flash(`从「${charsFrom(u)}」开始念${running.value ? '' : '，按「开始」往下走'}。`)
}

// 状态栏里临时说一句话（几秒后消失）
const notice = ref('')
let noticeTimer = null
function flash(t) {
  notice.value = t
  clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => (notice.value = ''), 5000)
}

// ── 目录：每个品名/篇名/咒名一项；没有的短经按段落自动分段（开头 8 个字当名字） ──
const isLand = ref(false) // 横屏左右两栏（右边是书页）
const sections = computed(() => buildSections(units.value.lines, blocks.value))
const bookShown = computed(() => reading.value && isLand.value && pages.value.length > 0)
function pageOf(u) {
  const ps = pages.value
  let i = 0
  while (i + 1 < ps.length && ps[i + 1].start <= u) i += 1
  return i
}
function whereOf(u) {
  if (bookShown.value) return `第 ${pageOf(u) + 1} 页`
  return `${total.value ? Math.round((u / total.value) * 100) : 0}%`
}
function sectionName(u) {
  const sec = sections.value[sectionIndexOf(sections.value, u)]
  return sec && !sec.auto ? tw(sec.label) : ''
}
const curSection = computed(() => sectionIndexOf(sections.value, Math.min(cursor.value, Math.max(0, total.value - 1))))
const navItems = computed(() =>
  sections.value.map((sec, k) => ({
    key: sec.line,
    label: sec.auto ? sec.label : tw(sec.label),
    times: sec.times ? tw(sec.times) : '',
    where: whereOf(sec.start),
    on: k === curSection.value,
    u: sec.start,
  })),
)
// ── 搜索：打几个字（或拼音首字母）列出经文里的句子 ──
const searchIndex = computed(() => (units.value.chars.length ? buildSearchIndex(units.value) : null))
function searchSutra(q) {
  const idx = searchIndex.value
  if (!idx) return []
  return searchText(idx, q).map((h) => ({
    key: h.u,
    u: h.u,
    ...hitContext(idx, h),
    where: [sectionName(h.u), whereOf(h.u)].filter(Boolean).join(' · '),
  }))
}
// 跳到字位置 u：开始位置设到那一句开头（snap=false 时就设在 u，书页跳页用）
function goTo(u, snap = true) {
  showNav.value = false
  showSettings.value = false
  resumeAt.value = 0
  pickTip.value = null
  const i = nj.lineOf(u)
  nj.setCursor(snap ? units.value.lines[i]?.start ?? u : u)
  nextTick(() => {
    if (!reading.value) {
      // 全文：整页往下滚到这一句（品名开头的话滚到品名）
      const el = document.querySelector(`.nj-prompt [data-line="${i}"]`)
      const hd = el?.closest('.nj-para, .nj-verse')?.previousElementSibling
      const target = hd && hd.classList.contains('nj-hd') && el === el.closest('.nj-para, .nj-verse')?.querySelector('[data-line]') ? hd : el
      target?.scrollIntoView({ block: 'start' }) // 整页的滚动容器不一定是 window；留白见 .nj-full 的 scroll-margin-top
    } else {
      userScrollUntil = 0
      scrollPromptToCurrent(false)
    }
  })
}

// ── 进度滑杆：拖动时上面浮出那一句的开头和品名，松手跳过去 ──
const seekU = ref(null)
const seekMax = computed(() => Math.max(0, total.value - 1))
const seekValue = computed(() => (seekU.value ?? Math.min(cursor.value, seekMax.value)))
function onSeekInput(e) {
  seekU.value = Number(e.target.value)
}
function onSeekCommit() {
  if (seekU.value === null) return
  const u = seekU.value
  seekU.value = null
  goTo(u)
}
const seekInfo = computed(() => {
  const u = seekU.value
  if (u === null) return null
  const l = units.value.lines[nj.lineOf(u)]
  return {
    text: linePreview(l, 12),
    where: [sectionName(u), whereOf(u)].filter(Boolean).join(' · '),
    pct: seekMax.value ? (u / seekMax.value) * 100 : 0,
  }
})

// ── 提词器「从这里开始」：阅读线（上方三分之一处）所在那一句 ──
function startHere() {
  const box = promptBox.value
  if (!box) return
  const y = box.getBoundingClientRect().top + box.clientHeight / 3
  let best = null
  let bestD = Infinity
  for (const el of box.querySelectorAll('[data-line]')) {
    for (const r of el.getClientRects()) {
      const d = y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0
      if (d < bestD) {
        bestD = d
        best = el
      }
    }
    if (bestD === 0) break
  }
  promptDetached.value = false
  if (!best) return
  const l = units.value.lines[+best.dataset.line]
  if (!l) return
  goTo(l.start)
  flash(`从「${charsFrom(l.start)}」开始念${running.value ? '' : '，按「开始」往下走'}。`)
}

// ── 要念几遍的篇/句（「三遍」「合掌三称」）：念到末尾自动回到开头再念，念够遍数才往下走 ──
const CN_NUM = { 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 }
function timesCount(t) {
  const m = String(t || '').match(/([一二两三四五六七八九十])[遍称声]/)
  return m ? CN_NUM[m[1]] : 0
}
// 2026-12-05 David：念的时候可以自己改这一段念几遍（多念、少念都行），改过的记在这台手机上。
// 记法：区间开头的字位置 + 开头几个字（经文改动后对不上就不用旧的）
const REPEAT_KEY = 'nianjing:repeat:'
const repeatEdits = ref({}) // key → { n, t }
watch(
  slug,
  (sl) => {
    try {
      repeatEdits.value = JSON.parse(localStorage.getItem(REPEAT_KEY + sl) || '{}') || {}
    } catch {
      repeatEdits.value = {}
    }
  },
  { immediate: true },
)
function saveRepeatEdits() {
  try {
    const v = repeatEdits.value
    if (Object.keys(v).length) localStorage.setItem(REPEAT_KEY + slug.value, JSON.stringify(v))
    else localStorage.removeItem(REPEAT_KEY + slug.value)
  } catch {
    /* 隐私模式存不了：这次打开有效 */
  }
}
const repeatRanges = computed(() => {
  const ls = units.value.lines
  const chars = units.value.chars
  const out = []
  const add = (start, end, base) => {
    if (end <= start || base <= 1) return
    const key = String(start)
    const t = chars.slice(start, start + 6).map((c) => c.ch).join('')
    const e = repeatEdits.value[key]
    const n = e && e.t === t ? e.n : base
    out.push({ key, t, start, end, base, n })
  }
  ls.forEach((l, i) => {
    // 篇的遍数：从这篇第一行到最后一行
    if (l.times && !l.isHeading && (i === 0 || ls[i - 1].isHeading || ls[i - 1].heading !== l.heading || ls[i - 1].times !== l.times)) {
      let j = i
      while (j + 1 < ls.length && ls[j + 1].heading === l.heading) j += 1
      add(l.start, ls[j].end, timesCount(l.times))
    }
    // 单句的遍数：这一行
    add(l.start, l.end, timesCount(l.lineTimes))
  })
  return out
})
const repeatDone = ref({}) // 区间 start → 已经念完几遍
let repeating = false
watch(cursor, (cur, prev) => {
  if (repeating) return
  for (const r of repeatRanges.value) {
    const done = repeatDone.value[r.start] || 0
    if (cur < r.start) {
      if (done) repeatDone.value = { ...repeatDone.value, [r.start]: 0 }
      continue
    }
    // 从区间里面往前走过了末尾：还没念够就回到开头
    if (prev >= r.start && prev < r.end && cur >= r.end) {
      if (done + 1 < r.n) {
        repeatDone.value = { ...repeatDone.value, [r.start]: done + 1 }
        repeating = true
        nj.setCursor(r.start)
        repeating = false
      } else if (done) repeatDone.value = { ...repeatDone.value, [r.start]: 0 }
      return
    }
  }
})
// 正在念的那个要念几遍的区间：第几遍 / 共几遍（单句优先）
const repeatNow = computed(() => {
  const c = cursor.value
  const hits = repeatRanges.value.filter((r) => c >= r.start && c < r.end)
  if (!hits.length) return null
  const r = hits.reduce((a, b) => (b.end - b.start < a.end - a.start ? b : a))
  const k = Math.min((repeatDone.value[r.start] || 0) + 1, r.n)
  return { k, n: r.n, base: r.base, key: r.key, t: r.t }
})
// 点「第几遍」：弹出 − / + 改这一段念几遍
const repEdit = ref(null) // { x, y }
function openRepEdit() {
  repEdit.value = lastPt ? { ...lastPt } : { x: 200, y: 120 }
}
function setRepeat(n) {
  const r = repeatNow.value
  if (!r) return
  const v = Math.max(1, Math.min(21, n))
  const next = { ...repeatEdits.value }
  if (v === r.base) delete next[r.key]
  else next[r.key] = { n: v, t: r.t }
  repeatEdits.value = next
  saveRepeatEdits()
}
watch(repeatNow, (r) => {
  if (!r) repEdit.value = null
})
const repEditStyle = computed(() => {
  const t = repEdit.value
  if (!t) return {}
  const w = typeof window !== 'undefined' ? window.innerWidth : 400
  return { left: `${Math.min(Math.max(t.x, 130), w - 130)}px`, top: `${t.y + 22}px` }
})

// ── 书页：直接跳到第几页 ──
const pageInput = ref('')
function jumpPage() {
  const n = parseInt(pageInput.value, 10)
  pageInput.value = ''
  if (!Number.isFinite(n) || !pages.value.length) return
  const p = Math.max(0, Math.min(pages.value.length - 1, n - 1))
  bookPage.value = p
  // 开始位置也设到这一页第一个字
  goTo(pages.value[p].start, false)
}

function toggleRun() {
  if (running.value) nj.stop()
  else {
    if (!reading.value) enterReading()
    nj.start()
  }
}

const MODES = [
  { key: 'voice', label: '听我念' },
  { key: 'auto', label: '自动' },
  { key: 'manual', label: '手动' },
]
const BGMS = [
  { key: 'muyu', label: '木鱼' },
  { key: 'music', label: '佛乐' },
  { key: 'off', label: '静音' },
]
const SIZES = [
  { key: 'm', label: '中' },
  { key: 'l', label: '大' },
  { key: 'xl', label: '特大' },
]

const status = computed(() => {
  if (voiceError.value) return voiceError.value
  if (notice.value) return notice.value
  if (finished.value) return '念完了，随喜功德。'
  if (!running.value) return mode.value === 'voice' ? '点「开始」后对着手机念，念到哪里就走到哪里。' : ''
  if (mode.value === 'voice') {
    if (voiceState.value === 'loading')
      return voiceProgress.value > 0 && voiceProgress.value < 1
        ? `第一次使用，正在下载语音识别（约 44MB）… ${Math.round(voiceProgress.value * 100)}%`
        : '正在准备语音识别…'
    if (voiceState.value === 'listening') return heard.value ? `听到：${heard.value}` : '正在听，请出声念。'
  }
  return ''
})

const progressPct = computed(() => (total.value ? Math.round((cursor.value / total.value) * 100) : 0))


onMounted(() => {
  ro = new ResizeObserver(([e]) => {
    bookSize.value = { w: e.contentRect.width, h: e.contentRect.height }
  })
  watch(
    bookBox,
    (el, old) => {
      if (old) ro.unobserve(old)
      if (el) ro.observe(el)
    },
    { immediate: true },
  )
})
onMounted(() => document.fonts?.addEventListener?.('loadingdone', invalidateMeasure))
let landMq = null
function syncLand() {
  isLand.value = !!landMq?.matches
}
onMounted(() => {
  landMq = window.matchMedia('(orientation: landscape) and (min-width: 700px)')
  syncLand()
  landMq.addEventListener?.('change', syncLand)
})
onBeforeUnmount(() => {
  landMq?.removeEventListener?.('change', syncLand)
  clearTimeout(pickTimer)
  clearTimeout(noticeTimer)
  ro?.disconnect()
  clearTimeout(measureTimer)
  measureSeq += 1
  document.fonts?.removeEventListener?.('loadingdone', invalidateMeasure)
})
</script>

<template>
  <!-- 经目 -->
  <main v-if="!slug" class="nj-list">
    <nav class="nj-crumb"><router-link to="/">← 返回首页</router-link><a href="/chant/" class="nj-en" lang="en" data-keep-script>English</a></nav>
    <header class="nj-list-head">
      <p class="nj-kicker">在线念经</p>
      <h1>{{ isHant ? '经文附注音，念到哪里走到哪里' : '经文带拼音，念到哪里走到哪里' }}</h1>
      <p><template v-if="isHant">每部经都是全文，每个字标注音（也可以换成拼音）。</template>选一部经，自己出声念。打开「听我念」，手机会听你的声音，念到哪一句就亮到哪一句；不方便出声时，也可以让它自动往下走，或者手动翻页。声音只在手机上识别，不会上传。</p>
      <p>想听女声读诵、看唱诵{{ isHant ? '影片' : '视频' }}跟着念：<router-link to="/jing/">在线诵经 →</router-link></p>
    </header>
    <div class="nj-grid">
      <router-link v-for="s in listCards" :key="s.slug" :to="`/nianjing/${s.slug}/`" class="nj-card">
        <img v-if="s.thumb" :src="s.thumb" alt="" loading="lazy" decoding="async" />
        <span class="nj-card__title">{{ s.title }}</span>
        <span class="nj-card__note">{{ s.note }}</span>
      </router-link>
    </div>
  </main>

  <!-- 念经 -->
  <main v-else class="nj-reader" :class="[`nj-view-${view}`, { 'nj-full': !reading }]" :style="{ '--nj-font': fontPx + 'px', '--nj-lh': lineH }" @pointerdown.capture="onPointer">
    <header class="nj-bar">
      <router-link to="/nianjing/" class="nj-back" aria-label="返回经目">‹ 经目</router-link>
      <h1 class="nj-title">{{ heading }}</h1>
      <!-- 卡拉OK 的品名旁已有「第几遍」；提词器在顶栏显示（顶栏挤，这时不显示百分比） -->
      <button v-if="reading && repeatNow && view !== 'karaoke'" type="button" class="nj-rep nj-rep--bar" aria-live="polite" title="点这里改念几遍" @click="openRepEdit">第 {{ repeatNow.k }}/{{ repeatNow.n }} 遍 ▾</button>
      <span v-else-if="reading" class="nj-pct" aria-label="进度">{{ progressPct }}%</span>
      <button v-if="reading" type="button" class="nj-tocbtn" :aria-expanded="showNav" @click="showNav = true; showSettings = false">目录</button>
      <div class="nj-viewtoggle" role="group" aria-label="显示方式">
        <button type="button" :class="{ on: !reading }" @click="reading = false">全文</button>
        <button type="button" class="nj-vt-port" :class="{ on: reading && view === 'karaoke' }" @click="enterReading('karaoke')">卡拉OK</button>
        <button type="button" class="nj-vt-port" :class="{ on: reading && view === 'prompt' }" @click="enterReading('prompt')">提词器</button>
        <button type="button" class="nj-vt-land" :class="{ on: reading }" @click="enterReading()">跟读</button>
      </div>
    </header>

    <p v-if="!meta" class="nj-empty">没有找到这部经。<router-link to="/nianjing/">回经目</router-link></p>

    <section v-else class="nj-stage">
      <!-- 卡拉OK（竖屏可选；横屏左栏） -->
      <div class="nj-pane nj-karaoke">
        <div class="nj-pic">
          <img v-if="image" :src="image" :alt="`${meta.title}对应的佛菩萨像`" />
        </div>
        <div class="nj-kline">
          <SutraHeader v-if="showKHeader" :header="header" :note="headerNote" :intro="headerIntro" class="nj-kheader" />
          <p v-if="curHeading && !curSeg?.head" class="nj-heading">{{ curHeading }}<span v-if="curTimes" class="nj-times">（{{ curTimes }}）</span><button v-if="repeatNow" type="button" class="nj-rep" title="点这里改念几遍" @click="openRepEdit">第 {{ repeatNow.k }}/{{ repeatNow.n }} 遍 ▾</button></p>
          <p class="nj-k nj-k--prev"><SutraSeg v-if="prevSeg" :seg="prevSeg" :cursor="Infinity" @pick="pick" /></p>
          <p class="nj-k nj-k--cur"><SutraSeg v-if="curSeg" :seg="curSeg" :cursor="cursorFor(curSeg)" @pick="pick" /></p>
          <p class="nj-k nj-k--next"><SutraSeg v-if="nextSeg" :seg="nextSeg" :cursor="-1" @pick="pick" /></p>
        </div>
      </div>

      <!-- 提词器（竖屏可选） -->
      <div ref="promptBox" class="nj-pane nj-prompt" @scroll.passive="onPromptScroll" @touchstart.passive="onPromptTouch" @wheel.passive="onPromptTouch">
        <SutraHeader v-if="header && !headerLine" :header="header" :note="headerNote" :intro="headerIntro" class="nj-pheader" />
        <p v-if="jingLink" class="nj-xlink"><router-link :to="jingLink.to">{{ jingLink.label }}</router-link></p>
        <template v-for="(b, bi) in blocks" :key="bi">
          <SutraHeader v-if="header && headerLine && b.lines[0] === headerLine" :header="header" :note="headerNote" :intro="headerIntro" class="nj-pheader" />
          <!-- 要念的标题：显示成品名，字也跟着高亮 -->
          <p v-if="b.kind === 'head'" class="nj-hd nj-hd--read"><span
            :data-line="b.lines[0]"
            class="nj-ln"
            :class="{ now: b.lines[0] === lineIndex }"
          ><SutraLine
            :tokens="units.lines[b.lines[0]].tokens"
            :cursor="b.lines[0] < lineIndex ? Infinity : b.lines[0] > lineIndex ? -1 : cursor"
            @pick="pick"
          /></span><span v-if="b.times" class="nj-times">（{{ b.times }}）</span></p>
          <p v-else-if="b.headStart" class="nj-hd">{{ b.heading }}<span v-if="b.times" class="nj-times">（{{ b.times }}）</span></p>
          <p v-if="b.kind === 'para'" class="nj-para"><span
            v-for="li in b.lines"
            :key="li"
            :data-line="li"
            class="nj-ln"
            :class="{ now: li === lineIndex }"
          ><SutraLine
            :tokens="units.lines[li].tokens"
            :cursor="li < lineIndex ? Infinity : li > lineIndex ? -1 : cursor"
            @pick="pick"
          /></span></p>
          <div v-else-if="b.kind === 'verse'" class="nj-verse">
            <p v-for="row in b.rows" :key="row.lines[0]" class="nj-vrow" :class="{ gap: row.gapBefore }"><template v-for="(li, k) in row.lines" :key="li"><template v-if="k">　</template><span
              :data-line="li"
              class="nj-ln"
              :class="{ now: li === lineIndex }"
            ><SutraLine
              :tokens="units.lines[li].tokens"
              :cursor="li < lineIndex ? Infinity : li > lineIndex ? -1 : cursor"
              @pick="pick"
            /></span></template></p>
          </div>
        </template>
        <div class="nj-prompt__pad nj-prompt__pad--end"></div>
      </div>
      <!-- 提词器滑过以后：阅读线旁边的「从这里开始」 -->
      <div v-if="promptDetached && reading && view === 'prompt'" class="nj-here">
        <button type="button" @click="startHere">从这里开始</button>
      </div>

      <!-- 书页（横屏右栏） -->
      <div class="nj-pane nj-book" @touchstart.passive="onBookTouchStart" @touchend.passive="onBookTouchEnd">
        <div ref="bookBox" class="nj-book__page" :data-verified="verified ? 1 : 0">
          <SutraPage
            v-if="pages[bookPage]"
            :header="header"
            :note="headerNote"
            :intro="headerIntro"
            :show-header="bookPage === 0"
            :header-seg="headerSeg"
            :groups="pages[bookPage].groups"
            :line-index="lineIndex"
            :cursor="cursor"
            @pick="pick"
          />
        </div>
        <div class="nj-book__nav">
          <button type="button" :disabled="bookPage <= 0" @click="flip(-1)">‹ 上一页</button>
          <form class="nj-pagejump" @submit.prevent="jumpPage">
            第 <input v-model="pageInput" type="number" inputmode="numeric" min="1" :max="pages.length || 1" :placeholder="String(bookPage + 1)" :aria-label="`跳到第几页（共 ${pages.length || 1} 页）`" @change="jumpPage" /> / {{ pages.length || 1 }} 页
          </form>
          <button type="button" :disabled="bookPage >= pages.length - 1" @click="flip(1)">下一页 ›</button>
        </div>
      </div>
      <!-- 量页高用的隐藏容器：和书页同宽同字号，整篇排一遍读每个小段的位置；再逐页复核 -->
      <div v-if="measuring" ref="measureEl" class="nj-measure" aria-hidden="true" :style="{ width: bookSize.w + 'px' }">
        <SutraPage :header="header" :note="headerNote" :intro="headerIntro" show-header :header-seg="headerSeg" :groups="allGroups" />
      </div>
      <div v-if="probing" ref="probeEl" class="nj-measure" aria-hidden="true" :style="{ width: bookSize.w + 'px' }">
        <SutraPage :header="header" :note="headerNote" :intro="headerIntro" :show-header="probing.first" :header-seg="headerSeg" :groups="probing.groups" />
      </div>
    </section>

    <nav v-if="meta && !reading" class="nj-more" aria-label="其他经咒">
      <h2>其他经咒</h2>
      <ul>
        <li v-for="s in otherSutras" :key="s.to"><router-link :to="s.to">{{ s.label }}</router-link></li>
      </ul>
      <p>
        <router-link to="/nianjing/">在线念经首页</router-link>
        <router-link to="/jing/">在线诵经（读诵、唱诵视频）</router-link>
        <router-link to="/nianfo/">念佛计数器</router-link>
      </p>
    </nav>

    <div v-if="resumeAt > 0" class="nj-resume" role="dialog" aria-label="续读">
      <span>上次念到「{{ charsFrom(units.lines[nj.lineOf(resumeAt)]?.start ?? resumeAt) }}」，从哪里念？</span>
      <button type="button" class="primary" @click="nj.resume(); enterReading()">接着上次</button>
      <button type="button" @click="resumeAt = 0">从头念</button>
      <button type="button" @click="resumeAt = 0; showNav = true">选位置</button>
    </div>

    <!-- 改这一段念几遍 -->
    <div v-if="repEdit && repeatNow" class="nj-repedit-mask" @click.self="repEdit = null">
      <div class="nj-repedit" :style="repEditStyle" role="dialog" aria-label="这一段念几遍">
        <p>这一段念几遍</p>
        <div class="nj-repedit__row">
          <button type="button" aria-label="少念一遍" :disabled="repeatNow.n <= 1" @click="setRepeat(repeatNow.n - 1)">−</button>
          <b>{{ repeatNow.n }} 遍</b>
          <button type="button" aria-label="多念一遍" :disabled="repeatNow.n >= 21" @click="setRepeat(repeatNow.n + 1)">＋</button>
        </div>
        <button v-if="repeatNow.n !== repeatNow.base" type="button" class="nj-repedit__reset" @click="setRepeat(repeatNow.base)">恢复经本上的 {{ repeatNow.base }} 遍</button>
        <small v-else>经本上写的是 {{ repeatNow.base }} 遍</small>
      </div>
    </div>

    <!-- 点了字以后在字旁边：从这里开始念 -->
    <button v-if="pickTip" type="button" class="nj-picktip" :style="pickTipStyle" @click="confirmPick">从这里开始念</button>

    <NianjingNav v-if="showNav && meta" :items="navItems" :search="searchSutra" :hant="isHant" @go="goTo" @close="showNav = false" />

    <!-- 进度滑杆：拖到哪里，松手就从那里开始 -->
    <div v-if="meta && reading && total" class="nj-seek">
      <div v-if="seekInfo" class="nj-seek__tip" :style="{ left: `clamp(124px, ${seekInfo.pct}%, calc(100% - 124px))` }">
        <b>{{ seekInfo.text }}</b>
        <small>{{ seekInfo.where }}</small>
      </div>
      <input
        type="range"
        min="0"
        :max="seekMax"
        step="1"
        :value="seekValue"
        aria-label="拖动跳到经文的某一处"
        @input="onSeekInput"
        @change="onSeekCommit"
        @pointerup="onSeekCommit"
        @touchend="onSeekCommit"
      />
    </div>

    <p v-if="status" class="nj-status" :class="{ err: !!voiceError }" role="status">{{ status }}</p>

    <footer v-if="meta" class="nj-controls">
      <button type="button" class="nj-go" :class="{ on: running }" @click="toggleRun">
        {{ running ? '暂停' : finished ? '再念一遍' : '开始' }}
      </button>
      <div class="nj-chips" role="group" aria-label="往下走的方式">
        <button v-for="m in MODES" :key="m.key" type="button" :class="{ on: mode === m.key }" @click="mode = m.key">{{ m.label }}</button>
      </div>
      <div v-if="reading" class="nj-step">
        <button type="button" aria-label="上一句" @click="nj.prevSegment()">‹</button>
        <button type="button" aria-label="下一句" @click="nj.nextSegment()">›</button>
      </div>
      <button v-if="!reading" type="button" class="nj-gear nj-tocbtn" :aria-expanded="showNav" @click="showNav = true; showSettings = false">目录</button>
      <button type="button" class="nj-gear" :class="{ 'nj-gear--after': !reading }" :aria-expanded="showSettings" @click="showSettings = !showSettings">设置</button>

      <div v-if="showSettings" class="nj-settings">
        <div class="nj-row">
          <span>背景声</span>
          <div class="nj-chips">
            <button v-for="b in BGMS" :key="b.key" type="button" :class="{ on: bgm === b.key }" @click="bgm = b.key">{{ b.label }}</button>
          </div>
        </div>
        <label v-if="bgm === 'muyu'" class="nj-row">
          <span>木鱼快慢</span>
          <input v-model.number="bpm" type="range" min="40" max="120" step="5" />
          <b>{{ bpm }} 下/分</b>
        </label>
        <label class="nj-row">
          <span>自动速度</span>
          <input v-model.number="speed" type="range" min="40" max="240" step="10" />
          <b>{{ speed }} 字/分</b>
        </label>
        <div class="nj-row">
          <span>标音</span>
          <div class="nj-chips">
            <button v-for="r in RUBIES" :key="r.key" type="button" :class="{ on: ruby === r.key }" @click="ruby = r.key">{{ r.label }}</button>
          </div>
        </div>
        <div class="nj-row">
          <span>字号</span>
          <div class="nj-chips">
            <button v-for="s in SIZES" :key="s.key" type="button" :class="{ on: fontSize === s.key }" @click="fontSize = s.key">{{ s.label }}</button>
          </div>
        </div>
        <p class="nj-note">点经文里任意一个字，就从那个字接着念；「目录」里可以搜经文、跳到哪一品。「听我念」的声音只在手机上识别，不会上传。</p>
        <p v-if="jingLink" class="nj-note"><router-link :to="jingLink.to">{{ jingLink.label }}</router-link></p>
      </div>
    </footer>
  </main>
</template>

<style scoped>
/* ── 经目 ── */
.nj-list {
  /* 全站底色是深色，这里铺满暖色纸面 */
  min-height: 100vh;
  padding: 16px max(20px, calc((100% - 980px) / 2)) 72px;
  background: #f7f0e6;
  color: var(--ink-warm, #392b24);
}
.nj-crumb a { color: var(--ink-soft, #756558); text-decoration: none; }
.nj-crumb .nj-en { float: right; color: #8a4a1c; font-size: 0.9rem; }
.nj-list-head { margin: 18px 0 24px; }
.nj-kicker { color: #b5832f; letter-spacing: 0.2em; font-size: 0.82rem; margin: 0; }
.nj-list-head h1 { font-size: clamp(1.5rem, 4.6vw, 2.2rem); margin: 6px 0 10px; color: #7a2a1c; }
.nj-list-head p { color: var(--ink-soft, #756558); max-width: 40em; }
.nj-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 14px;
}
.nj-card {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 10px 14px;
  border-radius: 16px;
  background: #fffaf2;
  border: 1px solid rgba(122, 86, 51, 0.16);
  box-shadow: 0 10px 26px rgba(72, 42, 18, 0.08);
  text-decoration: none;
  color: inherit;
}
.nj-card img { width: 100%; aspect-ratio: 16 / 10; object-fit: contain; border-radius: 10px; background: #f3e8d6; }
.nj-card__title { font-size: 1.15rem; font-weight: 700; margin-top: 6px; color: #5a2a1a; }
.nj-card__note { font-size: 0.85rem; color: var(--ink-soft, #756558); }

/* ── 念经页 ── */
.nj-reader {
  --nj-done: #b5832f;
  --nj-cur: #a3261c;
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100vh;
  height: 100dvh;
  background: #f7f0e6;
  color: #392b24;
  font-family: 'Noto Serif SC', 'Songti SC', 'STSong', serif;
  overflow: hidden;
}
.nj-bar {
  position: relative;
  z-index: 5;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  padding-top: max(8px, env(safe-area-inset-top));
  border-bottom: 1px solid rgba(122, 86, 51, 0.18);
  background: #fffaf2;
  font-family: 'Noto Sans SC', system-ui, sans-serif;
}
.nj-back { color: #756558; text-decoration: none; white-space: nowrap; }
.nj-title { font-size: 1.1rem; margin: 0; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: #5a2a1a; }
.nj-pct { font-size: 0.85rem; color: #9a8a7a; }
/* 要念几遍的篇：念到第几遍 */
.nj-rep { margin-left: 0.4em; padding: 1px 8px; border: none; border-radius: 999px; background: #f1dfbf; color: #7a2a1c; font-size: 0.78rem; font-weight: 600; white-space: nowrap; font-family: 'Noto Sans SC', system-ui, sans-serif; cursor: pointer; }
button.nj-rep { padding: 4px 10px; }
/* 改念几遍的小框 */
.nj-repedit-mask { position: fixed; inset: 0; z-index: 35; }
.nj-repedit {
  position: fixed;
  transform: translateX(-50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  border-radius: 16px;
  background: #fffaf2;
  box-shadow: 0 14px 36px rgba(72, 42, 18, 0.28);
  font-family: 'Noto Sans SC', system-ui, sans-serif;
  color: #392b24;
}
.nj-repedit p { margin: 0; font-size: 0.85rem; color: #756558; }
.nj-repedit small { color: #9a8a7a; font-size: 0.78rem; }
.nj-repedit__row { display: flex; align-items: center; gap: 14px; }
.nj-repedit__row b { min-width: 3.2em; text-align: center; font-size: 1.15rem; color: #7a2a1c; }
.nj-repedit__row button {
  width: 44px;
  height: 44px;
  border: 1px solid rgba(178, 126, 54, 0.45);
  border-radius: 50%;
  background: #fffaf2;
  color: #392b24;
  font-size: 1.3rem;
  cursor: pointer;
}
.nj-repedit__row button:disabled { opacity: 0.35; cursor: default; }
.nj-repedit__reset { padding: 6px 12px; border: none; border-radius: 999px; background: #f1dfbf; color: #7a2a1c; font: inherit; font-size: 0.82rem; cursor: pointer; }
.nj-viewtoggle { display: flex; gap: 4px; }
.nj-viewtoggle button,
.nj-chips button,
.nj-step button,
.nj-gear,
.nj-book__nav button,
.nj-resume button {
  font: inherit;
  font-family: 'Noto Sans SC', system-ui, sans-serif;
  font-size: 0.9rem;
  padding: 6px 12px;
  border-radius: 999px;
  border: 1px solid rgba(178, 126, 54, 0.4);
  background: #fffaf2;
  color: #392b24;
  cursor: pointer;
  white-space: nowrap;
}
.nj-viewtoggle button.on,
.nj-chips button.on,
.nj-resume button.primary {
  background: #b5832f;
  border-color: #b5832f;
  color: #fffaf2;
}
.nj-empty { padding: 40px 20px; }

.nj-stage {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
}
.nj-pane { flex: 1; min-width: 0; min-height: 0; }
/* 竖屏：一屏一种 */
.nj-book { display: none; }
.nj-view-karaoke .nj-prompt { display: none; }
.nj-view-prompt .nj-karaoke { display: none; }

/* 卡拉OK */
.nj-karaoke { display: flex; flex-direction: column; overflow: hidden; }
.nj-pic {
  flex: 1 1 0;
  min-height: 64px;
  max-height: 40%;
  overflow: hidden;
  background: radial-gradient(ellipse at 50% 60%, #fff6e2, #efe0c6 70%);
  display: flex;
  align-items: center;
  justify-content: center;
}
.nj-pic img {
  height: 100%;
  width: 100%;
  object-fit: contain;
  animation: nj-drift 40s ease-in-out infinite alternate;
  transform-origin: 50% 40%;
}
@keyframes nj-drift {
  from { transform: scale(1) translate(0, 0); }
  to { transform: scale(1.14) translate(-2%, 2%); }
}
.nj-kline {
  flex: 1 0 auto;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  gap: 0.6em;
  padding: 12px 14px;
  text-align: center;
}
.nj-heading { margin: 0; font-size: calc(var(--nj-font) * 0.72); font-weight: 600; color: #7a2a1c; }
.nj-kheader { font-size: calc(var(--nj-font) * 0.82); margin-bottom: 0.2em; align-self: stretch; min-width: 0; }
.nj-k { margin: 0; line-height: 2.2; }
.nj-k--prev { font-size: calc(var(--nj-font) * 0.85); opacity: 0.55; }
.nj-k--cur { font-size: calc(var(--nj-font) * 1.35); }
.nj-k--next { font-size: calc(var(--nj-font) * 0.9); color: #6d5d50; }

/* 提词器 */
.nj-prompt {
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  padding: 0 16px;
  font-size: var(--nj-font);
}
.nj-prompt__pad--end { height: 60%; }
.nj-pheader { padding-top: 0.6em; }
.nj-xlink { margin: 0.2em 0 0.8em; text-align: center; font-size: 0.6em; }
.nj-xlink a, .nj-note a { color: #8a4a1c; }
.nj-measure {
  position: absolute;
  left: 0;
  top: 0;
  visibility: hidden;
  pointer-events: none;
  font-size: var(--nj-font);
  z-index: -1;
}

/* 书页 */
.nj-book { flex-direction: column; background: #fffaf2; }
.nj-book__page {
  flex: 1;
  min-height: 0;
  overflow: hidden;
  padding: 14px 20px;
  font-size: var(--nj-font);
}
.nj-book__nav {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 12px;
  border-top: 1px solid rgba(122, 86, 51, 0.16);
  font-family: 'Noto Sans SC', system-ui, sans-serif;
  font-size: 0.85rem;
  color: #756558;
}
.nj-book__nav button:disabled { opacity: 0.4; cursor: default; }

/* 横屏：左卡拉OK、右书页 */
.nj-vt-land { display: none; }
@media (orientation: landscape) and (min-width: 700px) {
  .nj-viewtoggle .nj-vt-port { display: none; }
  .nj-viewtoggle .nj-vt-land { display: inline-block; }
  /* 右边书页已有经题块，左栏不重复，佛像保持大小 */
  .nj-kheader { display: none; }
  .nj-pic { flex: 0 0 42%; max-height: none; }
  .nj-kline { flex: 1 1 0; min-height: 0; }
  .nj-reader .nj-karaoke { display: flex; flex: 0 0 42%; border-right: 1px solid rgba(122, 86, 51, 0.2); }
  .nj-reader .nj-prompt { display: none; }
  .nj-reader .nj-book { display: flex; }
}

/* 全文（默认）：整页往下滚，只显示提词器那一栏的整篇经文，不高亮念到哪里 */
.nj-reader.nj-full { height: auto; min-height: 100vh; min-height: 100dvh; overflow: visible; }
.nj-reader.nj-full .nj-bar { flex-wrap: wrap; }
.nj-reader.nj-full .nj-title { order: 5; flex: 1 1 100%; white-space: normal; font-size: 1.35rem; padding: 2px 0; }
.nj-reader.nj-full .nj-viewtoggle { margin-left: auto; }
.nj-reader.nj-full .nj-stage { display: block; }
.nj-reader.nj-full .nj-karaoke,
.nj-reader.nj-full .nj-book { display: none; }
.nj-reader.nj-full .nj-prompt { display: block; overflow: visible; max-width: 46em; margin: 0 auto; }
.nj-reader.nj-full .nj-prompt__pad--end { display: none; }
.nj-reader.nj-full .nj-ln.now { background: none; }
.nj-reader.nj-full :deep(.sl-ch.done),
.nj-reader.nj-full :deep(.sl-ch.cur) { color: inherit; }
.nj-reader.nj-full :deep(.sl-ch.done rt) { color: var(--nj-py, #9a8a7a); }
.nj-reader.nj-full .nj-controls { position: sticky; bottom: 0; z-index: 4; }
.nj-reader.nj-full .nj-resume { position: fixed; }
.nj-reader.nj-full :deep(.nj-hd),
.nj-reader.nj-full .nj-ln { scroll-margin-top: 16px; }
.nj-more {
  max-width: 46em;
  margin: 8px auto 0;
  padding: 18px 16px 28px;
  border-top: 1px solid rgba(122, 86, 51, 0.18);
  font-family: 'Noto Sans SC', system-ui, sans-serif;
}
.nj-more h2 { margin: 0 0 10px; font-size: 1.05rem; color: #5a2a1a; }
.nj-more ul { display: flex; flex-wrap: wrap; gap: 8px 16px; margin: 0 0 14px; padding: 0; list-style: none; }
.nj-more a { color: #8a4a1c; }
.nj-more p { display: flex; flex-wrap: wrap; gap: 8px 16px; margin: 0; font-size: 0.92rem; }

.nj-status {
  margin: 0;
  padding: 6px 14px;
  font-family: 'Noto Sans SC', system-ui, sans-serif;
  font-size: 0.88rem;
  color: #6d5d50;
  background: #fbf4e8;
  border-top: 1px solid rgba(122, 86, 51, 0.12);
}
.nj-status.err { color: #8a2a1a; }

.nj-resume {
  position: absolute;
  left: 50%;
  bottom: 84px;
  transform: translateX(-50%);
  width: min(92vw, 460px);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 12px 14px;
  border-radius: 14px;
  background: #fffaf2;
  box-shadow: 0 12px 36px rgba(72, 42, 18, 0.2);
  font-family: 'Noto Sans SC', system-ui, sans-serif;
  font-size: 0.92rem;
  z-index: 5;
}
.nj-resume span { flex: 1 1 100%; }

.nj-controls {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  padding: 8px 12px;
  padding-bottom: max(8px, env(safe-area-inset-bottom));
  background: #fffaf2;
  border-top: 1px solid rgba(122, 86, 51, 0.18);
  font-family: 'Noto Sans SC', system-ui, sans-serif;
}
.nj-go {
  font: inherit;
  font-weight: 700;
  padding: 8px 20px;
  border-radius: 999px;
  border: none;
  background: #a3261c;
  color: #fff8ec;
  cursor: pointer;
}
.nj-go.on { background: #6d5d50; }
.nj-chips { display: flex; gap: 4px; }
.nj-step { display: flex; gap: 4px; }
.nj-step button { padding: 6px 14px; font-size: 1.05rem; line-height: 1; }
.nj-gear { margin-left: auto; }
.nj-gear--after { margin-left: 0; }
.nj-tocbtn { font: inherit; font-family: 'Noto Sans SC', system-ui, sans-serif; font-size: 0.9rem; padding: 6px 12px; border-radius: 999px; border: 1px solid rgba(178, 126, 54, 0.4); background: #fffaf2; color: #392b24; cursor: pointer; white-space: nowrap; }
.nj-tocbtn[aria-expanded='true'] { background: #f1dfbf; }
.nj-pagejump { display: flex; align-items: center; gap: 4px; margin: 0; }
.nj-pagejump input {
  width: 3.6em;
  padding: 3px 4px;
  border: 1px solid rgba(178, 126, 54, 0.45);
  border-radius: 8px;
  background: #fffdf8;
  font: inherit;
  text-align: center;
  color: #392b24;
}
.nj-settings {
  position: absolute;
  right: 8px;
  bottom: calc(100% + 6px);
  width: min(94vw, 380px);
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px;
  border-radius: 16px;
  background: #fffaf2;
  box-shadow: 0 16px 40px rgba(72, 42, 18, 0.22);
  z-index: 6;
}
.nj-row { display: flex; align-items: center; gap: 10px; font-size: 0.9rem; }
.nj-row > span { flex: 0 0 4.5em; color: #756558; }
.nj-row input[type='range'] { flex: 1; accent-color: #b5832f; }
.nj-row b { font-weight: 500; min-width: 4.5em; text-align: right; }
.nj-note { margin: 0; font-size: 0.8rem; color: #9a8a7a; }

/* 提词器阅读线（上方三分之一处）和「从这里开始」 */
.nj-here {
  position: absolute;
  left: 0;
  right: 0;
  top: 33.33%;
  z-index: 3;
  height: 0;
  border-top: 1px dashed rgba(163, 38, 28, 0.45);
  pointer-events: none;
  font-family: 'Noto Sans SC', system-ui, sans-serif;
}
.nj-here button {
  position: absolute;
  right: 8px;
  top: 0;
  transform: translateY(-50%);
  pointer-events: auto;
  padding: 7px 14px;
  border: none;
  border-radius: 999px;
  background: #a3261c;
  color: #fff8ec;
  font: inherit;
  font-size: 0.88rem;
  font-weight: 600;
  box-shadow: 0 6px 18px rgba(72, 42, 18, 0.25);
  cursor: pointer;
}
@media (orientation: landscape) and (min-width: 700px) {
  .nj-here { display: none; }
}
/* 点字后的小气泡 */
.nj-picktip {
  position: fixed;
  z-index: 30;
  transform: translateX(-50%);
  padding: 7px 14px;
  border: none;
  border-radius: 999px;
  background: #392b24;
  color: #fff8ec;
  font-family: 'Noto Sans SC', system-ui, sans-serif;
  font-size: 0.86rem;
  white-space: nowrap;
  box-shadow: 0 8px 22px rgba(40, 24, 10, 0.3);
  cursor: pointer;
}
/* 进度滑杆 */
.nj-seek {
  position: relative;
  padding: 4px 14px 2px;
  background: #fffaf2;
  border-top: 1px solid rgba(122, 86, 51, 0.12);
  font-family: 'Noto Sans SC', system-ui, sans-serif;
}
.nj-seek input { display: block; width: 100%; margin: 0; accent-color: #b5832f; height: 26px; }
.nj-seek__tip {
  position: absolute;
  bottom: calc(100% + 4px);
  transform: translateX(-50%);
  z-index: 8;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  width: max-content;
  max-width: min(260px, 92vw);
  padding: 7px 12px;
  border-radius: 12px;
  background: #392b24;
  color: #fff8ec;
  box-shadow: 0 8px 22px rgba(40, 24, 10, 0.3);
  pointer-events: none;
}
.nj-seek__tip b { font-family: 'Noto Serif SC', 'Songti SC', serif; font-weight: 600; font-size: 0.95rem; white-space: nowrap; }
.nj-seek__tip small { color: #e8d6b8; font-size: 0.76rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
.nj-resume button { padding: 6px 12px; }
/* 跟读时底下多了一条滑杆：续读框再往上一点，别压住滑杆 */
.nj-reader:not(.nj-full) .nj-resume { bottom: 124px; }

@media (max-width: 420px) {
  /* 跟读时顶栏放不下：经名本来就被挤成一两个字，干脆不显示，留给「目录」「第几遍」 */
  .nj-reader:not(.nj-full) .nj-bar { gap: 6px; padding-left: 8px; padding-right: 8px; }
  .nj-reader:not(.nj-full) .nj-title { display: none; }
  .nj-reader:not(.nj-full) .nj-viewtoggle { margin-left: auto; }
  .nj-tocbtn { padding: 6px 8px; font-size: 0.82rem; }
  .nj-controls { gap: 5px; padding-left: 8px; padding-right: 8px; }
  .nj-chips { gap: 2px; }
  .nj-viewtoggle button,
  .nj-chips button,
  .nj-gear { padding: 6px 8px; font-size: 0.82rem; }
  .nj-step button { padding: 6px 9px; }
  .nj-go { padding: 8px 12px; }
}
</style>
