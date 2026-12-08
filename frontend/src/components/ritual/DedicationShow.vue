<script setup>
// 礼佛页「回向」三段组合动画：升（心愿化光升起）→ 亮（佛光普照）→ 落（天雨曼陀罗华）。
// 两张画布叠在舞台最上层（按钮之下）：
//   glow 画布用 mix-blend-mode: screen，专画头光、身光、光芒、暖金罩光、金色光点——光只会把下面提亮，不会盖死；
//   front 画布正常叠加，画祥云、心愿金字、花瓣——这些要有实体感。
// 所有元素都按「时间 t 的解析式」算位置，不靠逐帧累加，掉帧或切后台回来也不会乱。
// V10 原有的佛像动作 + 手中莲花光效由 PrayerStage 在 cue 时刻启动，这里只负责跟着它的镜头推拉对齐光环。
import { ref, onBeforeUnmount } from 'vue'

const props = defineProps({
  // 返回当前显示的佛像 <img>，用来量佛头位置、抠佛像剪影
  getImage: { type: Function, required: true },
  // 返回 V10 当前的 { t, camera }，V10 推镜头时头光要跟着走
  getV10: { type: Function, default: null },
})

const glowCanvas = ref(null)
const frontCanvas = ref(null)
const active = ref(false)

// ── 时间轴（秒）──────────────────────────────────────────────
const T = {
  rise0: 0.25, rise1: 2.2,      // 心愿托云升起
  absorb0: 1.85, absorb1: 2.5,  // 飞进背光化开
  v10: 2.15,                    // 启动 V10 佛像动作 + 莲花光效（其音效峰值在 V10 内 1.28 秒 ≈ 全局 3.43 秒）
  halo0: 2.25, halo1: 3.0,      // 头光亮起
  aura0: 2.5, aura1: 3.3,       // 身光亮起
  rays0: 3.0, rays1: 4.0,       // 光芒放射铺满
  raysOut0: 4.9, raysOut1: 6.3,
  veil0: 3.9, veilPeak: 4.7, veil1: 6.1, // 整屏暖金
  petals0: 4.3,                 // 花雨开始
  fade0: 7.3, total: 8.0,       // 收尾淡出
}
const DEFAULT_WISH = '愿以此功德，普及于一切'

// ── 小工具 ─────────────────────────────────────────────────
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v))
const mix = (a, b, u) => a + (b - a) * u
const smooth = (v) => { v = clamp(v); return v * v * (3 - 2 * v) }
const ease5 = (v) => { v = clamp(v); return v * v * v * (v * (v * 6 - 15) + 10) }
const easeInOut = (v) => { v = clamp(v); return v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2 }
const range = (t, a, b) => clamp((t - a) / (b - a))
function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}
function makeCanvas(w, h) {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h))
  return c
}
const SERIF = '"Noto Serif SC","Source Han Serif SC","Songti SC","STSong","SimSun",serif'

function shortenWish(text) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim()
  if (!clean) return DEFAULT_WISH
  const chars = Array.from(clean)
  return chars.length > 20 ? chars.slice(0, 20).join('') + '…' : clean
}

