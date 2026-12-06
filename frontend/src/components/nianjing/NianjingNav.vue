<script setup>
// 念经页「目录」弹窗：上面搜索框，下面目录（每项写名称和所在进度/页码，当前所在项高亮）。
// 搜索框有字时下面换成搜索结果。点哪一项都只是告诉页面「跳到字位置 u」。
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = defineProps({
  // [{ key, label, times, where, on, u }]
  items: { type: Array, default: () => [] },
  // (q) => [{ key, u, before, hit, after, where }]
  search: { type: Function, required: true },
  // 繁体页用繁体字写提示
  hant: { type: Boolean, default: false },
})
const emit = defineEmits(['go', 'close'])

const query = ref('')
const results = computed(() => (query.value.trim() ? props.search(query.value) : []))
const listEl = ref(null)
const inputEl = ref(null)

function onKey(e) {
  if (e.key === 'Escape') emit('close')
}
onMounted(() => {
  document.addEventListener('keydown', onKey)
  // 打开时把当前所在项滚到中间
  nextTick(() => listEl.value?.querySelector('.on')?.scrollIntoView({ block: 'center' }))
})
onBeforeUnmount(() => document.removeEventListener('keydown', onKey))
watch(query, () => nextTick(() => listEl.value && (listEl.value.scrollTop = 0)))

const T = computed(() =>
  props.hant
    ? { title: '目錄', ph: '搜經文：打幾個字，或拼音首字母', none: '沒有找到。換幾個字試試。', more: '只列出前 60 條', close: '關閉' }
    : { title: '目录', ph: '搜经文：打几个字，或拼音首字母', none: '没有找到。换几个字试试。', more: '只列出前 60 条', close: '关闭' },
)
</script>

<template>
  <div class="njn-mask" @click.self="emit('close')">
    <section class="njn" role="dialog" :aria-label="T.title">
      <header class="njn-head">
        <input
          ref="inputEl"
          v-model="query"
          class="njn-q"
          type="search"
          enterkeyhint="search"
          :placeholder="T.ph"
          :aria-label="T.ph"
        />
        <button type="button" class="njn-x" :aria-label="T.close" @click="emit('close')">✕</button>
      </header>
      <div ref="listEl" class="njn-list">
        <template v-if="query.trim()">
          <p v-if="!results.length" class="njn-none">{{ T.none }}</p>
          <button v-for="r in results" :key="r.key" type="button" class="njn-item njn-hit" @click="emit('go', r.u)">
            <span class="njn-ctx">{{ r.before }}<mark>{{ r.hit }}</mark>{{ r.after }}</span>
            <small class="njn-where">{{ r.where }}</small>
          </button>
          <p v-if="results.length >= 60" class="njn-none">{{ T.more }}</p>
        </template>
        <template v-else>
          <button v-for="it in items" :key="it.key" type="button" class="njn-item" :class="{ on: it.on }" @click="emit('go', it.u)">
            <span class="njn-label">{{ it.label }}<small v-if="it.times">（{{ it.times }}）</small></span>
            <small class="njn-where">{{ it.where }}</small>
          </button>
        </template>
      </div>
    </section>
  </div>
</template>

<style scoped>
.njn-mask {
  position: fixed;
  inset: 0;
  z-index: 40;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  background: rgba(40, 24, 10, 0.32);
  font-family: 'Noto Sans SC', system-ui, sans-serif;
}
.njn {
  width: 100%;
  max-width: 460px;
  height: min(78vh, 640px);
  height: min(78dvh, 640px);
  display: flex;
  flex-direction: column;
  border-radius: 18px 18px 0 0;
  background: #fffaf2;
  box-shadow: 0 -12px 40px rgba(72, 42, 18, 0.22);
  color: #392b24;
}
@media (min-width: 700px) {
  .njn-mask { align-items: center; }
  .njn { border-radius: 18px; }
}
.njn-head { display: flex; gap: 8px; padding: 12px 12px 8px; border-bottom: 1px solid rgba(122, 86, 51, 0.12); }
.njn-q {
  flex: 1;
  min-width: 0;
  padding: 9px 12px;
  border: 1px solid rgba(178, 126, 54, 0.45);
  border-radius: 12px;
  background: #fffdf8;
  font: inherit;
  font-size: 16px; /* iPhone 小于 16px 会自动放大页面 */
  color: #392b24;
}
.njn-x {
  flex: 0 0 auto;
  width: 40px;
  border: 1px solid rgba(178, 126, 54, 0.4);
  border-radius: 12px;
  background: #fffaf2;
  color: #756558;
  font-size: 1rem;
  cursor: pointer;
}
.njn-list { flex: 1; min-height: 0; overflow-y: auto; padding: 6px 8px calc(10px + env(safe-area-inset-bottom)); }
.njn-item {
  display: flex;
  align-items: baseline;
  gap: 10px;
  width: 100%;
  padding: 10px 12px;
  border: none;
  border-radius: 10px;
  background: none;
  font: inherit;
  font-size: 0.95rem;
  text-align: left;
  color: #392b24;
  cursor: pointer;
}
.njn-item + .njn-item { border-top: 1px solid rgba(122, 86, 51, 0.08); }
.njn-item.on { background: #f6e8cf; color: #7a2a1c; font-weight: 600; }
.njn-label, .njn-ctx { flex: 1; min-width: 0; }
.njn-label small { margin-left: 0.2em; color: #9a8f84; font-size: 0.8em; font-weight: 400; }
.njn-where { flex: 0 0 auto; color: #9a8a7a; font-size: 0.8rem; font-weight: 400; white-space: nowrap; }
.njn-hit { flex-direction: column; gap: 2px; }
.njn-hit .njn-where { white-space: normal; }
.njn-ctx { font-family: 'Noto Serif SC', 'Songti SC', serif; font-size: 1rem; }
.njn-ctx mark { background: #f1dfbf; color: #a3261c; padding: 0 1px; border-radius: 3px; }
.njn-none { margin: 14px 12px; color: #9a8a7a; font-size: 0.88rem; }
</style>
