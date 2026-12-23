<script setup>
import { computed, onMounted, ref } from 'vue'
import { ANCESTORS } from '../data/ancestors.js'
import FamilyShare from '../components/FamilyShare.vue'
import { useRouter } from 'vue-router'
import { getPhoto, savePhoto, clearPhoto } from '../utils/localPhoto.js'
import { renderTablet } from '../utils/tabletCanvas.js'
import { buildInscription } from '../utils/memorialInscription.js'
import {
  RELATIONS, addPerson, changeRel, inscriptionOf, loadList, personNameOf,
  personUrl, relLabel, removePerson, saveNameFor, templateOf,
} from '../utils/myAncestors.js'

const router = useRouter()

const ancestorFaqs = [
  {
    q: '拜祭先人页面适合哪些情况？',
    a: '适合追思先父先母、祖父祖母、外公外婆、列祖列宗，也适合为亡偶、亡子女或一切亡灵进行超荐与回向。要拜几位就添加几位。',
  },
  {
    q: '照片和姓名会上传吗？',
    a: '平时不会。添加的先人、照片和姓名只保存在你自己的手机或电脑上，别人看不到，换一台设备要重新添加。只有你自己点「和家人共用」、勾选了哪几位并且确认以后，那几位的姓名和照片才会加锁存到网站上，拿到链接的家人才能打开，我们也看不到内容。',
  },
  {
    q: '怎么和家里人一起祭拜？',
    a: '先在「我的先人」里添加，再点「和家人共用」，勾选要放进祠堂的先人，建好以后把链接发到家人群。家里人点开就能看到同样的牌位，可以上香、留一句话，不用注册。',
  },
  {
    q: '建了家族祠堂，以后不想要了怎么办？',
    a: '用建祠堂的那台手机打开祠堂，在最下面的「管理祠堂」里可以撤下某一位、换一个新链接，或者把整个祠堂删掉。删掉以后牌位、照片和上香记录都没有了，发出去的链接也打不开。',
  },
]

// 2026-12-21 David：每个人要祭的先人不一样，首页默认是空的，自己添加；要几位加几位
const people = ref([])
const cards = ref({}) // id -> { img, photo, text, label }

function tplOf(p) {
  return ANCESTORS.find((a) => a.slug === templateOf(p.rel))
}

async function buildCard(p) {
  const photo = getPhoto(p.id)
  const text = inscriptionOf(p)
  const label = p.rel === templateOf(p.rel) ? tplOf(p)?.name : relLabel(p.rel)
  cards.value[p.id] = { img: photo || cards.value[p.id]?.img || tplOf(p)?.image, photo, text, label }
  if (!photo) {
    const img = await renderTablet(tplOf(p)?.image, text, { blank: true })
    if (cards.value[p.id]) cards.value[p.id].img = img
  }
}

function refresh() {
  people.value = loadList()
  for (const p of people.value) buildCard(p)
}
onMounted(() => {
  refresh()
  document.title = '拜祭先人 | 在线祭拜先人 - fopusha.com'
  document.querySelector('meta[name="description"]')?.setAttribute(
    'content', '追思先人，超荐亡灵，虔诚祭拜，庇荫后代。添加你要祭拜的先人，以虔诚之心祭拜发愿。'
  )
})

function openPerson(p) {
  router.push(personUrl(p))
}

// ── 添加 / 修改弹窗 ──
const editor = ref(null) // { id|null, rel, custom, name, photo(dataURL|null), photoFile, photoCleared }
const customRel = computed(() => editor.value?.rel === 'custom')
const editorPreview = computed(() => {
  const e = editor.value
  if (!e) return ''
  const rel = e.rel === 'custom' ? `custom:${e.custom.trim() || '亲人'}` : e.rel
  return buildInscription(rel, e.name)
})
const canSave = computed(() => editor.value && editor.value.rel && (editor.value.rel !== 'custom' || editor.value.custom.trim()))