// ── 预渲染素材（只做一次）────────────────────────────────────
let sprites = null
function glowSprite(rgb, size = 64) {
  const c = makeCanvas(size, size), g = c.getContext('2d'), r = size / 2
  const gr = g.createRadialGradient(r, r, 0, r, r, r)
  gr.addColorStop(0, `rgba(${rgb},1)`)
  gr.addColorStop(0.18, `rgba(${rgb},.75)`)
  gr.addColorStop(0.45, `rgba(${rgb},.22)`)
  gr.addColorStop(1, `rgba(${rgb},0)`)
  g.fillStyle = gr; g.fillRect(0, 0, size, size)
  return c
}
// 曼陀罗华花瓣：心形缺口的长瓣，基部暖金，瓣身珠白，瓣尖微粉，带高光与叶脉
function petalPath(g) {
  g.beginPath()
  g.moveTo(0, 46)
  g.bezierCurveTo(-30, 30, -40, -16, -21, -41)
  g.quadraticCurveTo(-9, -54, 0, -39)
  g.quadraticCurveTo(9, -54, 21, -41)
  g.bezierCurveTo(40, -16, 30, 30, 0, 46)
  g.closePath()
}
function paintPetal(g, pal, back) {
  petalPath(g)
  const fill = g.createRadialGradient(0, 44, 2, 0, 20, 96)
  fill.addColorStop(0, pal.base)
  fill.addColorStop(0.3, pal.main)
  fill.addColorStop(0.72, pal.main)
  fill.addColorStop(1, pal.tip)
  g.fillStyle = fill; g.fill()
  g.save(); petalPath(g); g.clip()
  // 侧向高光，让瓣面有弧度
  const hl = g.createLinearGradient(-30, 0, 30, 0)
  hl.addColorStop(0, 'rgba(255,255,255,0)')
  hl.addColorStop(0.38, back ? 'rgba(255,255,255,.08)' : 'rgba(255,255,255,.42)')
  hl.addColorStop(0.62, 'rgba(255,255,255,0)')
  g.fillStyle = hl; g.fillRect(-45, -60, 90, 110)
  // 叶脉
  g.strokeStyle = pal.vein; g.lineWidth = 1.1
  for (const k of [-1, 0, 1]) {
    g.beginPath(); g.moveTo(0, 42); g.quadraticCurveTo(k * 14, 0, k * 13, -34); g.stroke()
  }
  if (back) { g.fillStyle = 'rgba(110,50,25,.2)'; g.fillRect(-45, -60, 90, 110) }
  g.restore()
  petalPath(g); g.strokeStyle = pal.rim; g.lineWidth = 1.4; g.stroke()
}
function paintFlower(g, pal, back) {
  for (let i = 0; i < 5; i++) {
    g.save(); g.rotate(i * Math.PI * 2 / 5); g.translate(0, -21); g.scale(0.5, 0.5); paintPetal(g, pal, back); g.restore()
  }
  const core = g.createRadialGradient(0, 0, 0, 0, 0, 11)
  core.addColorStop(0, '#fff6cf'); core.addColorStop(0.5, '#f1c25a'); core.addColorStop(1, 'rgba(190,120,30,0)')
  g.fillStyle = core; g.beginPath(); g.arc(0, 0, 11, 0, Math.PI * 2); g.fill()
  g.fillStyle = '#ffe9a8'
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.beginPath(); g.arc(Math.cos(a) * 7, Math.sin(a) * 7, 1.6, 0, Math.PI * 2); g.fill() }
}
const PALETTES = [
  { base: '#f2c28a', main: '#fff5e8', tip: '#f6c4bb', vein: 'rgba(205,140,105,.16)', rim: 'rgba(196,120,90,.32)' }, // 珠白微粉
  { base: '#e7a44a', main: '#fdebc4', tip: '#f7cf83', vein: 'rgba(190,130,50,.18)', rim: 'rgba(170,110,40,.38)' },  // 鎏金
  { base: '#ee9c86', main: '#ffe6df', tip: '#ec9aa0', vein: 'rgba(190,90,90,.16)', rim: 'rgba(170,70,70,.32)' },     // 浅绯
]
const BLURS = [0, 2.2, 5]
function buildSprites() {
  const canFilter = 'filter' in CanvasRenderingContext2D.prototype
  const petals = [] // [shape][palette][back][blur]
  for (const shape of [0, 1]) {
    petals[shape] = PALETTES.map((pal) => [false, true].map((back) => {
      const base = makeCanvas(128, 128), g = base.getContext('2d')
      g.translate(64, 64); g.scale(shape ? 1.02 : 1.05, shape ? 1.02 : 1.05)
      shape ? paintFlower(g, pal, back) : paintPetal(g, pal, back)
      return BLURS.map((b) => {
        if (!b || !canFilter) return base
        const c = makeCanvas(128, 128), cg = c.getContext('2d')
        cg.filter = `blur(${b}px)`; cg.drawImage(base, 0, 0)
        return c
      })
    }))
  }
  sprites = {
    petals,
    gold: glowSprite('255,214,140'),
    white: glowSprite('255,246,222'),
    amber: glowSprite('255,170,70'),
    cloud: buildCloud(),
  }
}
// 祥云：体积感的云团 + 鎏金如意卷纹
function buildCloud() {
  const W = 640, H = 280, c = makeCanvas(W, H), g = c.getContext('2d')
  // 云体先画在单独画布上整体柔化，避免一个个圆球的边
  const body = makeCanvas(W, H), b = body.getContext('2d')
  const R = rng(7)
  const puffs = []
  // 主团：中间高、两头低的拱形，外加左右拖出的云尾
  for (let i = 0; i < 26; i++) {
    const u = i / 25, x = mix(150, 490, u) + (R() - 0.5) * 18
    const arch = Math.sin(u * Math.PI)
    puffs.push([x, 176 - arch * 52 + (R() - 0.5) * 16, 24 + arch * 34 + R() * 10])
  }
  for (let i = 0; i < 9; i++) {
    const u = i / 8
    puffs.push([mix(70, 170, u), 196 - u * 8, 8 + u * 16], [mix(570, 470, u), 196 - u * 8, 8 + u * 16])
  }
  // 底部暖琥珀阴影，给云团厚度
  for (const [x, y, r] of puffs) {
    const gr = b.createRadialGradient(x, y + r * 0.45, 0, x, y + r * 0.45, r * 1.2)
    gr.addColorStop(0, 'rgba(196,112,40,.32)'); gr.addColorStop(1, 'rgba(196,112,40,0)')
    b.fillStyle = gr; b.fillRect(x - r * 1.3, y - r, r * 2.6, r * 2.8)
  }
  for (const [x, y, r] of puffs) {
    const gr = b.createRadialGradient(x - r * 0.2, y - r * 0.35, r * 0.05, x, y, r)
    gr.addColorStop(0, 'rgba(255,253,246,.62)')
    gr.addColorStop(0.55, 'rgba(255,236,200,.4)')
    gr.addColorStop(1, 'rgba(245,200,130,0)')
    b.fillStyle = gr; b.beginPath(); b.arc(x, y, r, 0, Math.PI * 2); b.fill()
  }
  // 顶上一层受光边
  b.globalCompositeOperation = 'source-atop'
  const lit = b.createLinearGradient(0, 100, 0, 220)
  lit.addColorStop(0, 'rgba(255,255,250,.55)'); lit.addColorStop(0.5, 'rgba(255,240,210,0)'); lit.addColorStop(1, 'rgba(190,110,40,.25)')
  b.fillStyle = lit; b.fillRect(0, 0, W, H)
  b.globalCompositeOperation = 'source-over'
  if ('filter' in g) g.filter = 'blur(3px)'
  g.drawImage(body, 0, 0)
  g.filter = 'none'
  // 鎏金卷纹
  const gold = g.createLinearGradient(0, 80, 0, 240)
  gold.addColorStop(0, '#fff4cc'); gold.addColorStop(0.45, '#f0c25e'); gold.addColorStop(0.75, '#c8892c'); gold.addColorStop(1, '#ffe39c')
  g.strokeStyle = gold; g.lineCap = 'round'
  g.shadowColor = 'rgba(255,190,80,.85)'; g.shadowBlur = 12
  const spiral = (cx, cy, r0, dir, turns, startA) => {
    g.beginPath()
    const n = 90
    for (let i = 0; i <= n; i++) {
      const u = i / n, a = startA + dir * u * turns * Math.PI * 2, r = r0 * (1 - u * 0.82)
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r
      i ? g.lineTo(x, y) : g.moveTo(x, y)
    }
    g.stroke()
  }
  g.lineWidth = 4.2
  spiral(150, 182, 30, 1, 1.35, Math.PI * 0.5)
  spiral(490, 182, 30, -1, 1.35, Math.PI * 0.5)
  g.lineWidth = 3.4
  spiral(268, 116, 24, 1, 1.2, Math.PI * 0.9)
  spiral(372, 108, 26, -1, 1.2, Math.PI * 0.1)
  // 云脚：一道起伏的金线
  g.lineWidth = 3
  g.beginPath(); g.moveTo(150, 212)
  g.bezierCurveTo(210, 236, 260, 206, 320, 226)
  g.bezierCurveTo(380, 246, 430, 206, 490, 212)
  g.stroke()
  g.lineWidth = 1.6; g.globalAlpha = 0.7
  g.beginPath(); g.moveTo(200, 236); g.bezierCurveTo(260, 252, 380, 252, 440, 236); g.stroke()
  return c
}

