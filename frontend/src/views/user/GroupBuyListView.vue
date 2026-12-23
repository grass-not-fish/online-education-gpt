<script setup lang="ts">
import { onMounted, ref } from 'vue'

import CountdownText from '@/components/course/CountdownText.vue'
import { listPublicPromotionPage } from '@/services/promotionService'
import type { PublicPromotion } from '@/api/promotions'

const activities = ref<Extract<PublicPromotion, { type: 'group-buy' }>[]>([])
const serverTime = ref('')
const loading = ref(true)
const errorMessage = ref('')

const load = async () => {
  try {
    errorMessage.value = ''
    const response = await listPublicPromotionPage('group-buy')
    activities.value = response.items.filter((promotion): promotion is Extract<PublicPromotion, { type: 'group-buy' }> => promotion.type === 'group-buy')
    serverTime.value = response.serverTime
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '拼团活动读取失败'
  } finally { loading.value = false }
}

onMounted(() => { void load() })
</script>

<template>
  <section class="promotion-page">
    <header class="promotion-hero">
      <p>GROUP STUDY</p>
      <h1>一起学，更容易走到最后</h1>
      <span>支付成功才计入人数，成团后所有成员获得课程学习权限。</span>
    </header>

    <p v-if="loading" class="promotion-state">正在整理可参与的拼团…</p>
    <p v-else-if="errorMessage" class="promotion-state is-error">{{ errorMessage }}</p>
    <div v-else-if="activities.length" class="promotion-grid">
      <RouterLink v-for="activity in activities" :key="activity.id" :to="`/group-buys/${activity.id}`" class="promotion-card">
        <span class="promotion-card__badge">{{ activity.targetSize }} 人团</span>
        <h2>{{ activity.title }}</h2>
        <CountdownText :start-at="activity.startAt" :end-at="activity.endAt" :server-time="serverTime" />
        <div class="promotion-card__footer">
          <strong>¥{{ (activity.price / 100).toFixed(2) }}</strong>
          <span>查看团组 →</span>
        </div>
      </RouterLink>
    </div>
    <p v-else class="promotion-state">当前没有可参与的拼团，去课程页看看其他内容。</p>
  </section>
</template>

<style scoped lang="scss">
.promotion-page { width: min(var(--zx-content-width), calc(100% - 40px)); margin: 0 auto; padding: 48px 0 80px; }
.promotion-hero { position: relative; overflow: hidden; padding: clamp(30px, 6vw, 64px); border-radius: var(--zx-radius-lg); color: #fff; background: linear-gradient(125deg, #06162e 0%, #123d71 70%, #1769e8 150%); }
.promotion-hero::after { position: absolute; right: -70px; bottom: -110px; width: 280px; height: 280px; border: 1px solid rgba(232,185,79,.5); border-radius: 50%; content: ''; box-shadow: 0 0 0 34px rgba(232,185,79,.06), 0 0 0 70px rgba(232,185,79,.04); }
.promotion-hero p { color: var(--zx-gold-500); font-size: 12px; font-weight: 800; letter-spacing: .18em; }
.promotion-hero h1 { max-width: 680px; margin: 12px 0; font-family: var(--zx-font-display); font-size: clamp(30px, 5vw, 54px); font-weight: 700; }
.promotion-hero span { color: #c8d7ea; }
.promotion-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; margin-top: 28px; }
.promotion-card { position: relative; padding: 28px; border: 1px solid var(--zx-border); border-radius: var(--zx-radius-md); background: #fff; box-shadow: var(--zx-shadow-soft); transition: 180ms ease; }
.promotion-card:hover { border-color: #a9c8f6; transform: translateY(-3px); }
.promotion-card__badge { display: inline-flex; padding: 5px 9px; border-radius: 999px; color: #8a5b00; background: var(--zx-gold-100); font-size: 12px; font-weight: 800; }
.promotion-card h2 { margin: 18px 0 12px; color: var(--zx-ink-900); font-family: var(--zx-font-display); font-size: 24px; }
.promotion-card__footer { display: flex; align-items: end; justify-content: space-between; margin-top: 30px; }
.promotion-card__footer strong { color: var(--zx-danger); font-size: 25px; }
.promotion-card__footer span { color: var(--zx-blue-600); font-weight: 700; }
.promotion-state { margin: 28px 0; padding: 30px; border: 1px dashed var(--zx-border); border-radius: var(--zx-radius-md); color: var(--zx-ink-600); text-align: center; }
.promotion-state.is-error { color: var(--zx-danger); }
@media (max-width: 700px) { .promotion-page { width: calc(100% - 28px); padding-top: 24px; } .promotion-grid { grid-template-columns: 1fr; } }
@media (prefers-reduced-motion: reduce) { .promotion-card { transition: none; } .promotion-card:hover { transform: none; } }
</style>
