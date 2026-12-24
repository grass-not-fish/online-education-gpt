<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useRouter } from 'vue-router'
import UserAvatar from '@/components/common/UserAvatar.vue'
import { useAuthStore } from '@/stores/authStore'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const pageTitle = computed(() => String(route.meta.title ?? '管理控制台'))
const logout = async () => {
  try {
    await auth.logout()
  } finally {
    await router.replace('/login')
  }
}
</script>

<template>
  <header class="admin-header">
    <div>
      <strong>{{ pageTitle }}</strong>
    </div>
    <div class="admin-user" aria-label="当前管理员">
      <div class="admin-user__trigger" tabindex="0" aria-haspopup="true">
        <UserAvatar :avatar="auth.currentUser?.avatar" :label="auth.currentUser?.nickname ?? '管理员'" size="small" />
        <strong>{{ auth.currentUser?.nickname ?? '管理员' }}</strong>
      </div>
      <div class="admin-user__menu"><button type="button" @click="logout">退出</button></div>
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

.admin-header strong {
  display: block;
}

.admin-header > div:first-child strong {
  color: #142844;
  font-size: 15px;
}

.admin-user {
  position: relative;
}

.admin-user__trigger {
  display: flex;
  gap: 10px;
  align-items: center;
  cursor: pointer;
}

.admin-user strong {
  color: #253a55;
  font-size: 13px;
}

.admin-user__menu {
  position: absolute;
  z-index: 10;
  top: 100%;
  right: 0;
  display: none;
  min-width: 120px;
  padding: 8px;
  border: 1px solid #e5eaf1;
  border-radius: 10px;
  background: #fff;
  box-shadow: 0 16px 36px rgba(20, 40, 68, 0.15);
}

.admin-user:hover .admin-user__menu,
.admin-user:has(.admin-user__trigger:focus-visible) .admin-user__menu,
.admin-user__menu:focus-within {
  display: block;
}

.admin-user__menu button {
  width: 100%;
  padding: 9px 12px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  cursor: pointer;
  text-align: left;
}

.admin-user__menu button:hover {
  background: #edf4ff;
}
</style>