// ── 佛像分析：从透明通道量出佛头和身形（按图片缓存）───────────────
// 2026-12-08 David：地藏放光没对准额头。自动找头在头冠、发髻、背后圆光盘上会定偏，
// 所以 24 个造型逐张校准了眉心位置 [x, y, 头半径]（占整图宽/高的比例），有校准的优先用；
// 以后新加的佛像图没有校准，才退回自动找头。
const HEAD_FIX = {
  'a1-20260906': [0.5042, 0.13, 0.0778],
  'a2-20260906': [0.5, 0.1292, 0.0667],
  'a3-20260906': [0.5042, 0.132, 0.0667],
  'a4-20260906': [0.5, 0.1229, 0.0781],
  'a5-20260906': [0.5021, 0.1496, 0.0481],
  'a6-20260906': [0.4833, 0.1299, 0.0556],
  'a7-20260906': [0.5021, 0.1539, 0.0481],
  'a8-20260906': [0.5014, 0.2724, 0.0774],
  'a1-gilt-20261024': [0.5062, 0.1718, 0.0593],
  'a1-jade-nianhua-20261024': [0.5083, 0.1643, 0.0593],
  'a2-mituo-20261024': [0.5062, 0.1506, 0.0593],
  'a2-standing-20261024': [0.5312, 0.0915, 0.063],
  'a3-blue-bowl-20261024': [0.4979, 0.1434, 0.0667],
  'a3-gilt-fruit-20261024': [0.5, 0.1231, 0.063],
  'a3-standard-20261024': [0.4979, 0.1264, 0.063],
  'a4-budai-sack-20261024': [0.5167, 0.1102, 0.08],
  'a4-crowned-20261024': [0.5, 0.1412, 0.0812],
  'a5-lion-sword-20261024': [0.5083, 0.1841, 0.0556],
  'a5-lotus-sword-20261024': [0.5042, 0.2032, 0.0667],
  'a6-lotus-casket-20261024': [0.5, 0.1201, 0.0593],
  'a6-six-tusk-20261024': [0.5083, 0.117, 0.063],
  'a7-water-moon-20261024': [0.5146, 0.1368, 0.0481],
  'a7-white-standing-20261024': [0.4958, 0.1299, 0.0444],
  'a8-five-crown-20261024': [0.4948, 0.2374, 0.0819],
  'a8-monk-standing-20261024': [0.5083, 0.1291, 0.037],
}
function headFix(src) {
  const name = (src || '').split('?')[0].split('/').pop().replace(/\.\w+$/, '')
  return HEAD_FIX[name]
}
const figureCache = new Map()
function analyzeFigure(img) {
  const key = img.currentSrc || img.src
  if (figureCache.has(key)) return figureCache.get(key)
  const iw = img.naturalWidth, ih = img.naturalHeight
  let result = { top: 0.06, bottom: 0.98, left: 0.3, right: 0.7, headX: 0.5, headY: 0.17, headR: 0.075 }
  try {
    const sw = 240, sh = Math.max(1, Math.round(240 * ih / iw))
    const c = makeCanvas(sw, sh), g = c.getContext('2d', { willReadFrequently: true })
    g.drawImage(img, 0, 0, sw, sh)
    const data = g.getImageData(0, 0, sw, sh).data
    // 每行切成若干段连续不透明像素（容许 2 像素小缺口）
    const runs = Array.from({ length: sh }, () => [])
    let top = -1, bottom = -1, left = sw, right = -1
    for (let y = 0; y < sh; y++) {
      let start = -1, last = -10
      for (let x = 0; x < sw; x++) {
        if (data[(y * sw + x) * 4 + 3] <= 60) continue
        if (x - last > 3) { if (start >= 0) runs[y].push([start, last - start + 1]); start = x }
        last = x
        left = Math.min(left, x); right = Math.max(right, x)
      }
      if (start >= 0) runs[y].push([start, last - start + 1])
      if (runs[y].length) { if (top < 0) top = y; bottom = y }
    }
    const opaqueBackground = top <= 1 && bottom >= sh - 2 && left <= 1 && right >= sw - 2
    if (top >= 0 && !opaqueBackground) {
      const fh = bottom - top
      const median = (a) => { const s = [...a].sort((p, q) => p - q); return s.length ? s[s.length >> 1] : 0 }
      // 身体主干的中线：取身高 35%–65% 处每行最宽那段的中点
      const mids = []
      for (let y = Math.round(top + fh * 0.35); y <= Math.round(top + fh * 0.65); y++) {
        const widest = runs[y].reduce((m, r) => (r[1] > (m?.[1] || 0) ? r : m), null)
        if (widest) mids.push(widest[0] + widest[1] / 2)
      }
      const bodyX = mids.length ? median(mids) : (left + right) / 2
      // 每行只看压在主干中线上（或离它很近）的那段——举过头顶的宝剑、锡杖头就不会被当成佛头
      const pick = (y) => {
        let best = null, bestD = Infinity
        for (const r of runs[y]) {
          const d = bodyX < r[0] ? r[0] - bodyX : bodyX > r[0] + r[1] ? bodyX - r[0] - r[1] : 0
          if (d < bestD) { bestD = d; best = r }
        }
        return best && bestD <= fh * 0.05 ? best : null
      }
      let headTop = top
      while (headTop < bottom && !((pick(headTop)?.[1] || 0) >= fh * 0.045)) headTop++
      const centers = [], spans = []
      for (let y = Math.round(headTop + fh * 0.015); y <= Math.round(headTop + fh * 0.075); y++) {
        const r = pick(y)
        if (!r) continue
        centers.push(r[0] + r[1] / 2)
        spans.push(r[1])
      }
      const headX = centers.length ? median(centers) : bodyX
      const headR = clamp(median(spans) / 2, fh * 0.035, fh * 0.085)
      result = {
        top: top / sh, bottom: bottom / sh, left: left / sw, right: right / sw,
        headX: headX / sw, headY: (headTop + headR * 1.1) / sh, headR: headR / sh,
      }
    }
  } catch { /* 跨域或解码失败：用默认值 */ }
  const fix = headFix(key)
  if (fix) result = { ...result, headX: fix[0], headY: fix[1], headR: fix[2] }
  figureCache.set(key, result)
  return result
}

