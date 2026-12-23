<script setup>
import { useWakeLock } from '../composables/useWakeLock.js'
import { computed, nextTick, ref, watch, onMounted, onBeforeUnmount } from 'vue'
import { useRoute } from 'vue-router'
import { ANCESTORS } from '../data/ancestors.js'
import AncestorStage from '../components/AncestorStage.vue'
import RitualPanel from '../components/ritual/RitualPanel.vue'
import { useRitual } from '../composables/useRitual.js'
import AncestorWishForm from '../components/AncestorWishForm.vue'
import DedicationDone from '../components/DedicationDone.vue'
import RitualNav from '../components/RitualNav.vue'
import FamilyCare from '../components/FamilyCare.vue'
import InviteBanner from '../components/InviteBanner.vue'
import { saveLocalRequest as apiFetch } from '../utils/localRecords.js'
import { getPhoto, getName, getField, saveField, saveName, savePhoto } from '../utils/localPhoto.js'
import {
  buildInscription,
  hasInscription,
  MEMORIAL_NAME_FIELD,
  matchesTemplateInscription,
  normalizeInscription,
  relationshipLabel,
} from '../utils/memorialInscription.js'
import NotFoundPage from './NotFoundPage.vue'
import { FAMILY_BAR_MS, familyBarShown, markFamilyBarShown } from '../utils/familyBar.js'
import { track } from '../utils/analytics.js'
import { ensurePerson, findPerson, relLabel, templateOf } from '../utils/myAncestors.js'

const route = useRoute()

// 2026-12-21 祭祀首页改成自己添加先人：网址 /ancestor/<底图>/?p=<这一位的 id>。
// 没有 p 就是这张底图本身（id 和 slug 相同，接得上以前存的数据，也是搜索进来的页面）。
// slug 仍是底图（牌位图、说明文字、分享称呼），rel 决定牌位格式，storeKey 是这一位的存储键
const personTick = ref(0)
const ancestor = computed(() => {
  personTick.value // 保存姓名时可能刚把这一位加进列表
  const tpl = ANCESTORS.find(a => a.slug === route.params.slug)
  if (!tpl) return null
  const pid = typeof route.query.p === 'string' && route.query.p ? route.query.p : tpl.slug
  const person = findPerson(pid)
  if (person && templateOf(person.rel) === tpl.slug) {
    const own = person.rel !== tpl.slug
    return {
      ...tpl,
      rel: person.rel,
      storeKey: person.id,
      name: own ? relLabel(person.rel) : tpl.name,
      title: own ? buildInscription(person.rel, '') : tpl.title,
    }
  }
  return { ...tpl, rel: tpl.slug, storeKey: tpl.slug }
})

// 提交成功后停在本页展示回向确认，而不是直接跳回列表
const submitted = ref(null)
// 2026-10-15 改成和礼佛页一样：牌位全屏，供养/导航收进右侧抽屉
const drawerOpen = ref(false)
// 抽屉开着时给 <html> 打个记号，让悬浮的音乐按钮在手机上先藏起来，免得盖住底部的提交按钮条
watch(drawerOpen, (open) => document.documentElement.classList.toggle('drawer-open', open))
onBeforeUnmount(() => document.documentElement.classList.remove('drawer-open'))
const drawerId = 'ancestor-offering-panel'
const nameInputId = 'ancestor-person-name'
const panelToggle = ref(null)

// The old catalogue stored a complete customName string. Keep that string as
// full-text mode unless our separate raw-name field proves it came from the
// template editor introduced here.
const inscriptionMode = ref('name')
const draftPersonName = ref('')
const draftInscription = ref('')
const savedPersonName = ref(null)
const nameInput = ref(null)
const saveState = ref('idle')
const saveError = ref('')
const storageReadWarning = ref('')

function closeDrawer() {
  drawerOpen.value = false
  hydrateInscriptionEditor()
  // Return keyboard focus to the control that reopened the drawer. This also
  // keeps focus inside the visible page when the mobile toggle is hidden.
  nextTick(() => panelToggle.value?.focus({ preventScroll: true }))
}

function toggleDrawer() {
  if (drawerOpen.value) {
    closeDrawer()
    return
  }
  drawerOpen.value = true
}

function openNameEditor() {
  drawerOpen.value = true
  saveState.value = 'idle'
  saveError.value = ''
  nextTick(() => nameInput.value?.focus())
}

function markEditorDirty() {
  saveState.value = 'dirty'
  saveError.value = ''
}

