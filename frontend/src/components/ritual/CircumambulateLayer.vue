<script setup>
// 绕佛三匝：一队提灯的小沙弥（图 /ritual/monk-walk.webp，原图朝右走）沿佛座外的椭圆地面轨道右绕（从上往下看顺时针，佛在行者右手边）。
// 绕到前面的画在佛像之上、变大变亮；绕到后面的画在佛像之下、变小变暗，被佛像挡住，看上去是真的绕着佛走。
// 两块画布：back 放在佛像下面（z-index 1），front 放在佛像上面（z-index 5）。
// 2026-12-06 David：原来只是画一个平面圆圈，看不出是绕佛三匝。
import { onBeforeUnmount, ref, watch } from 'vue'

const props = defineProps({
  run: { type: Number, default: 0 },
})

const backCanvas = ref(null)
const frontCanvas = ref(null)
const lapText = ref('')
const lapVisible = ref(false)

const LAPS = 3
const LAP_MS = 3600 // 每一匝的时长
const WALKERS = 5 // 队伍里几位小沙弥
const GAP = 0.42 // 相邻两位相隔的角度（弧度）
// 灯笼在图里的位置（占图宽、图高的比例），光晕叠在这里
const LANTERN = { x: 0.69, y: 0.28 }

let monkImg = null
if (typeof Image !== 'undefined') {
  monkImg = new Image()
  monkImg.src = '/ritual/monk-walk.webp'
}
const TAU = Math.PI * 2
const LAP_NAMES = ['一', '二', '三']

let raf = 0
let startAt = 0

function sizeCanvas(c) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const w = c.clientWidth
  const h = c.clientHeight
  if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
    c.width = Math.round(w * dpr)
    c.height = Math.round(h * dpr)
  }
  const ctx = c.getContext('2d')
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, w, h)
  return { ctx, w, h }
}

// 轨道：贴住佛座最底下，横向包住佛像，竖向压扁成透视的地面椭圆。
// 每尊佛像图大小、位置都不一样，按佛像图实际显示出来的范围算（object-fit: contain、靠上对齐）。
// 佛像图四周常有透明边：量一次图里不透明部分的范围（占整图的比例），按图缓存
const boundsCache = new Map()
function opaqueBounds(img) {
  const key = img.currentSrc || img.src
  if (boundsCache.has(key)) return boundsCache.get(key)
  let r = { l: 0, r: 1, b: 1 }
  try {
    const W = 200
    const H = Math.round((W * img.naturalHeight) / img.naturalWidth)
    const c = document.createElement('canvas')
    c.width = W
    c.height = H
    const x = c.getContext('2d', { willReadFrequently: true })
    x.drawImage(img, 0, 0, W, H)
    const d = x.getImageData(0, 0, W, H).data
    let minX = W, maxX = -1, maxY = -1
    for (let y = 0; y < H; y++) {
      for (let i = 0; i < W; i++) {
        if (d[(y * W + i) * 4 + 3] > 40) {
          if (i < minX) minX = i
          if (i > maxX) maxX = i
          maxY = y
        }
      }
    }
    if (maxX >= 0) r = { l: minX / W, r: (maxX + 1) / W, b: (maxY + 1) / H }
  } catch {
    /* 读不了像素就按整图算 */
  }
  boundsCache.set(key, r)
  return r
}

function geometry(canvas, w, h) {
  const img = canvas.parentElement?.querySelector('.buddha-img')
  if (img && img.complete && img.naturalWidth) {
    const c = canvas.getBoundingClientRect()
    const b = img.getBoundingClientRect()
    const k = Math.min(b.width / img.naturalWidth, b.height / img.naturalHeight)
    const dw = img.naturalWidth * k
    const dh = img.naturalHeight * k
    const ob = opaqueBounds(img)
    const left = b.left - c.left + (b.width - dw) / 2
    const fw = dw * (ob.r - ob.l) // 佛像实际宽度
    const bottom = b.top - c.top + dh * ob.b // 佛座最底下
    const rx = Math.min(w * 0.47, Math.max(fw * 0.9, dh * ob.b * 0.42))
    return { cx: left + dw * ((ob.l + ob.r) / 2), cy: Math.min(h * 0.9, bottom - dh * 0.015), rx, ry: rx * 0.2 }
  }
  const portrait = w / h < 0.8
  const rx = portrait ? w * 0.46 : Math.min(w * 0.42, h * 0.5)
  return { cx: w / 2, cy: h * (portrait ? 0.66 : 0.7), rx, ry: rx * 0.2 }
}