// 与 V10 一致的 object-fit 计算：得到佛像图在画布里的 [x, y, w, h]（CSS 像素）
function imageRect(img, canvas) {
  const imageBox = img.getBoundingClientRect()
  const canvasBox = canvas.getBoundingClientRect()
  const css = getComputedStyle(img)
  const px = (n) => parseFloat(css[n]) || 0
  const sx = img.offsetWidth ? imageBox.width / img.offsetWidth : 1
  const sy = img.offsetHeight ? imageBox.height / img.offsetHeight : 1
  const left = (px('borderLeftWidth') + px('paddingLeft')) * sx
  const top = (px('borderTopWidth') + px('paddingTop')) * sy
  const boxW = Math.max(1, imageBox.width - left - (px('borderRightWidth') + px('paddingRight')) * sx)
  const boxH = Math.max(1, imageBox.height - top - (px('borderBottomWidth') + px('paddingBottom')) * sy)
  const iw = img.naturalWidth || 1672, ih = img.naturalHeight || 941
  let w = boxW, h = boxH
  if (css.objectFit === 'contain' || css.objectFit === 'scale-down') {
    const s = Math.min(boxW / iw, boxH / ih)
    w = iw * s; h = ih * s
  }
  const pos = (css.objectPosition || '50% 50%').split(/\s+/)
  const at = (v, avail) => {
    const k = { left: 0, top: 0, center: 0.5, right: 1, bottom: 1 }
    if (v in k) return avail * k[v]
    if (String(v).endsWith('%')) return avail * parseFloat(v) / 100
    if (String(v).endsWith('px')) return parseFloat(v)
    return avail * 0.5
  }
  return [imageBox.left - canvasBox.left + left + at(pos[0], boxW - w), imageBox.top - canvasBox.top + top + at(pos[1] || '50%', boxH - h), w, h]
}

// ── 播放状态 ──────────────────────────────────────────────
let raf = 0
let run = null

function stop() {
  cancelAnimationFrame(raf); raf = 0
  if (run) { const r = run; run = null; r.resolve('cancelled') }
  active.value = false
  for (const c of [glowCanvas.value, frontCanvas.value]) {
    c?.getContext('2d')?.clearRect(0, 0, c.width, c.height)
  }
}

function play({ wish, onCue } = {}) {
  stop()
  const glow = glowCanvas.value?.getContext('2d')
  const front = frontCanvas.value?.getContext('2d')
  const img = props.getImage?.()
  if (!glow || !front || !img) return Promise.reject(new Error('回向动画不可用'))
  if (!sprites) buildSprites()
  let resolve
  const promise = new Promise((res) => { resolve = res })
  run = { resolve, start: performance.now(), wish: shortenWish(wish), onCue, cued: false, text: null, layout: null, img }
  active.value = true
  const tick = (now) => {
    if (!run) return
    const t = (now - run.start) / 1000
    if (!run.cued && t >= T.v10) { run.cued = true; try { run.onCue?.() } catch { /* V10 起不来不影响本动画 */ } }
    try { render(t) } catch (error) { console.error(error); const r = run; stop(); r?.resolve('error'); return }
    if (t >= T.total) { const r = run; run = null; stop(); r.resolve('completed'); return }
    raf = requestAnimationFrame(tick)
  }
  raf = requestAnimationFrame(tick)
  return promise
}
defineExpose({ play, stop })
onBeforeUnmount(stop)

// 画布尺寸跟舞台走；布局（佛头位置、文字、花瓣）尺寸变了就重算
function syncSize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const c = glowCanvas.value
  const W = c.clientWidth, H = c.clientHeight
  for (const el of [glowCanvas.value, frontCanvas.value]) {
    const bw = Math.round(W * dpr), bh = Math.round(H * dpr)
    if (el.width !== bw || el.height !== bh) { el.width = bw; el.height = bh }
  }
  return { W, H, dpr }
}