function restoreStoredInscription(slug, inscription, personName) {
  // Best-effort rollback keeps the two local fields aligned when a browser
  // rejects the second write (for example because storage quota is exhausted).
  try { saveName(slug, inscription || '') } catch (error) { /* keep error state */ }
  try { saveField(slug, MEMORIAL_NAME_FIELD, personName) } catch (error) { /* keep error state */ }
}

function saveInscription() {
  if (saveState.value === 'saving' || !ancestor.value?.slug) return

  const slug = ancestor.value.storeKey
  const rel = ancestor.value.rel
  const previousInscription = customName.value
  const previousPersonName = savedPersonName.value
  const nextPersonName = normalizeInscription(draftPersonName.value)
  const nextFullText = normalizeInscription(draftInscription.value)
  let nextInscription = ''

  saveState.value = 'saving'
  saveError.value = ''

  try {
    if (inscriptionMode.value === 'name') {
      nextInscription = nextPersonName
        ? buildInscription(rel, nextPersonName, ancestor.value.title || ancestor.value.name)
        : ''
      saveName(slug, nextInscription)
      saveField(slug, MEMORIAL_NAME_FIELD, nextPersonName || null)
    } else {
      if (!nextFullText) throw new Error('请填写牌位全文，或切换按姓名生成。')
      nextInscription = nextFullText
      saveName(slug, nextInscription)
      saveField(slug, MEMORIAL_NAME_FIELD, null)
    }

    customName.value = nextInscription || null
    // 从网址直接进来、首页还没添加过这一位：填了牌位就加进「我的先人」
    if (nextInscription) {
      try { ensurePerson(slug, rel); personTick.value += 1 } catch { /* 列表存不进去不影响牌位 */ }
    }
    // Full-text mode intentionally clears the template marker. Otherwise a
    // later reopen could treat an old raw name as authoritative and rebuild
    // over the explicitly edited inscription.
    savedPersonName.value = inscriptionMode.value === 'name' ? (nextPersonName || null) : null
    draftInscription.value = nextInscription || defaultInscription.value
    saveState.value = 'saved'
  } catch (error) {
    restoreStoredInscription(slug, previousInscription, previousPersonName)
    saveState.value = 'error'
    saveError.value = error?.message === '请填写牌位全文，或切换按姓名生成。'
      ? error.message
      : '未保存：本设备暂时无法写入牌位设置，请检查浏览器本地存储权限后重试。'
  }
}

function onKeydown(event) {
  if (event.key === 'Escape' && drawerOpen.value) closeDrawer()
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))

const customPhoto = ref(null)
const customName = ref(null)
// 有照片时：photo-front 牌位在后照片在前（默认）；tablet-front 照片在后牌位在前。每位先人各记各的
const photoLayout = ref('photo-front')

async function onPickPhoto(file) {
  const key = ancestor.value?.storeKey
  if (!key) return
  try {
    customPhoto.value = await savePhoto(key, file)
    ensurePerson(key, ancestor.value.rel)
    personTick.value += 1
  } catch {
    storageReadWarning.value = '照片没存进去：照片太大或浏览器空间满了，换一张小一点的试试。'
  }
}

function onToggleLayout() {
  photoLayout.value = photoLayout.value === 'photo-front' ? 'tablet-front' : 'photo-front'
  try { saveField(ancestor.value.storeKey, 'photo_layout', photoLayout.value) } catch { /* 存不了就只管这一次 */ }
}
const ritual = useRitual('ancestor')

// Keep the shared RitualPanel's state and rendering intact, but close this
// page's drawer by semantic ritual key before watching a memorial action or bow.
// This avoids matching translated button text or depending on child markup.
const ritualPanel = {
  ...ritual,
  act(key) {
    ritual.act(key)
    // 奠酒、烧纸点完面板不收，要手动收（2026-11-09 David，平板/横屏上面板在旁边）；
    // 手机竖屏面板是全屏的，不收就看不到动画，仍自动收。叩拜一律自动收。
    const panelCoversStage = window.innerWidth < 600
    if (key === 'bow' || (panelCoversStage && ['wine', 'paper'].includes(key))) closeDrawer()
  },
}

const displayAncestorName = computed(() => {
  const savedInscription = normalizeInscription(customName.value)
  return savedInscription || buildInscription(
    ancestor.value?.rel,
    '',
    ancestor.value?.title || ancestor.value?.name || '先祖之位',
  )
})
const defaultRelationship = computed(() => {
  return relationshipLabel(ancestor.value?.rel)
})

const defaultInscription = computed(() => buildInscription(
  ancestor.value?.rel,
  '',
  ancestor.value?.title || ancestor.value?.name || '先祖之位',
))