function openAdd() {
  editor.value = { id: null, rel: '', custom: '', name: '', photo: null, photoFile: null, photoCleared: false }
}
function openEdit(p) {
  const custom = p.rel.startsWith('custom:')
  editor.value = {
    id: p.id,
    rel: custom ? 'custom' : p.rel,
    custom: custom ? p.rel.slice(7) : '',
    name: personNameOf(p),
    photo: getPhoto(p.id),
    photoFile: null,
    photoCleared: false,
  }
}
function pickRel(rel) {
  editor.value.rel = rel
}
function onPickPhoto(e) {
  const file = e.target.files?.[0]
  e.target.value = ''
  if (!file) return
  editor.value.photoFile = file
  editor.value.photoCleared = false
  editor.value.photo = URL.createObjectURL(file)
}
function onClearPhoto() {
  editor.value.photo = null
  editor.value.photoFile = null
  editor.value.photoCleared = true
}

const saving = ref(false)
const saveError = ref('')
async function saveEditor() {
  if (!canSave.value || saving.value) return
  const e = editor.value
  const rel = e.rel === 'custom' ? `custom:${e.custom.trim()}` : e.rel
  saving.value = true
  saveError.value = ''
  try {
    let p
    if (e.id) {
      p = people.value.find((x) => x.id === e.id)
      // 换成另一种底图的关系（比如父亲改成母亲）：当成新加一位，旧的删掉，免得网址和数据对不上
      if (templateOf(rel) !== templateOf(p.rel)) {
        removePerson(p.id)
        p = addPerson(rel)
      } else if (rel !== p.rel) {
        changeRel(p.id, rel)
        p = { ...p, rel }
      }
    } else {
      p = addPerson(rel)
    }
    saveNameFor(p, e.name)
    if (e.photoFile) await savePhoto(p.id, e.photoFile)
    else if (e.photoCleared) clearPhoto(p.id)
    editor.value = null
    refresh()
  } catch {
    saveError.value = '没存进去：这台设备的浏览器不让网页存东西（无痕模式或空间满了），换个浏览器试试。'
  } finally {
    saving.value = false
  }
}

function onRemove(p) {
  const label = cards.value[p.id]?.text || relLabel(p.rel)
  if (!window.confirm(`移除「${label}」？照片和姓名会从这台设备上删掉。`)) return
  removePerson(p.id)
  delete cards.value[p.id]
  refresh()
}

// 卡片上直接换照片
async function onCardPhoto(p, e) {
  const file = e.target.files?.[0]
  e.target.value = ''
  if (!file) return
  try {
    await savePhoto(p.id, file)
  } catch {
    window.alert('照片没存进去：照片太大或浏览器空间满了，换一张小一点的试试。')
  }
  buildCard(p)
}
</script>

