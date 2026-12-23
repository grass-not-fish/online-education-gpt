<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()
const pageTitle = computed(() => String(route.meta.title ?? '管理控制台'))
</script>

<template>
  <header class="admin-header">
    <div>
      <strong>{{ pageTitle }}</strong>
    </div>
    <div class="admin-user" aria-label="当前管理员">
      <span aria-hidden="true">管</span>
      <div>
        <strong>管理员</strong>
        <small>admin@example.com</small>
      </div>
    </div>
  </header>
</template>

<style scoped lang="scss">
.admin-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 72px;
  padding: 0 32px;
  border-bottom: 1px solid #e5eaf1;
  background: rgba(255, 255, 255, 0.96);
}

.admin-header strong,
.admin-user small {
  display: block;
}

.admin-header > div:first-child strong {
  color: #142844;
  font-size: 15px;
}

.admin-user {
  display: flex;
  gap: 10px;
  align-items: center;
}

.admin-user > span {
  display: grid;
  width: 36px;
  height: 36px;
  place-items: center;
  border-radius: 50%;
  color: #fff;
  background: #2878ff;
}

.admin-user strong {
  color: #253a55;
  font-size: 13px;
}

.admin-user small {
  margin-top: 3px;
  color: #8995a8;
  font-size: 11px;
}
</style>
