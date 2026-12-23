<script setup>
// 家族祠堂 /jia/#…：家里人点开链接就到这里。编号和钥匙都在 # 后面，见 utils/familyShrine.js。
// 这一页不加载统计和任何外部脚本；标题里不放名字。
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import FamilyCare from '../components/FamilyCare.vue'
import FamilyTablet from '../components/FamilyTablet.vue'
import { isHantPath, loadConverter } from '../i18n/hant.js'
import { isWeChat } from '../utils/familyCare.js'
import { getPhoto } from '../utils/localPhoto.js'
import { inscriptionOf, loadList, personNameOf } from '../utils/myAncestors.js'
import {
  FAMILY_LIMITS, copyText, countShare, dayLabel, deleteShrine, familyHash, familyInviteCard, familySupported,
  forgetShrine, loadPhoto, manageHash, offerIncense, openShrine, parseHash, rememberShrine, rememberWho,
  removeEntry, removePerson, rotateShrine, savePerson, saveTitle, savedShrines, savedWho, shareText, shrineUrl,
} from '../utils/familyShrine.js'

const route = useRoute()
const router = useRouter()

// loading | ready | missing | gone | network | old | deleted
const state = ref('loading')
const shrine = shallowRef(null) // { id, key, admin }
const data = ref({ admin: false, title: '', people: [], entries: [], total: 0 })
const photos = ref({}) // pid -> data:
const remembered = ref([])
const isAdmin = computed(() => data.value.admin)

// 牌位上的字：繁体页把称呼转成繁体，姓名原样不动
const toHantText = shallowRef(null)
if (isHantPath(route.path)) loadConverter().then((fn) => { toHantText.value = fn }).catch(() => {})
function shown(p) {
  const convert = toHantText.value
  if (!convert) return p.text
  return p.name ? p.text.split(p.name).map((s) => (s ? convert(s) : s)).join(p.name) : convert(p.text)
}

function dropPhotos() {
  photos.value = {}
}

async function fetchPhotos(only = null) {
  const target = shrine.value
  for (const p of data.value.people) {
    if (!p.hasPhoto || (only ? p.pid !== only : photos.value[p.pid])) continue
    try {
      const url = await loadPhoto(target, p.pid)
      if (shrine.value?.id !== target.id) return
      photos.value[p.pid] = url
    } catch {
      p.hasPhoto = false // 这张没取到就先只看牌位
    }
  }
}

async function load() {
  const link = parseHash(route.hash)
  if (link.state === 'ok' && shrine.value?.id === link.id && state.value === 'ready') return
  dropPhotos()
  shrine.value = null
  remembered.value = savedShrines()
  if (!familySupported()) return void (state.value = 'old')
  if (link.state !== 'ok') return void (state.value = 'missing')

  state.value = 'loading'
  const known = remembered.value.find((s) => s.id === link.id)
  const target = { id: link.id, key: link.key, admin: link.admin || known?.admin || '' }
  shrine.value = target
  try {
    const result = await openShrine(target)
    if (shrine.value !== target) return
    data.value = result
    state.value = 'ready'
    const saved = rememberShrine(target)
    // 从管理链接进来的：口令存好以后，地址栏换成给家人的链接，免得随手转发出去
    if (link.admin && saved) router.replace({ path: route.path, hash: familyHash(target) })
    fetchPhotos()
  } catch (err) {
    if (shrine.value !== target) return
    state.value = err.code === 'gone' ? 'gone' : ['key', 'bad'].includes(err.code) ? 'missing' : 'network'
  }
}

async function refresh() {
  if (state.value !== 'ready') return
  try {
    const target = shrine.value
    const result = await openShrine(target, { quiet: true })
    if (shrine.value?.id !== target.id) return
    data.value = result
    fetchPhotos()
  } catch (err) {
    if (err.code === 'gone') state.value = 'gone'
  }
}
const onVisible = () => { if (document.visibilityState === 'visible') refresh() }

onMounted(() => {
  load()
  document.addEventListener('visibilitychange', onVisible)
})
onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', onVisible)
})
watch(() => route.hash, load)

function enter(s) {
  router.push({ path: route.path, hash: familyHash(s) })
}

// ── 上香 ──
const who = ref(savedWho())
const message = ref('')
const offering = ref(false)
const lit = ref(false)
const offerNote = ref('')
let litTimer = 0
onBeforeUnmount(() => clearTimeout(litTimer))