function point(g, a) {
  return { x: g.cx + g.rx * Math.cos(a), y: g.cy + g.ry * Math.sin(a), depth: (Math.sin(a) + 1) / 2 }
}

function drawPath(ctx, g, front, alpha) {
  ctx.save()
  ctx.beginPath()
  // 前半圈 0→π（下方，靠近观众），后半圈 π→2π
  ctx.ellipse(g.cx, g.cy, g.rx, g.ry, 0, front ? 0 : Math.PI, front ? Math.PI : TAU)
  ctx.strokeStyle = `rgba(255, 214, 130, ${(front ? 0.32 : 0.16) * alpha})`
  ctx.lineWidth = front ? 1.6 : 1
  ctx.setLineDash([4, 7])
  ctx.shadowColor = 'rgba(255, 200, 100, 0.6)'
  ctx.shadowBlur = 6
  ctx.stroke()
  ctx.restore()
}

function drawMonk(ctx, p, w, h, unit, alpha, a) {
  const s = 0.6 + 0.4 * p.depth // 越靠前越大
  const light = 0.55 + 0.45 * p.depth // 越靠后越暗
  // 脚下一小片暖光
  ctx.save()
  ctx.translate(p.x, p.y)
  ctx.scale(1, 0.3)
  const pr = unit * 6 * s
  const pool = ctx.createRadialGradient(0, 0, 0, 0, 0, pr)
  pool.addColorStop(0, `rgba(255, 190, 90, ${0.32 * alpha * light})`)
  pool.addColorStop(1, 'rgba(255, 190, 90, 0)')
  ctx.fillStyle = pool
  ctx.beginPath()
  ctx.arc(0, 0, pr, 0, TAU)
  ctx.fill()
  ctx.restore()

  const ready = monkImg && monkImg.complete && monkImg.naturalWidth > 0
  const mh = Math.min(h * 0.16, w * 0.2) * s // 小沙弥身高
  const mw = ready ? (mh * monkImg.naturalWidth) / monkImg.naturalHeight : mh * 0.63
  // 横向移动方向：x = cos(a)，往左走（佛前）时把图左右翻过来
  const flip = -Math.sin(a) < 0
  // 走路时身体一起一伏、微微晃
  const step = a * 9
  const bob = Math.abs(Math.sin(step)) * mh * 0.025
  const sway = Math.sin(step) * 0.025

  ctx.save()
  ctx.globalAlpha = alpha
  ctx.translate(p.x, p.y - bob)
  ctx.rotate(sway)
  ctx.scale(flip ? -1 : 1, 1)
  if (ready) {
    ctx.filter = light < 0.99 ? `brightness(${light.toFixed(2)})` : 'none'
    ctx.drawImage(monkImg, -mw / 2, -mh, mw, mh)
    ctx.filter = 'none'
  }
  // 灯笼的光晕
  const lx = (LANTERN.x - 0.5) * mw
  const ly = -mh * (1 - LANTERN.y)
  const lr = mh * 0.35
  const glow = ctx.createRadialGradient(lx, ly, 0, lx, ly, lr)
  glow.addColorStop(0, `rgba(255, 244, 214, ${0.75 * light})`)
  glow.addColorStop(0.3, `rgba(255, 196, 110, ${0.45 * light})`)
  glow.addColorStop(1, 'rgba(255, 170, 60, 0)')
  ctx.globalCompositeOperation = 'lighter'
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.arc(lx, ly, lr, 0, TAU)
  ctx.fill()
  ctx.restore()
}

