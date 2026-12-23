<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

import { getTimedState } from '@/utils/time'

const props = defineProps<{
  startAt: string
  endAt: string
  serverTime?: string
}>()

const offset = props.serverTime ? new Date(props.serverTime).getTime() - Date.now() : 0
const now = ref(Date.now() + offset)
let timer: ReturnType<typeof setInterval> | null = null

const state = computed(() => getTimedState(props.startAt, props.endAt, new Date(now.value)))
const target = computed(() =>
  new Date(state.value === 'upcoming' ? props.startAt : props.endAt).getTime(),
)
const seconds = computed(() => Math.max(0, Math.ceil((target.value - now.value) / 1000)))
const remaining = computed(() => {
  if (state.value === 'ended') return '活动已结束'
  const days = Math.floor(seconds.value / 86400)
  const hours = Math.floor((seconds.value % 86400) / 3600)
  const minutes = Math.floor((seconds.value % 3600) / 60)
  const secs = seconds.value % 60
  const value = [days ? `${days}天` : '', `${String(hours).padStart(2, '0')}时`, `${String(minutes).padStart(2, '0')}分`, `${String(secs).padStart(2, '0')}秒`]
    .filter(Boolean)
    .join(' ')
  return `${state.value === 'upcoming' ? '距开始' : '距结束'} ${value}`
})

onMounted(() => {
  timer = setInterval(() => {
    now.value = Date.now() + offset
  }, 1000)
})
onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
})
</script>

<template>
  <span class="countdown" :data-state="state">
    <span aria-hidden="true"></span>
    {{ remaining }}
  </span>
</template>

<style scoped lang="scss">
.countdown {
  display: inline-flex;
  gap: 8px;
  align-items: center;
  color: var(--zx-ink-600);
  font-variant-numeric: tabular-nums;
}

.countdown > span {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--zx-blue-500);
  box-shadow: 0 0 0 4px rgba(47, 125, 244, 0.12);
}

.countdown[data-state='active'] > span {
  background: var(--zx-success);
  box-shadow: 0 0 0 4px rgba(22, 132, 91, 0.12);
}

.countdown[data-state='ended'] > span {
  background: var(--zx-ink-400);
  box-shadow: none;
}
</style>