<template>
  <main class="ancestors-shell">
    <nav class="top-nav">
      <div class="breadcrumb-row">
        <router-link to="/" class="back-link">← 返回首页</router-link>
        <span>/</span>
        <span>拜祭先人</span>
      </div>
    </nav>
    <header class="site-header">
      <div class="header-inner">
        <div class="header-icon">🪔</div>
        <h1>拜祭先人</h1>
        <p>追思先人，超荐亡灵，虔诚祭拜，庇荫后代。</p>
      </div>
    </header>

    <section class="catalog-section card">
      <div class="section-header">
        <div>
          <h2 class="section-title">我的先人</h2>
          <p class="section-sub">要祭拜哪一位就添加哪一位，可以加好几位。平时只存在这台设备上，你点了「和家人共用」才会上传。</p>
        </div>
      </div>

      <div v-if="!people.length" class="empty-state">
        <div class="empty-tablet" aria-hidden="true">🪔</div>
        <p>还没有添加先人。<br />先添加一位你想祭拜的人：选关系，填姓名，可以放一张照片。</p>
        <button type="button" class="add-btn add-btn--big" @click="openAdd">＋ 添加一位先人</button>
      </div>

      <template v-else>
        <div class="catalog-grid">
          <article v-for="p in people" :key="p.id" class="buddha-card ancestor-card">
            <button type="button" class="buddha-img-wrap ancestor-img-wrap card-open" :aria-label="`祭拜${cards[p.id]?.text || ''}`" @click="openPerson(p)">
              <img :src="cards[p.id]?.img" :alt="cards[p.id]?.text || ''" :style="cards[p.id]?.photo ? 'filter:none' : ''" />
            </button>
            <div class="buddha-info">
              <h3>{{ cards[p.id]?.label }}</h3>
              <span>{{ cards[p.id]?.text }}</span>
            </div>
            <div class="card-actions">
              <button type="button" class="entry-btn" @click="openPerson(p)">进入祭拜</button>
              <label class="mini-btn">
                {{ cards[p.id]?.photo ? '换照片' : '放照片' }}
                <input type="file" accept="image/*" hidden @change="onCardPhoto(p, $event)" />
              </label>
              <button type="button" class="mini-btn" @click="openEdit(p)">修改</button>
              <button type="button" class="mini-btn mini-btn--del" @click="onRemove(p)">移除</button>
            </div>
          </article>
          <button type="button" class="add-card" @click="openAdd">
            <span aria-hidden="true">＋</span>
            再添加一位
          </button>
        </div>
      </template>

      <FamilyShare :people="people" />

      <details class="direct-fold">
        <summary>不添加，直接进入通用牌位</summary>
        <nav class="direct-links" aria-label="通用牌位">
          <router-link v-for="a in ANCESTORS" :key="a.slug" :to="`/ancestor/${a.slug}/`">{{ a.name }}</router-link>
        </nav>
      </details>
    </section>

    <!-- 添加 / 修改先人 -->
    <Teleport to="body">
      <div v-if="editor" class="setup-modal" @click.self="editor = null">
        <div class="setup-dialog" role="dialog" aria-modal="true" :aria-label="editor.id ? '修改先人' : '添加一位先人'">
          <div class="setup-header">
            <h2>{{ editor.id ? '修改' : '添加一位先人' }}</h2>
            <button type="button" class="setup-close" aria-label="关闭" @click="editor = null">✕</button>
          </div>

          <p class="field-label">是你的什么人？</p>
          <div class="rel-chips">
            <button
              v-for="r in RELATIONS"
              :key="r.rel"
              type="button"
              class="rel-chip"
              :class="{ on: editor.rel === r.rel }"
              @click="pickRel(r.rel)"
            >{{ r.label }}</button>
            <button type="button" class="rel-chip" :class="{ on: customRel }" @click="pickRel('custom')">其他称呼…</button>
          </div>
          <input
            v-if="customRel"
            v-model="editor.custom"
            class="name-input"
            type="text"
            maxlength="6"
            placeholder="比如：舅舅、姑姑、师父"
          />

          <div class="editor-cols">
            <label class="photo-slot" :class="{ has: editor.photo }">
              <img v-if="editor.photo" :src="editor.photo" alt="先人照片" />
              <span v-else class="photo-slot__hint"><b>＋</b>放一张照片<small>可以不放</small></span>
              <input type="file" accept="image/*" hidden @change="onPickPhoto" />
            </label>
            <div class="editor-fields">
              <p class="field-label">姓名 <small>（可以不填）</small></p>
              <input v-model="editor.name" class="name-input" type="text" maxlength="20" :placeholder="editor.rel === 'ancestors' ? '家族姓氏，比如：张' : '比如：张某某'" />
              <button v-if="editor.photo" type="button" class="mini-btn mini-btn--del" @click="onClearPhoto">不要照片</button>
              <p v-if="editor.rel" class="tablet-preview">牌位上写：<b>{{ editorPreview }}</b></p>
            </div>
          </div>

          <p class="setup-note">📱 照片和姓名只存在你自己的手机上，别人看不到。以后你自己点「和家人共用」，才会上传。</p>
          <p v-if="saveError" class="save-error" role="alert">{{ saveError }}</p>
          <div class="dialog-actions">
            <button type="button" class="mini-btn" @click="editor = null">取消</button>
            <button type="button" class="add-btn" :disabled="!canSave || saving" @click="saveEditor">
              {{ !editor.rel ? '先选是你的什么人' : saving ? '保存中…' : editor.id ? '保存' : '添加' }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <section class="guide-section dim-section">
      <h2 class="section-title">常见问题</h2>
      <div class="faq-list">
        <article v-for="faq in ancestorFaqs" :key="faq.q" class="faq-item">
          <h3>{{ faq.q }}</h3>
          <p>{{ faq.a }}</p>
        </article>
      </div>
    </section>

    <footer class="site-footer">
      <p>愿以此功德，庄严佛净土，上报四重恩，下济三途苦。</p>
      <p class="footer-contact">意见反馈与联系：<a href="mailto:fopushacom@gmail.com">fopushacom@gmail.com</a></p>
    </footer>
  </main>
</template>

<style scoped>
.top-nav { padding: 12px 20px 0; }
.breadcrumb-row {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--text-muted);
  font-size: 0.88rem;
}
.back-link {
  font-size: 0.9rem; color: var(--text-muted); text-decoration: none;
  padding: 6px 14px; border-radius: 8px;
  border: 1px solid rgba(242, 200, 121, 0.24);
  background: rgba(255, 248, 233, 0.06); transition: background 0.2s;
}
.back-link:hover { background: rgba(242, 200, 121, 0.14); }

