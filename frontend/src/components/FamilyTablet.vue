<script setup>
// 家族祠堂里的一位先人：牌位和祭拜页用的是同一张底图、同样的写法；有照片就摆在牌位旁边
import { computed } from 'vue'

const props = defineProps({
  text: { type: String, required: true },
  photo: { type: String, default: '' },
  // 照片还在取
  pending: { type: Boolean, default: false },
})
const length = computed(() => Math.max(1, Array.from(props.text).length))
</script>

<template>
  <figure class="ft" :class="{ 'ft--photo': photo || pending }">
    <div class="ft-row">
      <div v-if="photo || pending" class="ft-photo">
        <img v-if="photo" :src="photo" :alt="`${text}的照片`" />
      </div>
      <div class="ft-tablet" role="img" :aria-label="`牌位：${text}`" :style="{ '--len': length }">
        <img src="/sanctuary/tablet-20261019.webp" alt="" aria-hidden="true" />
        <div class="ft-panel" aria-hidden="true"><span>{{ text }}</span></div>
      </div>
    </div>
    <figcaption aria-hidden="true">{{ text }}</figcaption>
  </figure>
</template>

<style scoped>
.ft { margin: 0; }
.ft-row { display: flex; align-items: flex-end; justify-content: center; gap: 8px; }
.ft figcaption { max-width: 300px; margin: 8px auto 0; color: #f5d9a0; font-size: 1.05rem; line-height: 1.5; text-align: center; overflow-wrap: anywhere; }
.ft-tablet {
  position: relative;
  width: 160px;
  aspect-ratio: 2 / 3;
  container-type: size;
  filter: drop-shadow(0 12px 14px rgba(16, 3, 0, 0.55));
}
.ft-tablet > img { width: 100%; height: 100%; object-fit: contain; }
/* 底图里牌面的位置：横向 36.5–63.5%，纵向 19–71%（和 AncestorStage.vue 一致） */
.ft-panel {
  position: absolute; left: 36.5%; top: 19%; width: 27%; height: 52%;
  display: flex; align-items: center; justify-content: center; overflow: hidden;
  color: #f2c879;
}
.ft-panel span {
  writing-mode: vertical-rl; text-orientation: upright; white-space: pre; line-height: 1; word-spacing: -0.4em;
  font-family: 'Noto Serif SC', 'STKaiti', 'KaiTi', 'SimSun', serif; font-weight: 700;
  font-size: min(calc(47cqh / var(--len)), 15cqw);
  text-shadow: 0 1px 1px rgba(35, 9, 2, 0.9), 0 0 8px rgba(235, 180, 81, 0.26);
}
.ft-photo {
  width: 124px; aspect-ratio: 3 / 4; margin-bottom: 14px; flex: none;
  padding: 6px; border-radius: 4px;
  background: linear-gradient(145deg, #7d4a1c, #d9ad62 45%, #6d3d14);
  box-shadow: 0 10px 18px rgba(16, 3, 0, 0.5);
}
.ft-photo img { width: 100%; height: 100%; object-fit: cover; background: #2a1a10; }
</style>