const liveInscription = computed(() => {
  if (inscriptionMode.value === 'full') {
    return normalizeInscription(draftInscription.value) || defaultInscription.value
  }
  return buildInscription(
    ancestor.value?.rel,
    draftPersonName.value,
    ancestor.value?.title || ancestor.value?.name || '先祖之位',
  )
})

const isCustomInscription = computed(() => hasInscription(customName.value))
const editorModeDescription = computed(() => inscriptionMode.value === 'full'
  ? '完整牌位文字模式：原有文字会按原样保留。'
  : '姓名模板模式：只在保存时按当前关系生成牌位文字。')

function readLocal(read, fallback, label) {
  try {
    return read()
  } catch (error) {
    storageReadWarning.value = `${label}暂时无法读取，请检查浏览器的本地存储权限。`
    return fallback
  }
}

function hydrateInscriptionEditor() {
  const savedInscription = normalizeInscription(customName.value)
  const rawCandidate = normalizeInscription(savedPersonName.value)
  const rawName = matchesTemplateInscription(
    ancestor.value?.rel,
    rawCandidate,
    savedInscription,
    ancestor.value?.title || ancestor.value?.name || '先祖之位',
  ) ? rawCandidate : ''
  draftPersonName.value = rawName
  draftInscription.value = savedInscription || defaultInscription.value
  // A matching raw name is our explicit marker. Otherwise the old customName
  // stays in full-text mode, even if it happens to look like a person's name.
  inscriptionMode.value = rawName ? 'name' : savedInscription ? 'full' : 'name'
  saveState.value = 'idle'
  saveError.value = ''
}

function syncAncestorState() {
  if (!ancestor.value) return
  storageReadWarning.value = ''
  customPhoto.value = readLocal(
    () => getPhoto(ancestor.value.storeKey),
    null,
    '个性化照片',
  )
  customName.value = readLocal(
    () => getName(ancestor.value.storeKey),
    null,
    '牌位文字',
  )
  photoLayout.value = readLocal(
    () => getField(ancestor.value.storeKey, 'photo_layout'),
    null,
    '照片摆法',
  ) === 'tablet-front' ? 'tablet-front' : 'photo-front'
  savedPersonName.value = readLocal(
    () => getField(ancestor.value.storeKey, MEMORIAL_NAME_FIELD),
    null,
    '先人姓名',
  )
  hydrateInscriptionEditor()
}

// 叩拜动作播完后，在舞台下方浮出「叫家人一起来 / 提醒我」；家人从邀请链接进来时顶部给一句说明
const showFamilyBar = ref(false)
const familyBarDismissed = ref(false)
let familyBarTimer = null
watch(() => ritual.state.done.bow, (bowed) => {
  clearTimeout(familyBarTimer)
  if (bowed && !familyBarDismissed.value && !familyBarShown()) {
    familyBarTimer = setTimeout(() => {
      if (familyBarShown()) return
      markFamilyBarShown()
      familyBarDismissed.value = true // 本页也只弹这一次
      showFamilyBar.value = true
      familyBarTimer = setTimeout(() => { showFamilyBar.value = false }, FAMILY_BAR_MS)
    }, 3500)
  }
})
onBeforeUnmount(() => clearTimeout(familyBarTimer))
const invited = computed(() => route.query.invite === '1')
const inviteDismissed = ref(false)

function resetStageState() {
  ritual.reset()
  showFamilyBar.value = false
}

function applyPageMeta() {
  if (!ancestor.value) return
  const a = ancestor.value
  document.title = `${a.name} 拜祭 | 在线祭拜先人 - fopusha.com`
  document.querySelector('meta[name="description"]')?.setAttribute(
    'content',
    `虔诚祭拜${a.name}，${a.subtitle}。${a.desc} 在线发愿，功德回向先人。`
  )
}

watch(
  () => [route.params.slug, route.query.p],
  () => {
    syncAncestorState()
    resetStageState()
    submitted.value = null
    drawerOpen.value = false
    applyPageMeta()
  },
  { immediate: true }
)

async function onSubmit(payload) {
  const res = await apiFetch('/ancestor-wishes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...payload, ancestor: ancestor.value?.slug }),
  })
  const data = await res.json()
  if (!res.ok || data.status !== 'success') {
    throw new Error(data.message || '提交失败')
  }
  track('ancestor_worship_submit', { ancestor: ancestor.value?.slug })
  submitted.value = payload
  drawerOpen.value = true
}

// 顶部导航与提交后面板共用同一组按钮
// 2026-12-04 David：每个人要祭的先人不一样，不放「进入下一页：某某」，只给回祭祀首页、回主页、去祈福
const doneActions = computed(() => {
  return [
    { label: '返回祭祀首页', to: '/ancestors/', primary: true },
    { label: '返回主页', to: '/' },
    { label: '进入祈福', to: { path: '/', hash: '#blessing-pool-title' } },
  ]
})