.ancestors-shell {
  max-width: 1100px;
  margin: 0 auto;
  padding: 0 20px 60px;
  display: flex;
  flex-direction: column;
  gap: 40px;
}

/* 2026-12-21 David：标题区矮一点，进来就看到「我的先人」 */
.site-header {
  text-align: center;
  padding: 18px 20px 6px;
  animation: fadeInUp 0.7s ease both;
}
.header-icon { font-size: 2rem; margin-bottom: 4px; }
.site-header h1 {
  font-size: 2rem;
  color: var(--text-muted);
  letter-spacing: 0.12em;
  margin-bottom: 4px;
  text-shadow: 0 2px 12px rgba(30, 20, 10, 0.15);
}
.site-header p { color: var(--text-muted); font-size: 1.05rem; }

.section-title {
  font-size: 1.5rem;
  font-weight: 700;
  color: var(--gold-light);
  margin-bottom: 6px;
  letter-spacing: 0.06em;
}
.section-sub {
  color: var(--text-muted);
  font-size: 0.88rem;
  margin-bottom: 24px;
}

/* ── 辅助 section 降权 ── */
.dim-section {
  background: rgba(28, 20, 38, 0.62);
  border: 1px solid rgba(242, 200, 121, 0.12);
  border-radius: 16px;
  padding: 28px 32px;
}
.dim-section .section-title {
  font-size: 1.05rem;
  font-weight: 600;
  color: var(--text-muted);
}

.catalog-section { animation: fadeInUp 0.7s 0.1s ease both; }

.section-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 0;
}
.setup-btn {
  flex-shrink: 0;
  width: 36px; height: 36px;
  border-radius: 50%;
  border: 1px solid rgba(242, 200, 121, 0.26);
  background: rgba(255, 248, 233, 0.08);
  color: var(--text-muted);
  font-size: 1rem;
  cursor: pointer;
  transition: background 0.2s, transform 0.2s;
}
.setup-btn:hover { background: rgba(242, 200, 121, 0.16); transform: rotate(30deg); }

.selection-guide {
  margin-top: 20px;
  padding: 12px 16px;
  border-radius: 10px;
  border: 1px solid rgba(242, 200, 121, 0.14);
  background: rgba(255, 248, 233, 0.05);
}

.selection-guide p {
  color: var(--text-muted);
  font-size: 0.8rem;
  line-height: 1.7;
}

