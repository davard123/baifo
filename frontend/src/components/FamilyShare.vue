<script setup>
// 「我的先人」下面的「和家人共用」：默认什么都不上传，要在这里勾选、确认之后才建祠堂。
import { computed, onMounted, reactive, ref } from 'vue'
import { getPhoto } from '../utils/localPhoto.js'
import { inscriptionOf, personNameOf } from '../utils/myAncestors.js'
import {
  FAMILY_LIMITS, createShrine, familyHash, familySupported, manageHash, rememberShrine, savedShrines, shrinePath,
} from '../utils/familyShrine.js'
import { track } from '../utils/analytics.js'

const props = defineProps({ people: { type: Array, required: true } })

const shrines = ref([])
onMounted(() => { shrines.value = savedShrines() })
const mine = computed(() => shrines.value.some((s) => s.admin))

const open = ref(false)
const title = ref('')
const rows = ref([])
const busy = ref('')
const error = ref('')
const picked = computed(() => rows.value.filter((r) => r.on))
const ready = computed(() => picked.value.length > 0 && picked.value.length <= FAMILY_LIMITS.people && picked.value.every((r) => r.text.trim()))

function start() {
  error.value = familySupported() ? '' : '这个浏览器太旧，用不了这个功能。换一个浏览器打开再试。'
  // 默认一个都不勾：放谁进去由本人决定
  rows.value = props.people.map((p) => reactive({
    id: p.id, on: false, text: inscriptionOf(p), name: personNameOf(p), photo: getPhoto(p.id), withPhoto: true,
  }))
  open.value = true
}
function close() {
  if (!busy.value) open.value = false
}

async function create() {
  if (!ready.value || busy.value || !familySupported()) return
  busy.value = '正在建祠堂…'
  error.value = ''
  try {
    const shrine = await createShrine({
      title: title.value,
      people: picked.value.map((r) => ({ text: r.text, name: r.name, photo: r.withPhoto ? r.photo : null })),
    }, (i, n) => { busy.value = `正在放照片（${i}/${n}）…` })
    track('family_create')
    // 存不下管理口令时把它带在网址里，进去以后还能管
    const saved = rememberShrine(shrine)
    go(saved ? familyHash(shrine) : manageHash(shrine))
  } catch (err) {
    error.value = `没建成：${err.message}`
    busy.value = ''
  }
}
// 祠堂那一页要整页打开，不走站内切换
function go(hash) {
  window.location.assign(shrinePath(hash))
}
</script>

