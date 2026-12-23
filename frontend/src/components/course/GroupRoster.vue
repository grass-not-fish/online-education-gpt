<script setup lang="ts">
import { computed } from 'vue'

import type { Group } from '@/types/promotion'

const props = defineProps<{
  group: Group
  targetSize: number
}>()

const paidMembers = computed(() => props.group.members.filter((member) => member.paid))
</script>

<template>
  <article class="group-roster" :data-status="group.status">
    <div class="group-roster__heading">
      <div>
        <strong>{{ group.status === 'succeeded' ? '已成团' : group.status === 'failed' ? '拼团失败' : '待成团' }}</strong>
        <small>{{ paidMembers.length }}/{{ targetSize }} 人已支付</small>
      </div>
      <span>{{ group.status === 'pending' ? `还差 ${Math.max(0, targetSize - paidMembers.length)} 人` : group.status === 'succeeded' ? '可开始学习' : '已模拟退款' }}</span>
    </div>
    <div class="group-roster__members" aria-label="团组成员">
      <span v-for="member in paidMembers" :key="member.userId" :title="member.userId">
        {{ member.userId.slice(-2).toUpperCase() }}
      </span>
      <span v-for="index in Math.max(0, targetSize - paidMembers.length)" :key="`empty-${index}`" class="is-empty">+</span>
    </div>
  </article>
</template>

<style scoped lang="scss">
.group-roster {
  padding: 18px;
  border: 1px solid var(--zx-border);
  border-radius: var(--zx-radius-md);
  background: #fff;
}

.group-roster__heading {
  display: flex;
  gap: 20px;
  align-items: center;
  justify-content: space-between;
}

.group-roster strong,
.group-roster small {
  display: block;
}

.group-roster small {
  margin-top: 4px;
  color: var(--zx-ink-400);
}

.group-roster__heading > span {
  color: var(--zx-blue-600);
  font-size: 13px;
  font-weight: 700;
}

.group-roster[data-status='failed'] .group-roster__heading > span {
  color: var(--zx-danger);
}

.group-roster__members {
  display: flex;
  gap: 8px;
  margin-top: 16px;
}

.group-roster__members span {
  display: grid;
  width: 36px;
  height: 36px;
  place-items: center;
  border-radius: 50%;
  color: #fff;
  background: var(--zx-navy-800);
  font-size: 11px;
  font-weight: 800;
}

.group-roster__members .is-empty {
  border: 1px dashed #aebed3;
  color: var(--zx-ink-400);
  background: #f5f8fc;
}
</style>