async function offer() {
  if (offering.value) return
  offering.value = true
  offerNote.value = ''
  try {
    const entry = await offerIncense(shrine.value, { name: who.value, message: message.value })
    data.value.entries.unshift(entry)
    data.value.total += 1
    rememberWho(entry.name)
    message.value = ''
    lit.value = true
    offerNote.value = '香上好了，家里人打开都能看到。'
    // 手机上香炉在上面，带回去看一眼香点着了
    document.querySelector('.jia-burner')?.scrollIntoView({ block: 'center' })
    clearTimeout(litTimer)
    litTimer = setTimeout(() => { lit.value = false }, 20_000)
  } catch (err) {
    if (err.code === 'gone') state.value = 'gone'
    else offerNote.value = err.code === 'too_many' ? '今天上香的次数太多了，明天再来。' : `没上成：${err.message}`
  } finally {
    offering.value = false
  }
}

// ── 发给家人 ──
const familyLink = computed(() => (shrine.value ? shrineUrl(familyHash(shrine.value)) : ''))
const shareNote = ref('')
const card = ref('')
const cardNames = ref(false)
const inWeChat = isWeChat()

async function copyFamily() {
  const ok = await copyText(shareText(familyLink.value))
  shareNote.value = ok ? '复制好了，去家人群里粘贴。' : '没复制成，长按下面的链接自己复制。'
  countShare()
}
async function makeCard() {
  try {
    card.value = await familyInviteCard(familyLink.value, cardNames.value
      ? { title: data.value.title, names: data.value.people.map(shown) } : {})
    return true
  } catch {
    shareNote.value = '图片没做出来，先用上面的「复制链接」。'
    return false
  }
}
async function showCard() {
  if (await makeCard()) countShare()
}
watch(cardNames, () => { if (card.value) makeCard() })
watch(familyLink, () => { card.value = '' })

// ── 管理（只有建祠堂的人）──
const manageNote = ref('')
const working = ref(false)
const editing = ref(null) // { pid|null, text, name, photo, preview }
const titleDraft = ref(null)
const localPeople = computed(() => {
  if (!editing.value || editing.value.pid) return []
  return loadList().map((p) => ({ id: p.id, text: inscriptionOf(p), name: personNameOf(p) }))
})

async function manage(task, done) {
  if (working.value) return
  working.value = true
  manageNote.value = ''
  try {
    await task()
    manageNote.value = done
  } catch (err) {
    if (err.code === 'gone') state.value = 'gone'
    else manageNote.value = `没成：${err.message}`
  } finally {
    working.value = false
  }
}
function setPreview(photo) {
  if (editing.value.preview?.startsWith('blob:')) URL.revokeObjectURL(editing.value.preview)
  editing.value.photo = photo
  editing.value.preview = photo ? (typeof photo === 'string' ? photo : URL.createObjectURL(photo)) : ''
}
function edit(p = null) {
  editing.value = reactive({ pid: p?.pid || null, text: p?.text || '', name: p?.name || '', photo: null, preview: '' })
  nextTick(() => document.getElementById('jia-edit-text')?.focus())
}
function fillFrom(p) {
  editing.value.text = p.text
  editing.value.name = p.name
  setPreview(getPhoto(p.id))
}
function pickPhoto(e) {
  const file = e.target.files?.[0]
  e.target.value = ''
  if (file) setPreview(file)
}
const savePersonEdit = () => manage(async () => {
  const e = editing.value
  // 牌位上的字改过以后，原来记的姓名可能对不上，对不上就不记
  const pid = await savePerson(shrine.value, { ...e, name: e.name && e.text.includes(e.name) ? e.name : '' })
  setPreview(null)
  editing.value = null
  await refresh()
  if (e.pid) await fetchPhotos(pid)
}, '改好了，家里人再打开就能看到。')
function takeDown(p) {
  if (!window.confirm(`把「${shown(p)}」从祠堂撤下？照片也会一起删掉。`)) return
  manage(async () => {
    await removePerson(shrine.value, p.pid)
    await refresh()
  }, '已经撤下。')
}
function dropEntry(e) {
  if (!window.confirm('删掉这一条记录？')) return
  manage(async () => {
    await removeEntry(shrine.value, e.eid)
    await refresh()
  }, '已经删掉。')
}
const saveTitleEdit = () => manage(async () => {
  await saveTitle(shrine.value, titleDraft.value)
  titleDraft.value = null
  await refresh()
}, '名字改好了。')
const copyManage = async () => {
  manageNote.value = await copyText(shrineUrl(manageHash(shrine.value)))
    ? '管理链接复制好了。存到自己的备忘录里，不要发到群里。' : '没复制成，换个浏览器试试。'
}
function newLink() {
  if (!window.confirm('换一个新链接？旧链接马上打不开，你要把新链接再发给家里人。牌位和上香记录都还在。')) return
  manage(async () => {
    const next = await rotateShrine(shrine.value)
    shrine.value = next
    const saved = savedShrines().some((s) => s.id === next.id)
    await router.replace({ path: route.path, hash: saved ? familyHash(next) : manageHash(next) })
  }, '换好了。旧链接已经打不开，请把新链接发给家里人。')
}
function removeAll() {
  if (!window.confirm('把整个祠堂删掉？牌位、照片、上香记录都会删掉，家里人也打不开了，找不回来。你自己手机上「我的先人」不受影响。')) return
  manage(async () => {
    await deleteShrine(shrine.value)
    forgetShrine(shrine.value.id)
    dropPhotos()
    state.value = 'deleted'
    shrine.value = null
  }, '')
}
function forget() {
  if (!window.confirm('这台设备上不再记住这个祠堂？以后要用家人发的链接才能进来。')) return
  forgetShrine(shrine.value.id)
  window.location.assign('/ancestors/')
}
</script>