function buildLayout(W, H, dpr) {
  const img = run.img
  const rect = imageRect(img, glowCanvas.value)
  const fig = analyzeFigure(img)
  const [rx, ry, rw, rh] = rect
  const head = { x: rx + fig.headX * rw, y: ry + fig.headY * rh, r: fig.headR * rh }
  const figTop = ry + fig.top * rh, figBottom = ry + fig.bottom * rh
  const figW = (fig.right - fig.left) * rw, figH = figBottom - figTop
  const narrow = W < 600
  // 供台位置：从 AltarLayer 的 .altar 取，取不到就用舞台下部
  let landTop = H * 0.8, landBottom = H * 0.95
  const altar = glowCanvas.value.parentElement?.querySelector('.altar')
  if (altar) {
    const a = altar.getBoundingClientRect(), s = glowCanvas.value.getBoundingClientRect()
    if (a.height > 4) { landTop = a.top - s.top + a.height * 0.3; landBottom = Math.min(H * 0.98, a.bottom - s.top - a.height * 0.05) }
  }
  // 心愿金字
  const fontSize = narrow ? clamp(W * 0.056, 16, 24) : clamp(W * 0.028, 18, 34)
  const maxLine = Math.min(W * (narrow ? 0.8 : 0.6), fontSize * 11.5)
  const text = buildText(run.wish, fontSize, maxLine, dpr)
  const cloudW = narrow ? clamp(W * 0.68, 220, 380) : clamp(Math.max(text.w * 1.25, W * 0.3), 260, 460)
  const R = rng(20261206)
  // 上升途中洒下的金色光尘
  const trail = Array.from({ length: narrow ? 110 : 160 }, (_, i) => ({
    ts: T.rise0 + 0.05 + i * ((T.absorb0 - T.rise0) / (narrow ? 110 : 160)),
    ox: (R() - 0.5) * 0.8, oy: R() * 0.25, vx: (R() - 0.5) * 22, vy: 18 + R() * 40, life: 0.7 + R() * 0.6, size: 2 + R() * 5,
  }))
  // 化开时向头光螺旋汇聚的光点
  const swirl = Array.from({ length: 48 }, () => ({ a: R() * Math.PI * 2, r: 0.6 + R() * 1.2, d: R() * 0.25, size: 3 + R() * 6, spin: 1.5 + R() * 2 }))
  // 光芒：细锐主光 + 宽柔体积光交错
  const rayCount = narrow ? 30 : 40
  const rays = Array.from({ length: rayCount }, (_, i) => ({
    a: (i / rayCount) * Math.PI * 2 + (R() - 0.5) * 0.06,
    w: i % 2 ? 0.035 + R() * 0.03 : 0.007 + R() * 0.01,
    soft: i % 2 === 1, len: 0.75 + R() * 0.45, ph: R() * Math.PI * 2, tw: 1.5 + R() * 2.5,
  }))
  // 佛光里浮起的金色微尘
  const motes = Array.from({ length: narrow ? 40 : 60 }, () => ({
    x: R(), y: R(), ts: T.halo0 + R() * 2.4, life: 1.6 + R() * 1.8, size: 2 + R() * 4, vy: 10 + R() * 26,
  }))
  // 花瓣：z 为远近（0 远、1 近）
  const count = narrow ? 84 : 130
  const petals = Array.from({ length: count }, () => {
    const z = R()
    const near = z > 0.86, far = z < 0.3
    const size = (far ? mix(7, 12, R()) : near ? mix(30, 46, R()) : mix(13, 24, R()))
    // 中景花瓣里约一半会落到供台上：让它们早一点出发、起点靠上半屏，保证收尾前能落定
    const lands = !near && !far && R() < 0.5
    const ts = T.petals0 + (lands ? R() * 0.5 : R() * 1.4)
    const y0 = lands ? mix(-0.12, 0.3, R()) * H : mix(-0.5, 0.25, R()) * H
    return {
      z, size, lands, ts, y0,
      x: R() * W,
      vy: H * (far ? 0.26 : near ? 0.58 : 0.42) * (0.85 + R() * 0.3),
      sway: (8 + R() * 22) * (near ? 1.6 : 1), swayF: 0.6 + R() * 0.9, ph: R() * Math.PI * 2,
      rot: R() * Math.PI * 2, rotV: (R() - 0.5) * 2.2, flipF: 1.2 + R() * 2.4, flipPh: R() * Math.PI * 2,
      shape: R() < 0.22 ? 1 : 0, pal: Math.floor(R() * 3), blur: far ? 1 : near ? 2 : 0,
      alpha: far ? 0.62 : near ? 0.92 : 0.96,
      landY: mix(landTop, landBottom, R()),
    }
  })
  return { W, H, dpr, rect, head, figTop, figBottom, figW, figH, text, cloudW, trail, swirl, rays, motes, petals, narrow }
}

// 心愿金字：鎏金渐变 + 柔光 + 深色细描边，单独预渲染
function buildText(wish, fontSize, maxLine, dpr) {
  const probe = makeCanvas(4, 4).getContext('2d')
  probe.font = `700 ${fontSize}px ${SERIF}`
  // 均分换行：先算要几行，再按字数平均切，避免最后一行只剩一两个字；标点不放行首
  const chars = Array.from(wish)
  const n = Math.max(1, Math.ceil(probe.measureText(wish).width / maxLine))
  const per = Math.ceil(chars.length / n)
  const lines = []
  const PUNCT = '，。、！？；：…）」'
  for (let i = 0; i < chars.length;) {
    let end = Math.min(chars.length, i + per)
    // 附近（前后 3 字内）有标点就在标点后断开，少拆词语；断开后这一行不能超宽
    if (end < chars.length) {
      for (const d of [0, -1, 1, -2, 2, -3, 3]) {
        const k = end + d
        if (k > i + 1 && k < chars.length && PUNCT.includes(chars[k - 1]) && probe.measureText(chars.slice(i, k).join('')).width <= maxLine
          && probe.measureText(chars.slice(k).join('')).width <= maxLine * (n - lines.length - 1 || 1)) { end = k; break }
      }
    }
    while (end < chars.length && PUNCT.includes(chars[end])) end++
    lines.push(chars.slice(i, end).join(''))
    i = end
  }
  const lh = fontSize * 1.42
  const w = Math.max(...lines.map((l) => probe.measureText(l).width))
  const pad = fontSize * 1.1
  const cw = w + pad * 2, ch = lines.length * lh + pad * 2
  const c = makeCanvas(cw * dpr, ch * dpr), g = c.getContext('2d')
  g.scale(dpr, dpr)
  g.font = `700 ${fontSize}px ${SERIF}`
  g.textAlign = 'center'; g.textBaseline = 'middle'
  g.lineJoin = 'round'
  const xs = cw / 2, y0 = pad + lh / 2
  // 外发光
  g.save()
  g.shadowColor = 'rgba(255,176,64,.95)'; g.shadowBlur = fontSize * 0.75
  g.fillStyle = 'rgba(255,200,110,.9)'
  lines.forEach((l, i) => g.fillText(l, xs, y0 + i * lh))
  g.shadowBlur = fontSize * 0.3
  lines.forEach((l, i) => g.fillText(l, xs, y0 + i * lh))
  g.restore()
  // 深色细描边，压在亮云上也看得清
  g.strokeStyle = 'rgba(92,44,8,.7)'; g.lineWidth = Math.max(1.5, fontSize * 0.11)
  lines.forEach((l, i) => g.strokeText(l, xs, y0 + i * lh))
  // 鎏金填色：上亮下深，中间一道金属反光带
  lines.forEach((l, i) => {
    const y = y0 + i * lh
    const gr = g.createLinearGradient(0, y - fontSize / 2, 0, y + fontSize / 2)
    gr.addColorStop(0, '#fffbef'); gr.addColorStop(0.42, '#ffe6a0'); gr.addColorStop(0.62, '#e2a63e')
    gr.addColorStop(0.8, '#f7cf72'); gr.addColorStop(1, '#fff0c4')
    g.fillStyle = gr; g.fillText(l, xs, y)
  })
  return { canvas: c, w: cw, h: ch }
}

