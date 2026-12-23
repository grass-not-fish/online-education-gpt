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
const activity = ref<Extract<PublicPromotion, { type: 'seckill' }> | null>(null)
const loading = ref(true)
const purchased = ref(false)
const errorMessage = ref('')
const now = ref(Date.now())
let clockOffset = 0
let timer: ReturnType<typeof setInterval> | null = null

const state = computed(() => activity.value ? getTimedState(activity.value.startAt, activity.value.endAt, new Date(now.value)) : 'ended')
const soldOut = computed(() => !activity.value || activity.value.remainingStock <= 0)

const buy = async () => {
  if (!activity.value) return
  if (authStore.session?.role !== 'user') {
    await router.push({ path: '/login', query: { redirect: route.fullPath } })
    return
  }
  await router.push({
    path: `/checkout/${activity.value.courseId}`,
    query: { purchaseKind: 'seckill', promotionId: activity.value.id },
  })
}

const load = async () => {
  errorMessage.value = ''
  const response = await getPublishedPromotion('seckill', String(route.params.id))
  if (response.item.type !== 'seckill') throw new Error('秒杀活动类型不符')
  activity.value = response.item
  clockOffset = new Date(response.serverTime).getTime() - Date.now()
  now.value = Date.now() + clockOffset
}

onMounted(async () => {
  timer = setInterval(() => { now.value = Date.now() + clockOffset }, 1000)
  try {
    await load()
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '秒杀信息读取失败'
  } finally { loading.value = false }
})
onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
})
</script>

<template>
  <section class="seckill-detail">
    <p v-if="loading" class="detail-state">正在读取秒杀信息…</p>
    <p v-else-if="errorMessage || !activity" class="detail-state is-error">{{ errorMessage }}</p>
    <template v-else>
      <RouterLink class="back-link" to="/seckills">← 返回秒杀列表</RouterLink>
      <div class="seckill-board">
        <header><span>LIMITED LEARNING SEATS</span><h1>{{ activity.title }}</h1><p>每位用户本场限购一次，成功支付后立即获得课程权限。</p></header>
        <div class="seckill-board__clock"><small>本场倒计时</small><CountdownText :start-at="activity.startAt" :end-at="activity.endAt" :server-time="new Date(now).toISOString()" /></div>
        <div class="seckill-board__numbers">
          <div><small>秒杀价</small><strong>¥{{ (activity.price / 100).toFixed(2) }}</strong></div>
          <div><small>剩余库存</small><strong>{{ activity.remainingStock }}<em>/ {{ activity.totalStock }}</em></strong></div>
        </div>
        <button :disabled="state !== 'active' || soldOut || purchased" @click="buy">{{ purchased ? '已购买本场课程' : soldOut ? '本场已售罄' : state === 'upcoming' ? '活动未开始' : state === 'ended' ? '活动已结束' : '立即秒杀' }}</button>
      </div>
      <aside class="rules"><strong>购买规则</strong><span>活动价按当前场次锁定</span><span>每位用户限购一次</span><span>支付为模拟流程，不产生真实扣款</span></aside>
    </template>
  </section>
</template>

<style scoped lang="scss">
.seckill-detail { width: min(900px, calc(100% - 40px)); margin: 0 auto; padding: 34px 0 80px; }
.back-link { display: inline-block; margin-bottom: 18px; color: var(--zx-blue-600); font-weight: 700; }
.seckill-board { overflow: hidden; border-radius: var(--zx-radius-lg); color: #fff; background: #081d3a; box-shadow: 0 28px 70px rgba(6,22,46,.22); }
.seckill-board header { padding: clamp(30px, 6vw, 58px); border-bottom: 1px solid rgba(255,255,255,.1); background: radial-gradient(circle at 90% 10%, rgba(47,125,244,.38), transparent 34%); }
.seckill-board header span { color: var(--zx-gold-500); font-size: 12px; font-weight: 800; letter-spacing: .18em; }
.seckill-board h1 { margin: 12px 0; font-family: var(--zx-font-display); font-size: clamp(32px, 6vw, 54px); }
.seckill-board header p { color: #b9c9dd; }
.seckill-board__clock { display: flex; align-items: center; justify-content: space-between; padding: 22px clamp(28px, 6vw, 58px); background: rgba(255,255,255,.04); }
.seckill-board__clock :deep(.countdown) { color: #fff; }
.seckill-board__numbers { display: grid; grid-template-columns: 1fr 1fr; padding: 34px clamp(28px, 6vw, 58px); }
.seckill-board__numbers > div + div { padding-left: 40px; border-left: 1px solid rgba(255,255,255,.12); }
.seckill-board__numbers small, .seckill-board__numbers strong { display: block; }
.seckill-board__numbers small { color: #9fb2cc; }
.seckill-board__numbers strong { margin-top: 7px; color: var(--zx-gold-500); font-size: 34px; }
.seckill-board__numbers em { color: #9fb2cc; font-size: 14px; font-style: normal; }
.seckill-board button { width: calc(100% - clamp(56px, 12vw, 116px)); min-height: 52px; margin: 0 clamp(28px, 6vw, 58px) 46px; border: 0; border-radius: 12px; color: #fff; background: var(--zx-blue-600); cursor: pointer; font-size: 16px; font-weight: 800; }
.seckill-board button:disabled { cursor: not-allowed; opacity: .48; }
.rules { display: flex; flex-wrap: wrap; gap: 10px 22px; margin-top: 18px; padding: 20px 24px; border: 1px solid var(--zx-border); border-radius: var(--zx-radius-md); color: var(--zx-ink-600); background: #fff; font-size: 13px; }
.rules strong { color: var(--zx-ink-900); }
.rules span::before { margin-right: 7px; color: var(--zx-success); content: '✓'; }
.detail-state { padding: 30px; border: 1px dashed var(--zx-border); border-radius: var(--zx-radius-md); text-align: center; }
.detail-state.is-error { color: var(--zx-danger); }
@media (max-width: 560px) { .seckill-detail { width: calc(100% - 28px); } .seckill-board__clock { align-items: start; flex-direction: column; gap: 8px; } .seckill-board__numbers { grid-template-columns: 1fr; gap: 22px; } .seckill-board__numbers > div + div { padding-top: 22px; padding-left: 0; border-top: 1px solid rgba(255,255,255,.12); border-left: 0; } }
</style>
