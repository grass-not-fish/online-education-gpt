<script setup lang="ts">
import { onMounted, ref } from 'vue'

import CountdownText from '@/components/course/CountdownText.vue'
import { listPublicPromotionPage } from '@/services/promotionService'
import type { PublicPromotion } from '@/api/promotions'

const activities = ref<Extract<PublicPromotion, { type: 'seckill' }>[]>([])
const serverTime = ref('')
const loading = ref(true)
const errorMessage = ref('')

const load = async () => {
  try {
    errorMessage.value = ''
    const response = await listPublicPromotionPage('seckill')
    activities.value = response.items.filter((promotion): promotion is Extract<PublicPromotion, { type: 'seckill' }> => promotion.type === 'seckill')
    serverTime.value = response.serverTime
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '秒杀活动读取失败'
  } finally { loading.value = false }
}

onMounted(() => { void load() })
</script>

<template>
  <section class="seckill-page">
    <header class="seckill-hero">
      <div><p>LIMITED SEATS</p><h1>限时开放的学习席位</h1><span>每位用户每场限购一次，支付成功后以服务端库存为准。</span></div>
      <strong>秒</strong>
    </header>
    <p v-if="loading" class="seckill-state">正在读取秒杀场次…</p>
    <p v-else-if="errorMessage" class="seckill-state is-error">{{ errorMessage }}</p>
    <div v-else-if="activities.length" class="seckill-list">
      <RouterLink v-for="activity in activities" :key="activity.id" :to="`/seckills/${activity.id}`" class="seckill-row">
        <div><small>限时秒杀</small><h2>{{ activity.title }}</h2><CountdownText :start-at="activity.startAt" :end-at="activity.endAt" :server-time="serverTime" /></div>
        <div class="seckill-row__stock"><span>剩余</span><strong>{{ activity.remainingStock }}</strong><small>/ {{ activity.totalStock }} 席</small></div>
        <div class="seckill-row__price"><strong>¥{{ (activity.price / 100).toFixed(2) }}</strong><span>{{ activity.remainingStock ? '进入场次' : '已售罄' }}</span></div>
      </RouterLink>
    </div>
    <p v-else class="seckill-state">当前没有可参与的秒杀场次。</p>
  </section>
</template>

<style scoped lang="scss">
.seckill-page { width: min(var(--zx-content-width), calc(100% - 40px)); margin: 0 auto; padding: 48px 0 80px; }
.seckill-hero { display: flex; align-items: center; justify-content: space-between; overflow: hidden; padding: clamp(30px, 6vw, 62px); border-radius: var(--zx-radius-lg); color: #fff; background: #0a2342; }
.seckill-hero p { color: #78aefc; font-size: 12px; font-weight: 800; letter-spacing: .18em; }
.seckill-hero h1 { margin: 12px 0; font-family: var(--zx-font-display); font-size: clamp(30px, 5vw, 52px); }
.seckill-hero div > span { color: #c5d3e6; }
.seckill-hero > strong { display: grid; flex: 0 0 auto; width: clamp(90px, 14vw, 150px); aspect-ratio: 1; place-items: center; margin-left: 24px; border: 1px solid rgba(255,255,255,.22); border-radius: 28% 72% 65% 35% / 34% 32% 68% 66%; color: var(--zx-gold-500); font-family: var(--zx-font-display); font-size: clamp(40px, 8vw, 80px); transform: rotate(8deg); }
.seckill-list { display: grid; gap: 14px; margin-top: 28px; }
.seckill-row { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; gap: 28px; align-items: center; padding: 24px 28px; border: 1px solid var(--zx-border); border-radius: var(--zx-radius-md); background: #fff; box-shadow: var(--zx-shadow-soft); }
.seckill-row h2 { margin: 7px 0 10px; font-family: var(--zx-font-display); font-size: 23px; }
.seckill-row small { color: var(--zx-ink-400); }
.seckill-row__stock { min-width: 110px; text-align: center; }
.seckill-row__stock span, .seckill-row__stock small { display: block; }
.seckill-row__stock strong { color: var(--zx-blue-600); font-size: 30px; }
.seckill-row__price { min-width: 128px; text-align: right; }
.seckill-row__price strong, .seckill-row__price span { display: block; }
.seckill-row__price strong { color: var(--zx-danger); font-size: 24px; }
.seckill-row__price span { margin-top: 7px; color: var(--zx-blue-600); font-weight: 700; }
.seckill-state { margin-top: 28px; padding: 30px; border: 1px dashed var(--zx-border); border-radius: var(--zx-radius-md); color: var(--zx-ink-600); text-align: center; }
.seckill-state.is-error { color: var(--zx-danger); }
@media (max-width: 700px) { .seckill-page { width: calc(100% - 28px); padding-top: 24px; } .seckill-hero > strong { display: none; } .seckill-row { grid-template-columns: 1fr auto; gap: 18px; } .seckill-row__stock { min-width: 80px; } .seckill-row__price { grid-column: 1 / -1; display: flex; justify-content: space-between; text-align: left; } }
</style>
