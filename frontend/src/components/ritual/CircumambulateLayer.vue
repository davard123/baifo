<script setup>
// 绕佛三匝：一队手持灯光的行者沿佛座外的椭圆地面轨道右绕（从上往下看顺时针，佛在行者右手边）。
// 绕到前面的灯画在佛像之上、变大变亮；绕到后面的画在佛像之下、变小变暗，被佛像挡住，看上去是真的绕着佛走。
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
const WALKERS = 7 // 队伍里几盏灯
const GAP = 0.3 // 相邻两盏灯相隔的角度（弧度）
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

// 轨道：圆心在莲座高度，横向包住佛像，竖向压扁成透视的地面椭圆
function geometry(w, h) {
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

function drawLamp(ctx, p, unit, alpha) {
  const s = 0.55 + 0.45 * p.depth // 越靠前越大
  const a = alpha * (0.45 + 0.55 * p.depth) // 越靠后越暗
  const r = unit * 1.5 * s
  // 地上的光晕
  ctx.save()
  ctx.translate(p.x, p.y)
  ctx.scale(1, 0.35)
  const pool = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 3.2)
  pool.addColorStop(0, `rgba(255, 190, 90, ${0.35 * a})`)
  pool.addColorStop(1, 'rgba(255, 190, 90, 0)')
  ctx.fillStyle = pool
  ctx.beginPath()
  ctx.arc(0, 0, r * 3.2, 0, TAU)
  ctx.fill()
  ctx.restore()
  // 手持的灯：在地面上方一点
  const y = p.y - unit * 3.2 * s
  const glow = ctx.createRadialGradient(p.x, y, 0, p.x, y, r * 2.6)
  glow.addColorStop(0, `rgba(255, 247, 214, ${a})`)
  glow.addColorStop(0.35, `rgba(255, 201, 90, ${0.85 * a})`)
  glow.addColorStop(1, 'rgba(255, 170, 60, 0)')
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.arc(p.x, y, r * 2.6, 0, TAU)
  ctx.fill()
  // 灯和地面之间一道很淡的光，像提灯的人影
  ctx.strokeStyle = `rgba(255, 214, 140, ${0.22 * a})`
  ctx.lineWidth = Math.max(1, r * 0.5)
  ctx.beginPath()
  ctx.moveTo(p.x, y + r)
  ctx.lineTo(p.x, p.y)
  ctx.stroke()
}

function frame(now) {
  const b = backCanvas.value
  const f = frontCanvas.value
  if (!b || !f) return
  const back = sizeCanvas(b)
  const front = sizeCanvas(f)
  const { w, h } = front
  const g = geometry(w, h)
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
    lamps.push({ p: point(g, a), alpha: la * enter })
  }
  // 后面的先画、前面的后画
  lamps.sort((x, y) => x.p.depth - y.p.depth)
  for (const l of lamps) {
    if (l.alpha <= 0) continue
    drawLamp(l.p.depth < 0.5 ? back.ctx : front.ctx, l.p, unit, l.alpha)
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
.circ--front { z-index: 5; }
.circ-lap {
  position: absolute;
  left: 50%;
  top: 12px;
  z-index: 11;
  transform: translateX(-50%);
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