/* ── 弹窗 ── */
.setup-modal {
  position: fixed; inset: 0;
  z-index: 950;
  background: rgba(10, 8, 5, 0.75);
  backdrop-filter: blur(6px);
  display: flex; align-items: center; justify-content: center;
}
.setup-dialog {
  background: #1b1223;
  border-radius: 16px;
  width: 92vw; max-width: 680px;
  max-height: 88vh;
  overflow-y: auto;
  padding: 24px;
  box-shadow: 0 24px 64px rgba(0,0,0,0.35);
}
.setup-header {
  display: flex; align-items: center; justify-content: space-between;
  margin-bottom: 10px;
}
.setup-header h2 { font-size: 1.2rem; color: var(--text); }
.setup-close {
  width: 32px; height: 32px; border-radius: 50%;
  border: 1px solid rgba(242, 200, 121, 0.26);
  background: transparent; color: var(--text-muted);
  font-size: 1rem; cursor: pointer;
}
.setup-note {
  font-size: 0.82rem; color: var(--text-muted);
  background: rgba(242, 200, 121, 0.1);
  border-radius: 8px; padding: 8px 12px;
  margin-bottom: 18px;
}
.setup-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 16px;
}
.setup-item {
  display: flex; flex-direction: column; align-items: center; gap: 8px;
  padding: 12px 8px;
  background: rgba(255, 248, 233, 0.05);
  border: 1px solid rgba(242, 200, 121, 0.14);
  border-radius: 12px;
}
.setup-preview {
  position: relative;
  width: 80px; height: 80px;
  border-radius: 8px; overflow: hidden;
  background: linear-gradient(135deg, #3a2b4a, #241a33);
}
.setup-preview img {
  width: 100%; height: 100%; object-fit: cover;
  filter: grayscale(0.15) sepia(0.2);
}
.setup-preview img.custom { filter: none; }
.custom-badge {
  position: absolute; bottom: 0; left: 0; right: 0;
  background: rgba(80,120,80,0.85);
  color: #fff; font-size: 0.65rem;
  text-align: center; padding: 2px 0;
}
.setup-name { font-size: 0.85rem; color: var(--text); font-weight: 600; }
.setup-actions { display: flex; gap: 6px; flex-wrap: wrap; justify-content: center; }
.upload-btn {
  padding: 5px 10px;
  border-radius: 8px;
  border: 1px solid rgba(242, 200, 121, 0.3);
  background: rgba(242, 200, 121, 0.12);
  color: var(--text); font-size: 0.78rem;
  cursor: pointer; transition: background 0.2s;
}
.upload-btn:hover { background: rgba(242, 200, 121, 0.24); }
.clear-btn {
  padding: 5px 10px;
  border-radius: 8px;
  border: 1px solid rgba(180,80,80,0.3);
  background: rgba(180,80,80,0.08);
  color: #f2a3a3; font-size: 0.78rem;
  cursor: pointer; transition: background 0.2s;
}
.clear-btn:hover { background: rgba(180,80,80,0.2); }

/* 姓名输入框 */
.name-input {
  width: 100%;
  padding: 5px 8px;
  border-radius: 6px;
  border: 1px solid rgba(242, 200, 121, 0.28);
  background: rgba(12, 8, 18, 0.6);
  font-size: 0.82rem;
  color: var(--text);
  text-align: center;
  outline: none;
}
.name-input:focus { border-color: var(--text-muted); }

.catalog-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
  gap: 20px;
}

.buddha-card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  border-radius: 14px;
  background: linear-gradient(180deg, rgba(33, 22, 44, 0.92), rgba(21, 15, 31, 0.96));
  border: 1px solid rgba(242, 200, 121, 0.14);
  overflow: hidden;
  transition: transform 0.25s, box-shadow 0.25s, border-color 0.25s;
  text-decoration: none;
  color: inherit;
}
.buddha-card:hover {
  transform: translateY(-6px);
  box-shadow: 0 16px 36px rgba(0, 0, 0, 0.34);
  border-color: #c9a35a;
}

.card-topline {
  position: absolute;
  top: 12px;
  left: 12px;
  right: 12px;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  pointer-events: none;
}

.card-index {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 30px;
  height: 30px;
  padding: 0 10px;
  border-radius: 999px;
  backdrop-filter: blur(6px);
}

.card-index {
  background: rgba(18, 12, 26, 0.86);
  color: var(--gold-light);
  font-weight: 700;
}


.buddha-img-wrap {
  width: 100%;
  aspect-ratio: 1;
  overflow: hidden;
  background: linear-gradient(160deg, #3e2a54, #1f1730);
}
.buddha-img-wrap img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.4s;
  filter: sepia(0.12);
}
.buddha-card:hover .buddha-img-wrap img { transform: scale(1.05); }

