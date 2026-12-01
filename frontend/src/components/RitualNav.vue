<script setup>
// 礼佛页 / 拜祭页顶部导航。传入的 actions 与提交后 DedicationDone 用的是同一组，
// 保证顶部按钮和右侧面板里的按钮永远一致。
import { onBeforeUnmount, onMounted, ref } from 'vue'

defineProps({
  // [{ label, to, primary? }]
  actions: { type: Array, default: () => [] },
  label: { type: String, default: '页面导航' },
  // inline：放在供养抽屉里，不要顶栏的底色和分隔线
  inline: { type: Boolean, default: false },
})

// 全屏：iPad Safari、安卓支持；iPhone Safari 不支持网页全屏，按钮自动隐藏
// 2026-12-01 David：进页面默认就全屏。浏览器不许网页自己进全屏，得等用户点一下，
// 所以页面上第一次点击（点哪里都行）时顺手进全屏；抽屉里的按钮平时是「退出全屏」，
// 退出后露出浏览器地址栏和菜单。用户自己退出过，这次打开网站期间就不再自动进
const AUTO_FS_OFF_KEY = 'fopusha-auto-fs-off'
const canFullscreen = ref(false)
const isFullscreen = ref(false)

function currentFullscreenElement() {
  return document.fullscreenElement || document.webkitFullscreenElement || null
}

function syncFullscreen() {
  isFullscreen.value = Boolean(currentFullscreenElement())
  // 给 <html> 打个记号，礼佛页据此让舞台铺满整个屏幕（平时舞台是 16:9，周围是黑底）
  document.documentElement.classList.toggle('is-fullscreen', isFullscreen.value)
}

function enterFullscreen() {
  const el = document.documentElement
  try {
    const p = (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el)
    p?.catch?.(() => {})
  } catch { /* 浏览器拒绝就算了，照常显示 */ }
}

function autoFullscreenOff() {
  try { return sessionStorage.getItem(AUTO_FS_OFF_KEY) === '1' } catch { return false }
}

function toggleFullscreen() {
  if (currentFullscreenElement()) {
    try { sessionStorage.setItem(AUTO_FS_OFF_KEY, '1') } catch { /* 无痕模式等 */ }
    ;(document.exitFullscreen || document.webkitExitFullscreen)?.call(document)
    return
  }
  try { sessionStorage.removeItem(AUTO_FS_OFF_KEY) } catch { /* 无痕模式等 */ }
  enterFullscreen()
}

// 第一次点页面时自动全屏（点全屏按钮本身那次交给按钮处理）
function onFirstTap(event) {
  stopAutoFullscreen()
  if (event.target?.closest?.('.nav-btn--fs')) return
  if (!canFullscreen.value || currentFullscreenElement() || autoFullscreenOff()) return
  enterFullscreen()
}
function stopAutoFullscreen() {
  document.removeEventListener('click', onFirstTap, true)
}

onMounted(() => {
  canFullscreen.value = Boolean(document.fullscreenEnabled || document.webkitFullscreenEnabled)
  document.addEventListener('fullscreenchange', syncFullscreen)
  document.addEventListener('webkitfullscreenchange', syncFullscreen)
  // 全屏状态下切到下一页：新页面一挂上就按当前全屏状态补上 is-fullscreen，不用再点一次
  syncFullscreen()
  if (canFullscreen.value && !currentFullscreenElement() && !autoFullscreenOff()) {
    document.addEventListener('click', onFirstTap, true)
  }
})

onBeforeUnmount(() => {
  stopAutoFullscreen()
  // 还在全屏就留着这个类（下一页接着用）；已退出全屏才去掉
  if (!currentFullscreenElement()) document.documentElement.classList.remove('is-fullscreen')
  document.removeEventListener('fullscreenchange', syncFullscreen)
  document.removeEventListener('webkitfullscreenchange', syncFullscreen)
})
</script>

<template>
  <nav class="ritual-nav" :class="{ 'ritual-nav--inline': inline }" :aria-label="label">
    <router-link
      v-for="action in actions"
      :key="action.label"
      :to="action.to"
      class="nav-btn"
      :class="{ 'nav-btn--primary': action.primary }"
    >
      {{ action.label }}
    </router-link>
    <button
      v-if="canFullscreen"
      type="button"
      class="nav-btn nav-btn--fs"
      :class="{ 'nav-btn--fs-exit': isFullscreen }"
      :aria-label="isFullscreen ? '退出全屏，显示浏览器菜单' : '全屏'"
      :title="isFullscreen ? '退出全屏，显示浏览器菜单' : '全屏'"
      @click="toggleFullscreen"
    >
      {{ isFullscreen ? '退出全屏' : '⛶' }}
    </button>
  </nav>
</template>

<style scoped>
.ritual-nav {
  flex-shrink: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  padding: 8px 12px;
  padding-top: max(8px, env(safe-area-inset-top));
  background: var(--surface);
  border-bottom: 1px solid rgba(212, 168, 67, 0.15);
}

.nav-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 40px;
  padding: 6px 14px;
  border: 1px solid rgba(212, 168, 67, 0.35);
  border-radius: 10px;
  background: transparent;
  color: var(--accent);
  font-size: 0.86rem;
  text-decoration: none;
  white-space: nowrap;
}

.nav-btn--primary {
  background: linear-gradient(135deg, #e0b76e, #f0d091);
  border-color: transparent;
  color: #2a1c0c;
  font-weight: 600;
}

.nav-btn--fs {
  margin-left: auto;
  min-width: 40px;
  padding-inline: 8px;
  font-size: 1.05rem;
}

.nav-btn--fs.nav-btn--fs-exit {
  padding-inline: 12px;
  font-size: 0.86rem;
}

.nav-btn:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 3px;
}

@media (max-width: 480px) {
  .ritual-nav {
    gap: 6px;
    padding-inline: 8px;
  }

  .nav-btn {
    min-height: 36px;
    padding: 4px 10px;
    font-size: 0.8rem;
  }

  .nav-btn--fs {
    min-width: 34px;
    padding-inline: 6px;
  }
}
.ritual-nav--inline {
  padding: 0 0 12px;
  background: none;
  border-bottom: none;
}
</style>