function frame(now) {
  const b = backCanvas.value
  const f = frontCanvas.value
  if (!b || !f) return
  const back = sizeCanvas(b)
  const front = sizeCanvas(f)
  const { w, h } = front
  const g = geometry(f, w, h)
  const unit = Math.min(w, h) / 100

  const total = LAPS * LAP_MS + WALKERS * GAP * (LAP_MS / TAU)
  const t = now - startAt
  // 整体淡入淡出
  const alpha = Math.min(1, t / 600, Math.max(0, (total + 700 - t) / 700))
  drawPath(back.ctx, g, false, alpha)
  drawPath(front.ctx, g, true, alpha)

  // 从右侧出发，先走到前面（佛前），再绕到后面：画面上就是顺时针
  const lead = (t / LAP_MS) * TAU
  const lamps = []
  for (let i = 0; i < WALKERS; i++) {
    const a = Math.min(lead - i * GAP, LAPS * TAU)
    if (a < 0) continue
    // 走完三匝的灯停在起点前面一点慢慢熄掉
    const end = LAPS * TAU
    const done = lead - i * GAP - end
    const la = done > 0 ? alpha * Math.max(0, 1 - done / 1.2) : alpha
    const enter = Math.min(1, (lead - i * GAP) / 0.6)
    lamps.push({ p: point(g, a), alpha: la * enter, a })
  }
  // 后面的先画、前面的后画
  lamps.sort((x, y) => x.p.depth - y.p.depth)
  for (const l of lamps) {
    if (l.alpha <= 0) continue
    drawMonk(l.p.depth < 0.5 ? back.ctx : front.ctx, l.p, w, h, unit, l.alpha, l.a)
  }

  const lap = Math.min(LAPS, Math.floor(lead / TAU) + 1)
  lapText.value = `右绕 第${LAP_NAMES[lap - 1]}匝`
  lapVisible.value = t < total

  if (t < total + 700) raf = requestAnimationFrame(frame)
  else {
    back.ctx.clearRect(0, 0, w, h)
    front.ctx.clearRect(0, 0, w, h)
    lapVisible.value = false
  }
}

function start() {
  cancelAnimationFrame(raf)
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    lapText.value = '绕佛三匝'
    lapVisible.value = true
    setTimeout(() => (lapVisible.value = false), 2500)
    return
  }
  startAt = performance.now()
  raf = requestAnimationFrame(frame)
}

watch(
  () => props.run,
  (n, old) => {
    if (n > 0 && n !== old) start()
  },
  { immediate: true, flush: 'post' },
)

onBeforeUnmount(() => cancelAnimationFrame(raf))
</script>

<template>
  <canvas ref="backCanvas" class="circ circ--back" aria-hidden="true"></canvas>
  <canvas ref="frontCanvas" class="circ circ--front" aria-hidden="true"></canvas>
  <div class="circ-lap" :class="{ on: lapVisible }" aria-live="polite">{{ lapText }}</div>
</template>

<style scoped>
.circ {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.circ--back { z-index: 1; }
/* 前半圈压在佛像（2）上面、供台和跪拜的人（AltarLayer 4）下面：
   小沙弥从佛和拜佛人之间走过，不从拜佛人身上穿过去（2026-12-08 David） */
.circ--front { z-index: 3; }
.circ-lap {
  position: absolute;
  right: 12px;
  top: 12px;
  z-index: 11;
  padding: 4px 14px;
  border-radius: 999px;
  border: 1px solid rgba(214, 170, 90, 0.6);
  background: rgba(30, 15, 5, 0.72);
  color: #f7dfaa;
  font-size: 0.85rem;
  letter-spacing: 0.15em;
  opacity: 0;
  transition: opacity 0.5s ease;
  pointer-events: none;
  white-space: nowrap;
}
.circ-lap.on { opacity: 1; }
</style>
