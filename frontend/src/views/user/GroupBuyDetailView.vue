<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import CountdownText from '@/components/course/CountdownText.vue'
import { getPublishedPromotion } from '@/services/promotionService'
import { useAuthStore } from '@/stores/authStore'
import type { PublicPromotion } from '@/api/promotions'
import { getTimedState } from '@/utils/time'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const activity = ref<Extract<PublicPromotion, { type: 'group-buy' }> | null>(null)
const loading = ref(true)
const errorMessage = ref('')
const now = ref(Date.now())
let clockOffset = 0
let timer: ReturnType<typeof setInterval> | null = null

const state = computed(() => activity.value ? getTimedState(activity.value.startAt, activity.value.endAt, new Date(now.value)) : 'ended')
const load = async () => {
  errorMessage.value = ''
  const response = await getPublishedPromotion('group-buy', String(route.params.id))
  if (response.item.type !== 'group-buy') throw new Error('拼团活动类型不符')
  activity.value = response.item
  clockOffset = new Date(response.serverTime).getTime() - Date.now()
  now.value = Date.now() + clockOffset
}

const requireUser = async (): Promise<string | null> => {
  if (authStore.session?.role === 'user') return authStore.session.userId
  await router.push({ path: '/login', query: { redirect: route.fullPath } })
  return null
}

const participate = async (groupId?: string) => {
  if (!activity.value) return
  const userId = await requireUser()
  if (!userId) return
  await router.push({
    path: `/checkout/${activity.value.courseId}`,
    query: {
      purchaseKind: 'group-buy',
      promotionId: activity.value.id,
      ...(groupId ? { groupId } : {}),
    },
  })
}

onMounted(async () => {
  timer = setInterval(() => { now.value = Date.now() + clockOffset }, 1000)
  try { await load() } catch (error) { errorMessage.value = error instanceof Error ? error.message : '拼团信息读取失败' } finally { loading.value = false }
})
onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
})
</script>

<template>
  <section class="activity-detail">
    <p v-if="loading" class="detail-state">正在读取拼团信息…</p>
    <p v-else-if="errorMessage || !activity" class="detail-state is-error">{{ errorMessage }}</p>
    <template v-else>
      <RouterLink class="back-link" to="/group-buys">← 返回拼团列表</RouterLink>
      <header class="detail-hero">
        <div>
          <span>{{ activity.targetSize }} 人成团 · 支付后计入人数</span>
          <h1>{{ activity.title }}</h1>
          <CountdownText :start-at="activity.startAt" :end-at="activity.endAt" :server-time="new Date(now).toISOString()" />
        </div>
        <div class="detail-price"><small>拼团价</small><strong>¥{{ (activity.price / 100).toFixed(2) }}</strong><button :disabled="state !== 'active'" @click="participate()">{{ state === 'upcoming' ? '活动未开始' : state === 'ended' ? '活动已结束' : '发起新团' }}</button></div>
      </header>
      <div class="group-section">
        <div class="section-heading"><div><small>OPEN GROUPS</small><h2>正在进行的团组</h2></div><span>成团前不可学习；截止未成团将模拟退款。</span></div>
        <div v-if="activity.groups.length" class="group-grid">
          <div v-for="group in activity.groups" :key="group.id" class="group-entry">
            <p>{{ group.memberCount }} / {{ activity.targetSize }} 人 · 还差 {{ group.remainingSlots }} 人</p>
            <button v-if="group.status === 'forming'" :disabled="state !== 'active'" @click="participate(group.id)">加入这个团</button>
          </div>
        </div>
        <p v-else class="detail-state">还没有人发起拼团，你可以成为第一位。</p>
      </div>
    </template>
  </section>
</template>

<style scoped lang="scss">
.activity-detail { width: min(var(--zx-content-width), calc(100% - 40px)); margin: 0 auto; padding: 34px 0 80px; }
.back-link { display: inline-block; margin-bottom: 18px; color: var(--zx-blue-600); font-weight: 700; }
.detail-hero { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 42px; align-items: center; padding: clamp(28px, 5vw, 54px); border-radius: var(--zx-radius-lg); color: #fff; background: linear-gradient(130deg, #071a36, #133f73); }
.detail-hero > div:first-child > span { color: var(--zx-gold-500); font-size: 13px; font-weight: 800; }
.detail-hero h1 { margin: 14px 0 20px; font-family: var(--zx-font-display); font-size: clamp(30px, 5vw, 50px); }
.detail-hero :deep(.countdown) { color: #cbd9eb; }
.detail-price { min-width: 210px; padding: 24px; border: 1px solid rgba(255,255,255,.14); border-radius: var(--zx-radius-md); background: rgba(255,255,255,.07); }
.detail-price small, .detail-price strong { display: block; }
.detail-price small { color: #b9c9dd; }
.detail-price strong { margin: 4px 0 18px; color: var(--zx-gold-500); font-size: 32px; }
button { width: 100%; min-height: 42px; border: 0; border-radius: 10px; color: #fff; background: var(--zx-blue-600); cursor: pointer; font-weight: 800; }
button:disabled { cursor: not-allowed; opacity: .5; }
.group-section { margin-top: 38px; }
.section-heading { display: flex; gap: 20px; align-items: end; justify-content: space-between; margin-bottom: 18px; }
.section-heading small { color: var(--zx-blue-600); font-weight: 800; letter-spacing: .14em; }
.section-heading h2 { margin: 6px 0 0; font-family: var(--zx-font-display); font-size: 28px; }
.section-heading > span { color: var(--zx-ink-600); font-size: 13px; }
.group-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
.group-entry > button { margin-top: 9px; }
.detail-state { padding: 30px; border: 1px dashed var(--zx-border); border-radius: var(--zx-radius-md); color: var(--zx-ink-600); text-align: center; }
.detail-state.is-error { color: var(--zx-danger); }
@media (max-width: 720px) { .activity-detail { width: calc(100% - 28px); } .detail-hero { grid-template-columns: 1fr; } .detail-price { min-width: 0; } .group-grid { grid-template-columns: 1fr; } .section-heading { align-items: start; flex-direction: column; } }
</style>