.buddha-info {
  padding: 14px 12px;
  text-align: center;
  width: 100%;
}
.buddha-info h3 { font-size: 1.15rem; font-weight: 700; margin-bottom: 4px; color: #fff2d5; letter-spacing: 0.05em; }
.buddha-info span { font-size: 0.75rem; color: var(--text-muted); }

.ancestor-entry {
  width: 100%;
  padding: 0 12px 14px;
}

.entry-status {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: var(--text-muted);
  font-size: 0.76rem;
  margin-bottom: 10px;
}

.entry-status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #8daf74;
  box-shadow: 0 0 0 4px rgba(141, 175, 116, 0.12);
}

.entry-label {
  display: block;
  color: var(--text-muted);
  font-size: 0.78rem;
  margin-bottom: 8px;
}

.entry-row {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 8px;
}

.entry-input {
  width: 100%;
  padding: 9px 10px;
  border-radius: 10px;
  border: 1px solid rgba(242, 200, 121, 0.3);
  background: rgba(12, 8, 18, 0.62);
  color: var(--text);
  font-family: 'Noto Serif SC', STSong, SimSun, serif;
  font-size: 0.96rem;
  text-align: center;
  letter-spacing: 0.1em;
  outline: none;
}

.entry-input:focus {
  border-color: #c9a35a;
  box-shadow: 0 0 0 3px rgba(180, 140, 80, 0.14);
}

.entry-btn {
  padding: 0 14px;
  border-radius: 10px;
  border: 1px solid rgba(242, 200, 121, 0.3);
  background: linear-gradient(135deg, #e0b76e, #f0d091);
  color: #2a1c0c;
  font-size: 0.84rem;
  cursor: pointer;
  white-space: nowrap;
}

.entry-hint {
  margin-top: 8px;
  color: var(--text-muted);
  font-size: 0.76rem;
  line-height: 1.5;
}

.wishes-section { animation: fadeInUp 0.7s 0.2s ease both; }

.record-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
}

.record-panel {
  min-width: 0;
}

.record-title {
  color: var(--text);
  font-size: 1rem;
  margin-bottom: 6px;
}

.guide-section {
  animation: fadeInUp 0.7s 0.16s ease both;
}

.guide-copy {
  display: grid;
  gap: 12px;
  margin-bottom: 18px;
}

.guide-copy p,
.faq-item p {
  color: var(--text-muted);
  line-height: 1.75;
  font-size: 0.8rem;
}

.faq-list {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 14px;
}

.faq-item {
  padding: 16px;
  border-radius: 12px;
  background: rgba(255, 248, 233, 0.05);
  border: 1px solid rgba(242, 200, 121, 0.12);
}

.faq-item h3 {
  color: var(--accent);
  margin-bottom: 8px;
  font-size: 0.88rem;
  font-weight: 600;
}

.site-footer {
  text-align: center;
  padding: 24px;
  color: var(--text-muted);
  font-size: 0.85rem;
  letter-spacing: 0.05em;
}

.footer-contact {
  margin-top: 8px;
  font-size: 0.8rem;
}

.footer-contact a {
  color: var(--accent);
  text-decoration: none;
  word-break: break-all;
}


@media (max-width: 900px) {
  .ancestors-shell { padding: 0 12px 48px; gap: 20px; }
  .card { padding: 20px 16px; }
  .site-header { padding: 14px 12px 6px; }
  .record-grid { grid-template-columns: 1fr; }
}