// V10 推镜头/抖动时，佛像在画面里的变换；光环、剪影都套这个
function statueTransform(W, H) {
  const st = props.getV10?.()
  const t = st?.t || 0
  const amount = t > 0 ? ease5((t - 0.68) / 0.64) * (1 - ease5((t - 1.45) / 1.21)) : 0
  const cam = st?.camera || { dx: 0, overscan: 1 }
  // 放大倍数必须和 vendor/dedication-v10/runtime.js 的 motionState 一致（12-06 改为 1+0.1）
  return { s: 1 + 0.1 * amount, cx: W / 2, cy: W > H ? H * 0.28 : H * 0.5, dx: (cam.dx || 0) * W / 960, ov: cam.overscan || 1 }
}
function applyStatue(g, z, W) {
  g.translate(W / 2 + z.dx, 0); g.scale(z.ov, 1); g.translate(-W / 2, 0)
  g.translate(z.cx, z.cy); g.scale(z.s, z.s); g.translate(-z.cx, -z.cy)
}
function mapStatue(p, z, W) {
  const x = z.cx + (p.x - z.cx) * z.s, y = z.cy + (p.y - z.cy) * z.s
  return { x: W / 2 + (x - W / 2) * z.ov + z.dx, y }
}

function cloudPos(L, t) {
  const u = easeInOut(range(t, T.rise0, T.rise1))
  const sx = L.W / 2, sy = L.H * (L.narrow ? 0.84 : 0.82)
  const ex = L.head.x, ey = L.head.y + L.head.r * 0.6
  return { x: mix(sx, ex, u) + Math.sin(u * Math.PI) * L.W * 0.025, y: mix(sy, ey, u), s: mix(1, 0.3, smooth(range(u, 0.4, 1))), u }
}

function drawSprite(g, sp, x, y, size, alpha) {
  if (alpha <= 0.003) return
  g.globalAlpha = alpha
  g.drawImage(sp, x - size / 2, y - size / 2, size, size)
}