<template>
  <div v-if="people.length || shrines.length" class="fs">
    <div class="fs-text">
      <h3>{{ shrines.length ? '我们家的祠堂' : '和家人共用' }}</h3>
      <p v-if="shrines.length">进去看看谁来上过香。</p>
      <p v-else>放到一个家族祠堂里，把链接发给家里人，大家都能看到同样的牌位，一起上香。</p>
    </div>
    <div class="fs-btns">
      <button v-for="(s, i) in shrines" :key="s.id" type="button" class="fs-btn fs-btn--main" @click="go(familyHash(s))">
        {{ shrines.length > 1 ? `进入祠堂 ${i + 1}` : '进入祠堂' }}
      </button>
      <button v-if="people.length" type="button" class="fs-btn" :class="{ 'fs-btn--main': !shrines.length }" @click="start">
        {{ mine ? '另建一个' : '和家人共用' }}
      </button>
    </div>

    <Teleport to="body">
      <div v-if="open" class="fs-modal" @click.self="close">
        <div class="fs-dialog" role="dialog" aria-modal="true" aria-label="和家人共用">
          <header>
            <h2>和家人共用</h2>
            <button type="button" class="fs-close" aria-label="关闭" @click="close">✕</button>
          </header>

          <p class="fs-label">把哪几位放进祠堂？</p>
          <ul class="fs-list">
            <li v-for="r in rows" :key="r.id" :class="{ on: r.on }">
              <label class="fs-pick">
                <input v-model="r.on" type="checkbox" />
                <img v-if="r.photo" :src="r.photo" alt="" />
                <span data-keep-script>{{ r.text }}</span>
              </label>
              <div v-if="r.on" class="fs-more">
                <label>牌位上写
                  <input v-model="r.text" type="text" :maxlength="FAMILY_LIMITS.text" />
                </label>
                <label v-if="r.photo" class="fs-check"><input v-model="r.withPhoto" type="checkbox" /> 照片也放进去</label>
              </div>
            </li>
          </ul>
          <p v-if="picked.length > FAMILY_LIMITS.people" class="fs-error">一个祠堂最多放 {{ FAMILY_LIMITS.people }} 位。</p>

          <label class="fs-label" for="fs-title">祠堂叫什么？<small>（可以不填）</small></label>
          <input id="fs-title" v-model="title" class="fs-input" type="text" :maxlength="FAMILY_LIMITS.title" placeholder="比如：陈家祠堂" />

          <div class="fs-notice">
            <p><b>建之前请看一下：</b></p>
            <ul>
              <li>拿到链接的人，都能看到你勾选的姓名和照片。链接只发给家里人，不要发到外面。</li>
              <li>姓名和照片会锁好再存到网站上，没有链接的人打不开，我们也看不到。</li>
              <li>你随时可以撤下某一位，或者把整个祠堂删掉。</li>
              <li>请只放过世的亲人，不要写住址、证件号。</li>
            </ul>
          </div>

          <p v-if="error" class="fs-error" role="alert">{{ error }}</p>
          <div class="fs-actions">
            <button type="button" class="fs-btn" :disabled="!!busy" @click="close">先不建</button>
            <button type="button" class="fs-btn fs-btn--main" :disabled="!ready || !!busy" @click="create">
              {{ busy || (picked.length ? '看过了，建祠堂' : '先勾选先人') }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.fs {
  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px 20px;
  margin-top: 22px; padding: 18px 20px; border-radius: 16px;
  border: 1px solid rgba(154, 106, 42, 0.4); background: #fffaf2;
}
.fs-text { flex: 1 1 260px; }
.fs-text h3 { font-size: 1.1rem; color: #8a2216; }
.fs-text p { margin-top: 4px; color: #5a4a3e; font-size: 0.95rem; line-height: 1.7; }
.fs-btns { display: flex; flex-wrap: wrap; gap: 10px; }
.fs-btn {
  min-height: 46px; padding: 0 20px; border-radius: 12px; border: 1px solid #b98a4a;
  background: #fffaf2; color: #7a4a14; font-size: 1rem;
}
.fs-btn--main { border-color: transparent; background: linear-gradient(135deg, #e0b76e, #f0d091); color: #2a1c0c; font-weight: 600; }
.fs-btn:disabled { opacity: 0.55; cursor: default; }

.fs-modal {
  position: fixed; inset: 0; z-index: 1000; display: flex; align-items: center; justify-content: center;
  background: rgba(10, 8, 5, 0.75);
}
.fs-dialog {
  width: min(560px, 94vw); max-height: 92vh; overflow-y: auto; padding: 22px;
  border-radius: 16px; background: #fbf4e8; color: #392b24; line-height: 1.7;
}
.fs-dialog header { display: flex; align-items: center; justify-content: space-between; }
.fs-dialog h2 { font-size: 1.3rem; color: #8a2216; }
.fs-close { width: 44px; height: 44px; border: none; background: none; color: #756558; font-size: 1.1rem; }
.fs-label { display: block; margin: 14px 0 8px; font-weight: 600; }
.fs-label small { font-weight: 400; color: #756558; }
.fs-list { list-style: none; display: grid; gap: 8px; }
.fs-list li { border: 1px solid #dcc8a6; border-radius: 12px; background: #fffaf2; }
.fs-list li.on { border-color: #b5792c; }
.fs-pick { display: flex; align-items: center; gap: 12px; min-height: 52px; padding: 8px 12px; cursor: pointer; }
.fs-pick input, .fs-check input { width: 22px; height: 22px; flex: none; accent-color: #a8641c; }
.fs-pick img { width: 40px; height: 48px; object-fit: cover; border-radius: 6px; }
.fs-pick span { overflow-wrap: anywhere; }
.fs-more { display: grid; gap: 8px; padding: 0 12px 12px 46px; font-size: 0.95rem; }
.fs-check { display: flex; align-items: center; gap: 8px; min-height: 40px; }
.fs-more input[type='text'], .fs-input {
  width: 100%; min-height: 44px; padding: 6px 12px; border: 1px solid #cdb487; border-radius: 10px;
  background: #fff; color: #392b24; font-family: inherit;
}
.fs-notice { margin-top: 16px; padding: 12px 16px; border-radius: 12px; background: #f3e4c8; }
.fs-notice ul { margin: 6px 0 0 1.2em; }
.fs-notice li { margin-top: 4px; }
.fs-error { margin-top: 10px; color: #a32015; }
.fs-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 16px; }
</style>