@media (max-width: 600px) {
  .site-header h1 { font-size: 1.6rem; }
  .catalog-grid { grid-template-columns: repeat(2, 1fr); gap: 10px; }
  .selection-guide {
    padding: 16px;
  }
  .entry-row {
    grid-template-columns: 1fr;
  }
  .entry-btn {
    min-height: 40px;
  }
}
/* ── 我的先人（2026-12-21） ── */
.empty-state {
  display: flex; flex-direction: column; align-items: center; gap: 14px;
  padding: 36px 16px 28px; text-align: center;
  border: 1px dashed rgba(242, 200, 121, 0.3); border-radius: 16px;
  background: rgba(255, 248, 233, 0.04);
}
.empty-tablet { font-size: 2.6rem; }
.empty-state p { color: #5a4a3e; font-size: 0.95rem; line-height: 1.8; }
.add-btn {
  min-height: 44px; padding: 0 22px; border: none; border-radius: 12px;
  background: linear-gradient(135deg, #e0b76e, #f0d091); color: #2a1c0c;
  font-size: 0.95rem; font-weight: 600; cursor: pointer;
}
.add-btn:disabled { opacity: 0.5; cursor: default; }
.add-btn--big { min-height: 52px; padding: 0 30px; font-size: 1.05rem; }
.card-open { display: block; padding: 0; border: none; cursor: pointer; }
.ancestor-card .buddha-info span { display: block; margin-top: 2px; word-break: break-all; }
.card-actions { display: flex; flex-wrap: wrap; gap: 6px; padding: 0 12px 14px; }
.card-actions .entry-btn { flex: 1 0 100%; min-height: 40px; }
.mini-btn {
  display: inline-flex; align-items: center; justify-content: center;
  flex: 1; min-height: 34px; padding: 0 10px; border-radius: 9px;
  border: 1px solid rgba(242, 200, 121, 0.28); background: rgba(255, 248, 233, 0.06);
  color: var(--text-muted); font-size: 0.8rem; cursor: pointer; white-space: nowrap;
}
.mini-btn--del { color: #d9a3a3; border-color: rgba(217, 163, 163, 0.3); }
.add-card {
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px;
  min-height: 220px; border: 1.5px dashed rgba(154, 106, 42, 0.5); border-radius: 16px;
  background: rgba(255, 248, 233, 0.5); color: #8a5a1c; font-size: 1rem; font-weight: 600; cursor: pointer;
}
.add-card span { font-size: 2rem; line-height: 1; }
.direct-fold { margin-top: 22px; color: var(--text-muted); font-size: 0.82rem; }
.direct-fold summary { cursor: pointer; }
.direct-links { display: flex; flex-wrap: wrap; gap: 8px 14px; margin-top: 10px; }
.direct-links a { color: var(--text-muted); }

.field-label { margin: 14px 0 8px; color: var(--text); font-size: 0.9rem; font-weight: 600; }
.field-label small { color: var(--text-muted); font-weight: 400; }
.rel-chips { display: flex; flex-wrap: wrap; gap: 8px; }
.rel-chip {
  min-height: 38px; padding: 0 14px; border-radius: 999px;
  border: 1px solid rgba(242, 200, 121, 0.3); background: rgba(255, 248, 233, 0.05);
  color: var(--text); font-size: 0.88rem; cursor: pointer;
}
.rel-chip.on { background: linear-gradient(135deg, #e0b76e, #f0d091); color: #2a1c0c; border-color: transparent; font-weight: 600; }
.rel-chips + .name-input { margin-top: 10px; }
.editor-cols { display: flex; gap: 16px; align-items: flex-start; margin-top: 16px; }
.photo-slot {
  flex: 0 0 120px; width: 120px; height: 150px; border-radius: 12px; overflow: hidden; cursor: pointer;
  border: 1px dashed rgba(242, 200, 121, 0.45); background: rgba(255, 248, 233, 0.05);
  display: flex; align-items: center; justify-content: center;
}
.photo-slot.has { border-style: solid; }
.photo-slot img { width: 100%; height: 100%; object-fit: cover; }
.photo-slot__hint { display: flex; flex-direction: column; align-items: center; gap: 4px; color: var(--text-muted); font-size: 0.82rem; text-align: center; }
.photo-slot__hint b { font-size: 1.8rem; color: var(--gold-light); font-weight: 400; line-height: 1; }
.photo-slot__hint small { font-size: 0.72rem; opacity: 0.75; }
.editor-fields { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 8px; align-items: flex-start; }
.editor-fields .field-label { margin: 0; }
.editor-fields .name-input { width: 100%; }
.editor-fields .mini-btn { flex: 0 0 auto; }
.tablet-preview { color: var(--text-muted); font-size: 0.82rem; line-height: 1.6; }
.tablet-preview b { color: var(--gold-light); }
.save-error { margin-top: 8px; color: #e7a2a2; font-size: 0.85rem; }
.dialog-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 14px; }
.dialog-actions .mini-btn { flex: 0 0 auto; min-height: 44px; padding: 0 18px; }
@media (max-width: 480px) {
  .editor-cols { flex-direction: column; align-items: center; }
  .editor-fields { width: 100%; }
}
</style>