// 叩拜时不碰手机，保持屏幕常亮；最后一次触碰 5 分钟后交回系统熄屏设置
useWakeLock()
</script>

<template>
  <div v-if="ancestor" class="prayer-shell">
    <div class="prayer-frame">
    <div class="prayer-layout" :class="{ 'drawer-open': drawerOpen }">
      <section class="stage-section card">
        <AncestorStage
          :ancestor="ancestor"
          :custom-photo="customPhoto"
          :custom-name="customName"
          :ritual="ritual"
          :photo-layout="photoLayout"
          @edit-name="openNameEditor"
          @pick-photo="onPickPhoto"
          @toggle-layout="onToggleLayout"
        />
        <InviteBanner
          v-if="invited && !inviteDismissed"
          kind="ancestor"
          :slug="ancestor.rel"
          action-label="开始祭拜"
          @start="drawerOpen = true; inviteDismissed = true"
          @close="inviteDismissed = true"
        />
        <FamilyCare
          v-if="showFamilyBar && !drawerOpen"
          kind="ancestor"
          :slug="ancestor.rel"
          variant="bar"
          @close="showFamilyBar = false; familyBarDismissed = true"
        />
      </section>

      <button
        type="button"
        ref="panelToggle"
        class="panel-toggle"
        :class="{ open: drawerOpen }"
        :aria-expanded="drawerOpen"
        :aria-controls="drawerId"
        :aria-label="drawerOpen ? '收起祭祖供养面板' : '打开祭祖供养面板'"
        @click="toggleDrawer"
      >
        {{ drawerOpen ? '收起供养' : '祭祖供养' }}
      </button>

      <button
        v-if="drawerOpen"
        type="button"
        class="drawer-backdrop"
        aria-label="关闭祭祖供养面板"
        @click="closeDrawer"
      ></button>

      <section
        :id="drawerId"
        class="panel-section card"
        :class="{ open: drawerOpen }"
        :aria-hidden="!drawerOpen"
        :inert="!drawerOpen"
      >
        <div class="panel-header">
          <span class="panel-kicker">祭祖供养</span>
          <button type="button" class="panel-close" aria-label="收起祭祖供养面板" @click="closeDrawer">收起面板</button>
        </div>
        <div class="panel-scroll">
          <h1 class="namo-title">{{ displayAncestorName }}</h1>
          <p class="ritual-focus-note">
            <span aria-hidden="true">🍶</span>
            <strong>祭祀动作</strong>
            <span>叩拜点击后会自动收起面板，方便观看祭拜动作；平板和横屏上奠酒、烧纸不收面板，看完点「收起」即可。</span>
          </p>
          <div class="ancestor-ritual-panel">
            <RitualPanel v-if="!submitted" :ritual="ritualPanel" homage-title="祭奠" />
          </div>
          <DedicationDone
            v-if="submitted"
            kind="ancestor"
            :subject-name="displayAncestorName"
            :name="submitted.username"
            :age="submitted.age"
            :wish="submitted.wish"
            :email="submitted.email || ''"
            :actions="doneActions"
          />

          <template v-else>
            <AncestorWishForm
                :key="ancestor.storeKey"
              :slug="ancestor.storeKey"
              :default-wish="ancestor.wish"
              :default-ancestor-name="displayAncestorName"
              :default-relationship="defaultRelationship"
              :on-submit="onSubmit"
              submit-slot="#ancestor-submit-slot"
            />
          </template>
          <FamilyCare kind="ancestor" :slug="ancestor.rel" />
          <p class="family-shrine-tip">想让家里人看到同样的牌位、知道谁来上过香？<router-link to="/ancestors/">到「拜祭先人」点「和家人共用」</router-link>。</p>
          <section class="inscription-editor" aria-labelledby="inscription-editor-title">
          <div class="editor-title-row">
            <div>
              <p class="editor-kicker">牌位设置</p>
              <h2 id="inscription-editor-title">填写或修改先人姓名</h2>
            </div>
            <span class="editor-state-label">{{ isCustomInscription ? '已设置' : '使用默认' }}</span>
          </div>
          <p class="editor-note">姓名和牌位文字只保存在当前设备。这里的格式是可编辑的展示模板，不代表唯一的传统写法。</p>
          <div class="editor-mode" role="radiogroup" aria-label="牌位编辑方式">
            <label class="editor-mode-option">
              <input v-model="inscriptionMode" type="radio" value="name" @change="markEditorDirty" />
              <span>按先人姓名生成</span>
            </label>
            <label class="editor-mode-option">
              <input v-model="inscriptionMode" type="radio" value="full" @change="markEditorDirty" />
              <span>直接编辑牌位全文</span>
            </label>
          </div>
          <div class="editor-field">
            <label class="editor-label" :for="nameInputId">先人姓名<span v-if="ancestor.slug === 'ancestors'">（或家族姓氏）</span></label>
            <input
              :id="nameInputId"
              ref="nameInput"
              v-model="draftPersonName"
              type="text"
              class="editor-input"
              :placeholder="ancestor.slug === 'ancestors' ? '可填写家族姓氏；也可留空' : '例如：张某某'"
              maxlength="20"
              autocomplete="off"
              @input="markEditorDirty"
            />
            <p v-if="inscriptionMode === 'full'" class="editor-help">当前按“牌位全文”保存；输入姓名后切换到“按先人姓名生成”才会套用模板。</p>
            <p v-else class="editor-help">当前关系：{{ defaultRelationship }}。姓名留空时保留默认牌位，不会替你虚构姓名。</p>
          </div>
          <div v-if="inscriptionMode === 'full'" class="editor-field">
            <label class="editor-label" for="ancestor-full-inscription">牌位全文</label>
            <textarea
              id="ancestor-full-inscription"
              v-model="draftInscription"
              class="editor-input editor-textarea"
              maxlength="60"
              rows="2"
              placeholder="例如：先父 张某某 大人之位"
              @input="markEditorDirty"
            ></textarea>
          </div>
          <div class="inscription-preview" aria-live="polite">
            <span class="preview-label">实时预览</span>
            <strong>{{ liveInscription }}</strong>
            <small>{{ editorModeDescription }} 点击保存后才会更新主牌位。</small>
          </div>
          <p v-if="storageReadWarning" class="storage-warning" role="status">{{ storageReadWarning }}</p>
          <p v-if="saveState === 'saved'" class="save-status save-status--success" role="status">已保存在本设备，主牌位已更新。</p>
          <p v-else-if="saveState === 'error'" class="save-status save-status--error" role="alert">{{ saveError }}</p>
          <p v-else-if="saveState === 'dirty'" class="save-status" role="status">有未保存的牌位修改。</p>
          <div class="editor-actions">
            <button type="button" class="editor-cancel" @click="closeDrawer">取消</button>
            <button type="button" class="editor-save" :disabled="saveState === 'saving'" @click="saveInscription">
              {{ saveState === 'saving' ? '保存中…' : '保存牌位文字' }}
            </button>
          </div>
          </section>
          <RitualNav v-if="!submitted" :actions="doneActions" label="拜祭页面导航" inline />

          <p v-if="!submitted" class="local-note">自己看的祈愿只存在这台手机或电脑上，换一台设备就看不到了。</p>

          <!-- 说明放在抽屉最底部，默认收起 -->
          <details class="about-fold">
            <summary>关于{{ displayAncestorName }}的祭祀说明</summary>
            <p class="ancestor-desc">{{ ancestor.desc }}</p>
            <div class="page-tags">
              <span>{{ ancestor.subtitle }}</span>
              <span>祭祖追思</span>
              <span>功德回向</span>
            </div>
            <section class="entry-summary">
              <h2>本次祭拜对象</h2>
              <div class="summary-chips">
                <span>{{ displayAncestorName }}</span>
                <span>{{ defaultRelationship }}</span>
              </div>
              <p>牌位文字可在上面「填写或修改先人姓名」里编辑；表单里“您的姓名”是本次祈愿人的姓名，与先人姓名分开填写。</p>
              <router-link to="/ancestors" class="reselect-link">更换祭拜对象</router-link>
            </section>
            <section class="privacy-note">
              <p>先人姓名、照片和你写的追思默认只保存在你自己的手机里。只有你在「拜祭先人」页点了「和家人共用」并确认，勾选的姓名和照片才会加锁存到网站上，给拿到链接的家人看；只有你选了「公开到心愿墙」，追思才会显示在网站上（名字只显示第一个字）。</p>
            </section>
          </details>

          <!-- 提交按钮条：AncestorWishForm 把按钮放到这里，始终贴在抽屉可视区底部 -->
          <div id="ancestor-submit-slot" class="ancestor-submit-slot"></div>
        </div>
      </section>
    </div>
    </div>
  </div>
  <NotFoundPage
    v-else
    title="祭祖页面未找到"
    message="这个牌位页面当前不存在，可能是历史地址。可以返回祭祖总览重新选择对应的先人页面。"
  />