function render(t) {
  const { W, H, dpr } = syncSize()
  if (!run.layout || run.layout.W !== W || run.layout.H !== H) run.layout = buildLayout(W, H, dpr)
  const L = run.layout
  const g = glowCanvas.value.getContext('2d')
  const f = frontCanvas.value.getContext('2d')
  for (const c of [g, f]) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, c.canvas.width, c.canvas.height); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over' }
  const endFade = 1 - smooth(range(t, T.fade0, T.total))
  const z = statueTransform(W, H)
  const head = mapStatue(L.head, z, W)
  const hr = L.head.r * z.s

  // ════ 第二段（背景部分）：身光、头光、光芒 —— 先画，再抠掉佛像剪影，像是从佛身后透出来 ════
  const haloOn = smooth(range(t, T.halo0, T.halo1)) * (1 - smooth(range(t, 5.9, T.total)))
  const auraOn = smooth(range(t, T.aura0, T.aura1)) * (1 - smooth(range(t, 5.6, 7.1)))
  const raysOn = smooth(range(t, T.rays0, T.rays0 + 0.5)) * (1 - smooth(range(t, T.raysOut0, T.raysOut1)))
  const breathe = 1 + Math.sin(t * 3.1) * 0.04
  g.globalCompositeOperation = 'lighter'
  if (auraOn > 0) {
    g.save(); applyStatue(g, z, W)
    // 舟形身光：顶部收尖的背光
    const cx = L.head.x, top = L.head.y - L.head.r * 3.2, bottom = L.figBottom - L.figH * 0.04
    const half = Math.min(L.figW * 0.62, L.figH * 0.5) * (0.92 + 0.08 * auraOn)
    const mid = mix(top, bottom, 0.58)
    const shape = () => {
      g.beginPath(); g.moveTo(cx, top)
      g.bezierCurveTo(cx + half * 0.55, top + (mid - top) * 0.25, cx + half * 1.02, mid - (mid - top) * 0.35, cx + half, mid)
      g.bezierCurveTo(cx + half * 0.98, mid + (bottom - mid) * 0.6, cx + half * 0.7, bottom, cx, bottom)
      g.bezierCurveTo(cx - half * 0.7, bottom, cx - half * 0.98, mid + (bottom - mid) * 0.6, cx - half, mid)
      g.bezierCurveTo(cx - half * 1.02, mid - (mid - top) * 0.35, cx - half * 0.55, top + (mid - top) * 0.25, cx, top)
      g.closePath()
    }
    // 渐变按身光的高宽比压成椭圆：路径先按正常坐标建好，填色时再缩放坐标系，只影响渐变
    const fill = g.createRadialGradient(cx, mid, 0, cx, mid, half * 1.05)
    fill.addColorStop(0, `rgba(255,214,140,${0.08 * auraOn})`)
    fill.addColorStop(0.65, `rgba(255,190,100,${0.16 * auraOn})`)
    fill.addColorStop(0.9, `rgba(255,224,160,${0.36 * auraOn})`)
    fill.addColorStop(1, 'rgba(255,200,120,0)')
    shape()
    g.save(); g.translate(cx, mid); g.scale(1, (bottom - top) / (half * 2)); g.translate(-cx, -mid)
    g.fillStyle = fill; g.fill()
    g.restore()
    g.shadowColor = `rgba(255,190,90,${0.9 * auraOn})`; g.shadowBlur = 18
    g.strokeStyle = `rgba(255,226,160,${0.55 * auraOn})`; g.lineWidth = 2; shape(); g.stroke()
    g.shadowBlur = 0
    g.restore()
  }
  if (haloOn > 0) {
    g.save(); applyStatue(g, z, W)
    const { x, y, r } = L.head
    const R = r * 2.15 * breathe
    const soft = g.createRadialGradient(x, y, 0, x, y, R * 1.7)
    soft.addColorStop(0, `rgba(255,246,214,${0.95 * haloOn})`)
    soft.addColorStop(0.32, `rgba(255,214,130,${0.6 * haloOn})`)
    soft.addColorStop(0.62, `rgba(240,160,64,${0.22 * haloOn})`)
    soft.addColorStop(1, 'rgba(220,130,40,0)')
    g.fillStyle = soft; g.beginPath(); g.arc(x, y, R * 1.7, 0, Math.PI * 2); g.fill()
    // 鎏金细纹：缓慢转动的放射细线
    g.lineWidth = Math.max(0.6, r * 0.012)
    const spin = t * 0.12
    for (let i = 0; i < 72; i++) {
      const a = spin + i * Math.PI * 2 / 72
      g.strokeStyle = `rgba(255,228,160,${(i % 3 ? 0.07 : 0.16) * haloOn})`
      g.beginPath(); g.moveTo(x + Math.cos(a) * R * 0.34, y + Math.sin(a) * R * 0.34); g.lineTo(x + Math.cos(a) * R * 0.97, y + Math.sin(a) * R * 0.97); g.stroke()
    }
    // 三道金环
    g.shadowColor = `rgba(255,200,100,${haloOn})`; g.shadowBlur = 14
    for (const [k, a, lw] of [[1, 0.85, 2.4], [1.13, 0.4, 1.2], [0.7, 0.22, 1]]) {
      g.strokeStyle = `rgba(255,232,170,${a * haloOn})`; g.lineWidth = lw
      g.beginPath(); g.arc(x, y, R * k, 0, Math.PI * 2); g.stroke()
    }
    g.shadowBlur = 0
    g.restore()
  }
  if (raysOn > 0) {
    const diag = Math.hypot(W, H)
    const grow = easeInOut(range(t, T.rays0, T.rays1))
    const rot = t * 0.045
    for (const ray of L.rays) {
      const tw = 0.75 + 0.25 * Math.sin(t * ray.tw + ray.ph)
      const len = diag * ray.len * grow
      if (len < 2) continue
      const a = ray.a + rot, r0 = hr * 1.6
      const alpha = (ray.soft ? 0.13 : 0.42) * raysOn * tw
      const ex = head.x + Math.cos(a) * len, ey = head.y + Math.sin(a) * len
      const gr = g.createLinearGradient(head.x, head.y, ex, ey)
      gr.addColorStop(0, `rgba(255,236,186,${alpha})`)
      gr.addColorStop(0.3, `rgba(255,202,110,${alpha * 0.55})`)
      gr.addColorStop(1, 'rgba(255,170,70,0)')
      g.fillStyle = gr
      g.beginPath()
      g.moveTo(head.x + Math.cos(a - ray.w * 3) * r0, head.y + Math.sin(a - ray.w * 3) * r0)
      g.lineTo(head.x + Math.cos(a - ray.w) * len, head.y + Math.sin(a - ray.w) * len)
      g.lineTo(head.x + Math.cos(a + ray.w) * len, head.y + Math.sin(a + ray.w) * len)
      g.lineTo(head.x + Math.cos(a + ray.w * 3) * r0, head.y + Math.sin(a + ray.w * 3) * r0)
      g.closePath(); g.fill()
    }
  }
  // 抠掉佛像剪影（保留一点余光），光就像从佛身后透出来
  if (haloOn > 0 || auraOn > 0 || raysOn > 0) {
    g.save()
    g.globalCompositeOperation = 'destination-out'
    g.globalAlpha = 0.78
    applyStatue(g, z, W)
    const [x, y, w, h] = L.rect
    g.drawImage(run.img, x, y, w, h)
    g.restore()
  }
  g.globalCompositeOperation = 'lighter'

  // 心愿到达时的一圈光波
  const wave = range(t, 2.2, 3.1)
  if (wave > 0 && wave < 1) {
    const rr = hr * mix(1.5, 5.5, ease5(wave)), a = (1 - wave) * 0.7
    g.save(); g.shadowColor = `rgba(255,200,100,${a})`; g.shadowBlur = 20
    g.strokeStyle = `rgba(255,236,190,${a})`; g.lineWidth = mix(4, 1, wave)
    g.beginPath(); g.arc(head.x, head.y, rr, 0, Math.PI * 2); g.stroke(); g.restore()
    drawSprite(g, sprites.white, head.x, head.y, hr * mix(3, 9, wave), (1 - wave) * 0.9)
  }

  // 整屏暖金：从佛头往外、再从底边往上，像照到看的人身上
  const veil = smooth(range(t, T.veil0, T.veilPeak)) * (1 - smooth(range(t, T.veilPeak, T.veil1)))
  if (veil > 0) {
    g.globalAlpha = 1
    const vg = g.createRadialGradient(head.x, head.y, 0, head.x, head.y, Math.hypot(W, H))
    vg.addColorStop(0, `rgba(255,214,140,${0.3 * veil})`)
    vg.addColorStop(0.45, `rgba(255,180,90,${0.14 * veil})`)
    vg.addColorStop(1, `rgba(255,160,70,${0.1 * veil})`)
    g.fillStyle = vg; g.fillRect(0, 0, W, H)
    const bg = g.createLinearGradient(0, H, 0, H * 0.55)
    bg.addColorStop(0, `rgba(255,196,120,${0.18 * veil})`); bg.addColorStop(1, 'rgba(255,196,120,0)')
    g.fillStyle = bg; g.fillRect(0, 0, W, H)
  }

  // 佛光中的金色微尘
  for (const m of L.motes) {
    const age = t - m.ts
    if (age < 0 || age > m.life) continue
    const u = age / m.life
    const x = head.x + (m.x - 0.5) * Math.max(L.figW * 1.4, W * 0.5)
    const y = L.figTop + m.y * L.figH - age * m.vy
    drawSprite(g, sprites.gold, x, y, m.size * 3, Math.sin(u * Math.PI) * 0.7 * endFade)
  }

  // ════ 第一段：心愿化光升起 ════
  const cloudIn = smooth(range(t, 0, 0.5))
  const dissolve = smooth(range(t, T.absorb0, T.absorb1))
  if (t < T.absorb1 + 0.05) {
    const cp = cloudPos(L, t)
    const lift = (1 - cloudIn) * 16
    // 上升光尘（发光层）
    for (const p of L.trail) {
      const age = t - p.ts
      if (age < 0 || age > p.life) continue
      const at = cloudPos(L, p.ts)
      const x = at.x + p.ox * L.cloudW * at.s + p.vx * age
      const y = at.y + p.oy * L.cloudW * 0.3 * at.s + p.vy * age
      drawSprite(g, sprites.gold, x, y, p.size * 2.6, (1 - age / p.life) * 0.8)
    }
    // 云和字背后的光晕
    drawSprite(g, sprites.amber, cp.x, cp.y, L.cloudW * cp.s * 1.5, 0.4 * cloudIn * (1 - dissolve))
    // 化开：螺旋汇入头光
    if (dissolve > 0) {
      for (const s of L.swirl) {
        const u = clamp((dissolve - s.d) / (1 - s.d))
        if (u <= 0 || u >= 1) continue
        const rr = L.cloudW * 0.3 * cp.s * s.r * (1 - ease5(u))
        const a = s.a + u * s.spin * Math.PI
        const x = mix(cp.x, head.x, u) + Math.cos(a) * rr, y = mix(cp.y, head.y, u) + Math.sin(a) * rr
        drawSprite(g, sprites.white, x, y, s.size * 2.4, Math.sin(u * Math.PI))
      }
    }
    // 实体层：祥云 + 金字
    const alpha = cloudIn * (1 - dissolve)
    if (alpha > 0.003) {
      const s = cp.s * (1 + dissolve * 0.25)
      const cw = L.cloudW * s, ch = cw * sprites.cloud.height / sprites.cloud.width
      const bob = Math.sin(t * 2.4) * 3 * s
      f.globalAlpha = alpha
      f.drawImage(sprites.cloud, cp.x - cw / 2, cp.y - ch * 0.42 + lift + bob, cw, ch)
      const ts = s * (1 - dissolve * 0.35)
      const tw = L.text.w * ts, th = L.text.h * ts
      const textAlpha = cloudIn * (1 - smooth(range(t, T.absorb0 - 0.05, T.absorb1 - 0.1)))
      const tx = cp.x, ty = cp.y - ch * 0.42 - th * 0.12 + lift + bob
      // 字底下一层很淡的暗金托底，压在白色佛衣上也看得清
      f.globalAlpha = textAlpha * 0.85
      f.save(); f.translate(tx, ty); f.scale(tw * 0.62, th * 0.5)
      const plate = f.createRadialGradient(0, 0, 0, 0, 0, 1)
      plate.addColorStop(0, 'rgba(48,18,2,.62)'); plate.addColorStop(0.6, 'rgba(48,18,2,.38)'); plate.addColorStop(1, 'rgba(48,18,2,0)')
      f.fillStyle = plate; f.beginPath(); f.arc(0, 0, 1, 0, Math.PI * 2); f.fill(); f.restore()
      f.globalAlpha = textAlpha
      f.drawImage(L.text.canvas, tx - tw / 2, ty - th / 2, tw, th)
      f.globalAlpha = 1
    }
  }

  // ════ 第三段：天雨曼陀罗华 ════
  if (t >= T.petals0) {
    // 远的先画，近的后画
    for (const p of L.petals) {
      const age = t - p.ts
      if (age < 0) continue
      let y = p.y0 + p.vy * age
      let x = p.x + Math.sin(age * p.swayF + p.ph) * p.sway
      let landed = 0
      if (p.lands && y >= p.landY) {
        const tLand = (p.landY - p.y0) / p.vy
        landed = clamp((age - tLand) / 0.35)
        y = p.landY
        x = p.x + Math.sin(tLand * p.swayF + p.ph) * p.sway
      }
      if (y < -p.size * 2 || y > H + p.size * 2) continue
      const flip = landed ? mix(Math.cos((p.ts + (p.landY - p.y0) / p.vy) * p.flipF + p.flipPh), 0.42, landed) : Math.cos(age * p.flipF + p.flipPh)
      const rot = p.rot + p.rotV * Math.min(age, landed ? (p.landY - p.y0) / p.vy : age)
      const back = flip < 0
      const sy = Math.max(0.14, Math.abs(flip))
      const fadeIn = smooth(clamp(age / 0.6)) * smooth(clamp((y + p.size) / (H * 0.08)))
      const a = p.alpha * fadeIn * endFade * 1
      if (a <= 0.01) continue
      const sp = sprites.petals[p.shape][p.pal][back ? 1 : 0][p.blur]
      f.save(); f.translate(x, y); f.rotate(rot); f.scale(1, sy)
      f.globalAlpha = a
      f.drawImage(sp, -p.size / 2, -p.size / 2, p.size, p.size)
      f.restore()
      // 翻到迎光面时闪一点金
      const glint = Math.pow(Math.max(0, Math.cos(age * p.flipF + p.flipPh + 0.5)), 14)
      if (glint > 0.05 && !landed && p.z > 0.3) drawSprite(g, sprites.gold, x, y, p.size * 1.6, glint * 0.55 * endFade)
    }
  }
  g.globalAlpha = 1; f.globalAlpha = 1
  g.globalCompositeOperation = 'source-over'
}
</script>

<template>
  <div class="dedication-show" :class="{ on: active }" aria-hidden="true">
    <canvas ref="glowCanvas" class="ds-glow"></canvas>
    <canvas ref="frontCanvas" class="ds-front"></canvas>
  </div>
</template>

<style scoped>
/* 外层不设 z-index，避免形成层叠上下文——否则 screen 混合只会和空白混，光就亮不起来 */
.dedication-show { position: absolute; inset: 0; pointer-events: none; visibility: hidden; }
.dedication-show.on { visibility: visible; }
.dedication-show canvas { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 10; }
.ds-glow { mix-blend-mode: screen; }
</style>