<template>
  <main class="jia">
    <nav class="jia-top"><router-link to="/ancestors/">← 拜祭先人</router-link></nav>

    <section v-if="state !== 'ready'" class="jia-msg" :role="state === 'loading' ? 'status' : 'alert'">
      <template v-if="state === 'loading'"><h1>家族祠堂</h1><p>正在打开…</p></template>
      <template v-else-if="state === 'missing'">
        <h1>链接好像少了一截</h1>
        <p>有的聊天软件会把链接的后半段弄丢，这样就打不开祠堂。</p>
        <p>请回到家人发来的消息，把链接<b>从头到尾</b>复制，再粘贴到浏览器里打开；或者请家人发一张带二维码的邀请图给你。</p>
      </template>
      <template v-else-if="state === 'gone'">
        <h1>这个祠堂打不开了</h1>
        <p>可能是建祠堂的家人把它收起来了，或者换了新的链接。</p>
        <p>问一问发链接给你的家人，请他再发一次。</p>
      </template>
      <template v-else-if="state === 'network'">
        <h1>暂时没连上</h1><p>网络不太通，等一会儿再试。</p>
        <button type="button" class="jia-btn jia-btn--main" @click="load">再试一次</button>
      </template>
      <template v-else-if="state === 'old'">
        <h1>这个浏览器打不开祠堂</h1><p>换一个新一点的浏览器，或者用手机打开这条链接。</p>
      </template>
      <template v-else><h1>祠堂已经删掉了</h1><p>牌位、照片和上香记录都删掉了，发出去的链接也打不开了。</p></template>

      <template v-if="state === 'missing' && remembered.length">
        <p>这台设备打开过家里的祠堂，也可以直接进去：</p>
        <button v-for="(s, i) in remembered" :key="s.id" type="button" class="jia-btn jia-btn--main" @click="enter(s)">
          {{ remembered.length > 1 ? `进入祠堂 ${i + 1}` : '进入我们家的祠堂' }}
        </button>
      </template>
      <router-link v-if="state !== 'loading'" to="/ancestors/" class="jia-btn">去拜祭先人</router-link>
    </section>

    <template v-else>
      <section class="jia-hall">
        <h1><span v-if="data.title" data-keep-script>{{ data.title }}</span><template v-else>家族祠堂</template></h1>
        <div v-if="data.people.length" class="jia-tablets" data-keep-script>
          <FamilyTablet
            v-for="p in data.people" :key="p.pid" :text="shown(p)" :photo="photos[p.pid] || ''" :pending="p.hasPhoto"
          />
        </div>
        <p v-else class="jia-empty">祠堂里还没有牌位。</p>
        <div class="jia-burner" :class="{ lit }" aria-hidden="true">
          <i></i><i></i><i></i>
          <img src="/ritual/incense.webp" alt="" />
        </div>
      </section>

      <section class="jia-card jia-offer">
        <h2>上一炷香</h2>
        <div class="jia-fields">
          <label>你是家里的谁？<small>（可以不填）</small>
            <input v-model="who" type="text" :maxlength="FAMILY_LIMITS.name" placeholder="比如：大哥、小妹" autocomplete="off" />
          </label>
          <label>想说的话<small>（可以不填）</small>
            <input v-model="message" type="text" :maxlength="FAMILY_LIMITS.message" placeholder="比如：爸，我们都好" autocomplete="off" />
          </label>
        </div>
        <button type="button" class="jia-btn jia-btn--main jia-btn--big" :disabled="offering" @click="offer">{{ offering ? '正在上香…' : '上香' }}</button>
        <p v-if="offerNote" class="jia-note" role="status">{{ offerNote }}</p>
      </section>

      <section class="jia-card">
        <h2>谁来过</h2>
        <p v-if="!data.entries.length" class="jia-note">还没有人上香。你来上第一炷吧。</p>
        <ul v-else class="jia-entries">
          <li v-for="e in data.entries" :key="e.eid">
            <p><b v-if="e.name" data-keep-script>{{ e.name }}</b><b v-else>一位家人</b> {{ dayLabel(e.at) }}上了一炷香</p>
            <p v-if="e.message" class="jia-said" data-keep-script>「{{ e.message }}」</p>
            <button v-if="isAdmin" type="button" class="jia-link" :disabled="working" @click="dropEntry(e)">删掉</button>
          </li>
        </ul>
        <p v-if="data.total > data.entries.length" class="jia-note">一共 {{ data.total }} 次，这里列出最近的。</p>
      </section>

      <section class="jia-card">
        <h2>叫家里人一起来</h2>
        <p class="jia-note">点开就能上香，不用注册。拿到链接的人都能看到这里的姓名和照片，请只发给家里人。</p>
        <div class="jia-row">
          <button type="button" class="jia-btn jia-btn--main" @click="copyFamily">复制链接</button>
          <button type="button" class="jia-btn" @click="showCard">做一张邀请图</button>
        </div>
        <p v-if="shareNote" class="jia-note" role="status">{{ shareNote }}</p>
        <p v-if="shareNote.startsWith('没')" class="jia-url" data-keep-script>{{ familyLink }}</p>
        <div v-if="card" class="jia-invite">
          <img :src="card" alt="邀请家里人的二维码图片" />
          <p class="jia-note">{{ inWeChat ? '长按图片，选「发送给朋友」。' : '在手机上长按图片可以保存或转发。' }}家人扫码就能进来。</p>
          <label v-if="isAdmin" class="jia-check"><input v-model="cardNames" type="checkbox" /> 图上写出祠堂名字和先人称呼</label>
          <a v-if="!inWeChat" :href="card" download="家族祠堂邀请.png" class="jia-btn">保存图片</a>
        </div>
      </section>

      <FamilyCare class="jia-remind" kind="ancestor" remind-only />

      <details v-if="isAdmin" class="jia-card jia-manage">
        <summary>管理祠堂<small>（只有你看得到）</small></summary>

        <h3>牌位</h3>
        <ul class="jia-people">
          <li v-for="p in data.people" :key="p.pid">
            <span data-keep-script>{{ shown(p) }}</span>
            <button type="button" class="jia-link" :disabled="working" @click="edit(p)">修改</button>
            <button type="button" class="jia-link" :disabled="working" @click="takeDown(p)">撤下</button>
          </li>
        </ul>
        <button v-if="!editing && data.people.length < FAMILY_LIMITS.people" type="button" class="jia-btn" @click="edit()">＋ 再放一位</button>
        <div v-if="editing" class="jia-edit">
          <div v-if="localPeople.length" class="jia-row">
            <button v-for="p in localPeople" :key="p.id" type="button" class="jia-chip" data-keep-script @click="fillFrom(p)">{{ p.text }}</button>
          </div>
          <label>牌位上写
            <input id="jia-edit-text" v-model="editing.text" type="text" :maxlength="FAMILY_LIMITS.text" placeholder="比如：先父 某某某 大人之位" />
          </label>
          <img v-if="editing.preview" :src="editing.preview" alt="选好的照片" class="jia-preview" />
          <div class="jia-row">
            <label class="jia-btn">{{ editing.pid ? '换照片' : '放照片' }}<input type="file" accept="image/*" hidden @change="pickPhoto" /></label>
            <button v-if="editing.preview" type="button" class="jia-btn" @click="setPreview(null)">不要这张</button>
          </div>
          <div class="jia-row">
            <button type="button" class="jia-btn jia-btn--main" :disabled="working || !editing.text.trim()" @click="savePersonEdit">{{ working ? '正在保存…' : '保存' }}</button>
            <button type="button" class="jia-btn" :disabled="working" @click="setPreview(null); editing = null">取消</button>
          </div>
        </div>

        <h3>祠堂名字</h3>
        <button v-if="titleDraft === null" type="button" class="jia-btn" @click="titleDraft = data.title">改名字</button>
        <div v-else class="jia-row">
          <input v-model="titleDraft" type="text" :maxlength="FAMILY_LIMITS.title" aria-label="祠堂名字" placeholder="比如：陈家祠堂" />
          <button type="button" class="jia-btn jia-btn--main" :disabled="working" @click="saveTitleEdit">保存</button>
        </div>

        <h3>管理链接</h3>
        <p class="jia-note">换手机、清理浏览器以后，要靠它才能修改或删掉祠堂。请复制一份自己存好。它和发给家人的链接不一样，<b>不要发到群里</b>，拿到它的人能改能删。</p>
        <button type="button" class="jia-btn" @click="copyManage">复制管理链接（自己留着）</button>

        <h3>换新链接</h3>
        <p class="jia-note">链接不小心发到外面了，就换一个。旧链接马上打不开。</p>
        <button type="button" class="jia-btn" :disabled="working" @click="newLink">换一个新链接</button>

        <h3>删掉祠堂</h3>
        <button type="button" class="jia-btn jia-btn--del" :disabled="working" @click="removeAll">删掉整个祠堂</button>
      </details>
      <p v-if="manageNote" class="jia-toast" role="status" @click="manageNote = ''">{{ manageNote }}</p>
      <p v-if="!isAdmin" class="jia-forget"><button type="button" class="jia-link" @click="forget">这不是我的手机，别记住这个祠堂</button></p>
    </template>
  </main>