</template>

<style scoped>
.prayer-shell {
  width: 100%;
  /* 文档比可视区多出一截浏览器工具栏的高度，手机/iPad Safari 上滑时才能收起地址栏 */
  min-height: 100vh;
  min-height: 100lvh;
  animation: fadeIn 0.5s ease;
}

.prayer-frame {
  position: sticky;
  top: 0;
  width: 100%;
  height: 100vh;
  height: 100dvh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: #0a0805;
}

.prayer-layout {
  position: relative;
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.stage-section {
  width: 100%;
  height: 100%;
  padding: 0;
  border-radius: 0;
  border: none;
  box-shadow: none;
  overflow: hidden;
  background: #0a0805;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
}


.panel-toggle {
  position: absolute;
  top: 50%;
  right: 0;
  z-index: 25;
  transform: translateY(-50%);
  writing-mode: vertical-rl;
  text-orientation: mixed;
  padding: 18px 10px;
  border: 1px solid rgba(212, 168, 67, 0.36);
  border-right: none;
  border-radius: 16px 0 0 16px;
  background: #352012;
  color: #f2ce86;
  font-size: 0.86rem;
  letter-spacing: 0.1em;
  box-shadow: 0 10px 26px rgba(38, 18, 6, 0.18);
  transition: right 0.28s ease, background 0.2s ease;
}

.panel-toggle.open {
  right: min(380px, 88vw);
}

.drawer-backdrop {
  position: absolute;
  inset: 0;
  z-index: 18;
  border: none;
  background: rgba(18, 6, 0, 0.28);
}

.panel-section {
  --text: #f7e6c5;
  --text-muted: #dfc9a7;
  --accent: #f2ce86;
  --surface: #2b1a10;
  background: #2b1a10;
  color: var(--text);
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: 20;
  width: min(380px, 88vw);
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  overscroll-behavior: contain;
  padding: 0;
  border-radius: 0;
  border-left: 1px solid rgba(212, 168, 67, 0.18);
  box-shadow: -10px 0 28px rgba(24, 9, 2, 0.22);
  transform: translateX(100%);
  transition: transform 0.28s ease;
}

.panel-section.open {
  transform: translateX(0);
}

.panel-header {
  position: relative;
  z-index: 2;
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 66px;
  box-sizing: border-box;
  padding: max(12px, env(safe-area-inset-top)) 20px 10px;
  margin: 0;
  background: linear-gradient(180deg, rgba(63, 33, 17, 0.99), rgba(43, 26, 16, 0.97));
  border-bottom: 1px solid rgba(242, 200, 121, 0.16);
  box-shadow: 0 8px 18px rgba(16, 5, 1, 0.18);
}

/* Keep the close control outside the scrollport. On a short phone viewport it
   therefore remains available even after the ritual controls are scrolled. */
.panel-scroll {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  padding: 12px 20px calc(32px + env(safe-area-inset-bottom));
  --pad-x: 20px;
}

.local-note {
  margin: 12px 0 0;
  font-size: 0.72rem;
  line-height: 1.6;
  color: var(--text-muted);
  opacity: 0.7;
  text-align: center;
}

.about-fold {
  margin-top: 12px;
  border-top: 1px solid rgba(212, 168, 67, 0.2);
  padding-top: 10px;
}

.about-fold > summary {
  cursor: pointer;
  list-style: none;
  color: var(--accent);
  font-size: 0.88rem;
  opacity: 0.9;
  padding: 6px 0;
}

.about-fold > summary::-webkit-details-marker {
  display: none;
}

.about-fold > summary::after {
  content: ' ▸';
}

.about-fold[open] > summary::after {
  content: ' ▾';
}

.about-fold[open] > summary {
  margin-bottom: 8px;
}

/* 提交按钮条：放在抽屉内容最后，sticky 贴住可视区底部；内容到底时在自然位置，不会挡住上面的东西 */
.ancestor-submit-slot {
  position: sticky;
  bottom: calc(-1 * (32px + env(safe-area-inset-bottom))); /* 抵掉抽屉底部内边距，才能贴到最底 */
  z-index: 3;
  margin: 12px calc(-1 * var(--pad-x)) 0;
  padding: 10px var(--pad-x) calc(12px + env(safe-area-inset-bottom, 0px));
  background: linear-gradient(to bottom, rgba(43, 26, 16, 0), rgba(43, 26, 16, 0.97) 22%);
}

.ancestor-submit-slot:empty {
  display: none;
}

.panel-kicker {
  color: var(--accent);
  font-size: 0.82rem;
  letter-spacing: 0.14em;
}

.panel-close {
  min-height: 44px;
  min-width: 44px;
  flex-shrink: 0;
  padding: 6px 10px;
  border: 1px solid rgba(212, 168, 67, 0.34);
  border-radius: 999px;
  background: rgba(255, 248, 233, 0.07);
  color: var(--text-muted);
  font: inherit;
  font-size: 0.84rem;
  font-weight: 700;
  cursor: pointer;
}

.panel-close:hover {
  background: rgba(242, 200, 121, 0.16);
  color: var(--text);
}

.ritual-focus-note {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 0 0 10px;
  padding: 9px 10px;
  border: 1px solid rgba(242, 200, 121, 0.22);
  border-radius: 10px;
  background: rgba(242, 200, 121, 0.08);
  color: var(--text-muted);
  font-size: 0.76rem;
  line-height: 1.55;
}

.ritual-focus-note strong {
  flex: 0 0 auto;
  color: var(--accent);
  letter-spacing: 0.06em;
}

.ancestor-ritual-panel {
  margin-bottom: 16px;
}

:deep(.ancestor-ritual-panel .step--homage) {
  padding: 11px;
  border: 1px solid rgba(242, 200, 121, 0.32);
  border-radius: 13px;
  background: linear-gradient(145deg, rgba(105, 56, 20, 0.34), rgba(242, 200, 121, 0.08));
}

:deep(.ancestor-ritual-panel .step--homage .step-title) {
  margin-bottom: 10px;
  font-size: 0.96rem;
}

:deep(.ancestor-ritual-panel .step--homage .r-btn) {
  min-height: 70px;
  border-color: rgba(242, 200, 121, 0.54);
  background: rgba(255, 248, 233, 0.1);
}

:deep(.ancestor-ritual-panel .step--homage .r-btn:nth-child(-n + 2)) {
  border-color: rgba(255, 213, 123, 0.84);
  background: linear-gradient(145deg, rgba(242, 200, 121, 0.26), rgba(255, 248, 233, 0.1));
  box-shadow: inset 0 0 0 1px rgba(255, 224, 155, 0.1), 0 6px 16px rgba(53, 24, 4, 0.16);
}

:deep(.ancestor-ritual-panel .step--homage .r-btn:nth-child(-n + 2) .r-icon) {
  font-size: 1.55rem;
}

.inscription-editor {
  margin: 2px 0 18px;
  padding: 14px;
  border: 1px solid rgba(242, 200, 121, 0.22);
  border-radius: 14px;
  background: rgba(255, 248, 233, 0.055);
}

.editor-title-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.editor-kicker,
.preview-label {
  margin: 0 0 4px;
  color: var(--accent);
  font-size: 0.72rem;
  letter-spacing: 0.12em;
}

.editor-title-row h2 {
  margin: 0;
  color: var(--text);
  font-size: 1.02rem;
  line-height: 1.4;
}

.editor-state-label {
  flex-shrink: 0;
  padding: 4px 8px;
  border-radius: 999px;
  background: rgba(242, 200, 121, 0.12);
  color: var(--text-muted);
  font-size: 0.7rem;
  white-space: nowrap;
}

.editor-note,
.editor-help {
  color: var(--text-muted);
  font-size: 0.76rem;
  line-height: 1.65;
}

.editor-note {
  margin: 8px 0 12px;
}

.editor-help {
  margin: 5px 0 0;
}

.editor-mode {
  display: grid;
  gap: 7px;
  margin-bottom: 12px;
}

.editor-mode-option {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 30px;
  color: var(--text-muted);
  font-size: 0.8rem;
  cursor: pointer;
}

.editor-mode-option input {
  width: 16px;
  height: 16px;
  accent-color: var(--accent);
}

.editor-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
  margin-bottom: 10px;
}

.editor-label {
  color: var(--text-muted);
  font-size: 0.78rem;
  letter-spacing: 0.06em;
}

.editor-input {
  width: 100%;
  box-sizing: border-box;
  padding: 10px 11px;
  border: 1px solid rgba(242, 200, 121, 0.32);
  border-radius: 9px;
  background: rgba(18, 7, 2, 0.5);
  color: var(--text);
  font: inherit;
  font-size: 0.9rem;
  outline: none;
}

.editor-input:focus {
  border-color: #f2ce86;
  box-shadow: 0 0 0 3px rgba(242, 200, 121, 0.14);
}

.editor-textarea {
  min-height: 62px;
  resize: vertical;
  line-height: 1.6;
}

.inscription-preview {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 12px 0 10px;
  padding: 10px 11px;
  border-left: 2px solid var(--accent);
  background: rgba(242, 200, 121, 0.08);
}

.inscription-preview strong {
  color: #ffe2a6;
  font-family: 'Noto Serif SC', 'STKaiti', 'KaiTi', 'SimSun', serif;
  font-size: 1rem;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.inscription-preview small {
  color: var(--text-muted);
  font-size: 0.72rem;
  line-height: 1.5;
}

.storage-warning,
.save-status {
  margin: 7px 0;
  font-size: 0.78rem;
  line-height: 1.55;
}

.storage-warning,
.save-status--error {
  color: #f2a3a3;
}

.save-status--success {
  color: #b9df9b;
}

.editor-actions {
  display: flex;
  gap: 8px;
  margin-top: 12px;
}

.editor-cancel,
.editor-save {
  min-height: 42px;
  flex: 1;
  padding: 8px 10px;
  border-radius: 9px;
  font: inherit;
  font-size: 0.82rem;
  cursor: pointer;
}

.editor-cancel {
  border: 1px solid rgba(242, 200, 121, 0.28);
  background: transparent;
  color: var(--text-muted);
}

.editor-save {
  border: 1px solid rgba(242, 200, 121, 0.56);
  background: linear-gradient(135deg, #dcae5f, #f2d18f);
  color: #281607;
  font-weight: 700;
}

.editor-save:disabled {
  cursor: wait;
  opacity: 0.62;
}

.panel-close:focus-visible,
.panel-toggle:focus-visible,
.editor-cancel:focus-visible,
.editor-save:focus-visible {
  outline: 2px solid #f0d091;
  outline-offset: 3px;
}

@media (max-width: 768px) {
  .panel-section {
    width: min(420px, 100vw);
  }

  .panel-header {
    padding-right: max(16px, env(safe-area-inset-right));
    padding-left: max(16px, env(safe-area-inset-left));
  }

  .panel-scroll {
    padding-right: max(16px, env(safe-area-inset-right));
    padding-left: max(16px, env(safe-area-inset-left));
    --pad-x: 16px;
  }

  .panel-toggle {
    /* Keep the handle clear of both kneeling figures and their bow poses. */
    top: 50%;
    bottom: auto;
    transform: translateY(-50%);
  }

  .panel-toggle.open {
    /* The fixed panel header is the close affordance on phones. Do not leave
       a second vertical toggle over the scrollable editor below it. */
    display: none;
  }

  .namo-title {
    font-size: 1.08rem;
    margin-bottom: 6px;
  }

  :deep(.ancestor-ritual-panel .step--homage .r-btn) {
    min-height: 74px;
  }
}

:deep(.stage) {
  aspect-ratio: auto;
  height: 100%;
  width: 100%;
  max-width: none;
  max-height: none;
  border-radius: 0;
}

.namo-title {
  font-size: 1.5rem;
  color: var(--accent);
  letter-spacing: 0.1em;
  text-align: center;
  margin-bottom: 10px;
  text-shadow: 0 1px 8px rgba(60, 40, 20, 0.2);
}

.ancestor-desc {
  color: var(--text-muted);
  font-size: 0.92rem;
  line-height: 1.8;
  text-align: justify;
}

.page-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 14px 0 10px;
}

.page-tags span {
  padding: 6px 10px;
  border-radius: 999px;
  background: rgba(242, 200, 121, 0.1);
  color: var(--text-muted);
  font-size: 0.78rem;
}

.entry-summary,
.privacy-note {
  margin-top: 14px;
}

.entry-summary h2,
.privacy-note p {
  color: var(--text-muted);
}

.entry-summary h2 {
  font-size: 1rem;
  margin-bottom: 8px;
}

.entry-summary p,
.privacy-note p {
  color: var(--text-muted);
  line-height: 1.75;
  font-size: 0.88rem;
}

.summary-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 8px;
}

.summary-chips span {
  padding: 6px 10px;
  border-radius: 999px;
  background: rgba(242, 200, 121, 0.1);
  color: var(--text-muted);
  font-size: 0.8rem;
}

.reselect-link {
  display: inline-flex;
  align-items: center;
  margin-top: 10px;
  padding: 9px 14px;
  border-radius: 999px;
  border: 1px solid rgba(242, 200, 121, 0.2);
  background: rgba(255, 248, 233, 0.06);
  color: var(--text-muted);
  font-size: 0.84rem;
  text-decoration: none;
}

.divider {
  border: none;
  border-top: 1px solid rgba(242, 200, 121, 0.16);
  margin: 16px 0;
}
.family-shrine-tip { margin-top: 10px; font-size: 0.9rem; line-height: 1.7; color: var(--text-muted); }
.family-shrine-tip a { color: var(--accent); text-decoration: underline; text-underline-offset: 3px; }
</style>

<style>
/* 全屏时舞台铺满整个屏幕（祭祖页舞台本来就是满框，这里只是保证一致） */
html.is-fullscreen .prayer-frame .stage {
  width: 100%;
  height: 100%;
}
</style>