</template>

<style scoped>
.jia {
  min-height: 100vh; padding: 12px max(14px, calc((100% - 860px) / 2)) 64px;
  background: #f7f0e6; color: #392b24; font-size: 1.05rem; line-height: 1.8;
}
.jia-top a { display: inline-block; padding: 8px 0; color: #756558; }
.jia h2 { color: #7a2a1c; font-size: 1.25rem; }
.jia h3 { margin-top: 22px; color: #7a2a1c; font-size: 1.05rem; }

.jia-msg { display: grid; justify-items: center; gap: 14px; max-width: 560px; margin: 12vh auto 0; text-align: center; }
.jia-msg h1 { color: #7a2a1c; font-size: 1.6rem; }

.jia-hall {
  padding: 26px 14px 14px; border-radius: 20px; text-align: center;
  background: radial-gradient(ellipse at 50% 35%, rgba(214, 140, 52, 0.42), transparent 62%), linear-gradient(#3b1f10, #1d0f08);
  box-shadow: inset 0 0 0 1px rgba(242, 200, 121, 0.35);
}
.jia-hall h1 { color: #f5d9a0; font-size: 1.8rem; letter-spacing: 0.14em; }
.jia-tablets { display: flex; flex-wrap: wrap; justify-content: center; align-items: flex-end; gap: 22px 20px; margin-top: 20px; }
.jia-empty { padding: 40px 0; color: #e8cfa6; }

.jia-burner { position: relative; width: 104px; margin: 14px auto 0; }
.jia-burner img { width: 100%; filter: saturate(0.8) brightness(0.86); transition: filter 1s; }
.jia-burner.lit img { filter: none; }
.jia-burner i {
  position: absolute; top: 2px; left: 42%; width: 3px; height: 60px; margin-top: -58px; border-radius: 50%;
  background: linear-gradient(to top, rgba(255, 240, 215, 0.7), transparent); filter: blur(2px); opacity: 0;
}
.jia-burner i:nth-child(2) { left: 48%; animation-delay: 0.8s !important; }
.jia-burner i:nth-child(3) { left: 57%; animation-delay: 1.5s !important; }
.jia-burner.lit i { animation: jiaSmoke 4s ease-out infinite; }
@keyframes jiaSmoke {
  0% { opacity: 0; transform: translateY(24px) scaleX(1); }
  30% { opacity: 0.9; }
  100% { opacity: 0; transform: translateY(-34px) translateX(8px) scaleX(4); }
}

.jia-card { margin-top: 18px; padding: 20px; border-radius: 16px; border: 1px solid #e2d0b2; background: #fffaf2; }
.jia-offer { text-align: center; }
.jia-fields { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 12px; margin: 12px 0 16px; text-align: left; }
.jia label small, .jia summary small { color: #756558; font-weight: 400; }
.jia input[type='text'] {
  display: block; width: 100%; min-height: 48px; padding: 8px 12px; border: 1px solid #cdb487; border-radius: 10px;
  background: #fff; color: #392b24; font: inherit;
}
.jia-btn {
  display: inline-flex; align-items: center; justify-content: center; min-height: 48px; padding: 6px 20px;
  border: 1px solid #b98a4a; border-radius: 12px; background: #fffaf2; color: #7a4a14; font-size: 1rem; cursor: pointer;
}
.jia-btn--main { border-color: transparent; background: linear-gradient(135deg, #e0b76e, #f0d091); color: #2a1c0c; font-weight: 600; }
.jia-btn--big { width: min(320px, 100%); min-height: 60px; font-size: 1.3rem; letter-spacing: 0.3em; text-indent: 0.3em; }
.jia-btn--del { border-color: #c98a80; color: #a32015; }
.jia-btn:disabled { opacity: 0.55; cursor: default; }
.jia-row { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 12px; }
.jia-row > input[type='text'] { flex: 1 1 180px; width: auto; }
.jia-note { margin-top: 8px; color: #5a4a3e; font-size: 0.98rem; }
.jia-url { margin-top: 8px; font-size: 0.85rem; overflow-wrap: anywhere; user-select: all; }
.jia-link { min-height: 44px; padding: 0 8px; border: none; background: none; color: #8a4a1c; font-size: 0.95rem; text-decoration: underline; text-underline-offset: 3px; }

.jia-entries { list-style: none; margin-top: 6px; }
.jia-entries li { display: grid; grid-template-columns: 1fr auto; align-items: center; padding: 10px 0; border-bottom: 1px solid #eedfc6; }
.jia-entries li:last-child { border-bottom: none; }
.jia-entries p { grid-column: 1; overflow-wrap: anywhere; }
.jia-entries .jia-link { grid-column: 2; grid-row: 1; }
.jia-said { color: #5a4a3e; }

.jia-invite { display: grid; justify-items: center; gap: 10px; margin-top: 14px; }
.jia-invite img { width: min(280px, 100%); border-radius: 10px; }
.jia-check { display: flex; align-items: center; gap: 8px; min-height: 44px; }
.jia-check input { width: 22px; height: 22px; accent-color: #a8641c; }

/* 提醒那块沿用礼佛页的深色样子 */
.jia-remind { margin-top: 18px; padding: 20px; background: #2c1a10; color: #f7efe0; }

.jia-manage summary { min-height: 44px; cursor: pointer; color: #7a2a1c; font-size: 1.15rem; font-weight: 600; }
.jia-people { list-style: none; }
.jia-people li { display: flex; align-items: center; gap: 6px; border-bottom: 1px solid #eedfc6; }
.jia-people span { flex: 1; overflow-wrap: anywhere; }
.jia-people + .jia-btn { margin-top: 12px; }
.jia-edit { margin-top: 12px; padding: 14px; border-radius: 12px; background: #f6ead4; }
.jia-chip { min-height: 40px; padding: 4px 12px; border: 1px solid #cdb487; border-radius: 999px; background: #fff; color: #5a4a3e; font-size: 0.92rem; }
.jia-edit > label { display: block; margin-top: 10px; }
.jia-preview { width: 110px; margin-top: 10px; border-radius: 8px; }
.jia-toast {
  position: fixed; left: 50%; bottom: 20px; z-index: 999; width: max-content; max-width: calc(100% - 32px); transform: translateX(-50%);
  padding: 12px 18px; border-radius: 12px; background: #2c1a10; color: #f5d9a0; cursor: pointer;
}
.jia-forget { margin-top: 14px; text-align: center; }
</style>
<style>
/* 上香时手机上别让悬浮的音乐按钮挡住内容 */
#app:has(main.jia) > .audio-btn { bottom: 16px; }
</style>
