<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

import { useAuthStore } from '@/stores/authStore'
import { useRouter } from 'vue-router'

import AppLogo from './AppLogo.vue'
import UserAvatar from './UserAvatar.vue'

const authStore = useAuthStore()
const router = useRouter()
const viewportWidth = ref(typeof window === 'undefined' ? 1440 : window.innerWidth)

const baseNavigation = [
  { label: '首页', to: '/' },
  { label: '课程', to: '/courses' },
  { label: '拼团', to: '/group-buys' },
  { label: '秒杀', to: '/seckills' },
  { label: '社区', to: '/community' },
]

const navigation = computed(() => {
  if (authStore.session?.role !== 'user') return baseNavigation
  return [...baseNavigation.slice(0, 4), { label: '考试', to: '/exams' }, baseNavigation[4]]
})
const navigationMode = computed(() => (viewportWidth.value < 900 ? 'collapsed' : 'expanded'))
const authLabel = computed(() => authStore.currentUser?.nickname ?? '登录')

const logout = async () => {
  try {
    await authStore.logout()
  } finally {
    await router.replace('/login')
  }
}

const updateViewport = () => {
  viewportWidth.value = window.innerWidth
}

onMounted(() => window.addEventListener('resize', updateViewport, { passive: true }))
onBeforeUnmount(() => window.removeEventListener('resize', updateViewport))
</script>

<template>
  <header
    class="public-header"
    data-public-header
    :data-nav-mode="navigationMode"
  >
    <div class="public-header__inner">
      <AppLogo :compact="viewportWidth < 480" />

      <nav
        v-if="navigationMode === 'expanded'"
        class="public-header__desktop-nav"
        aria-label="主要导航"
        data-desktop-nav
      >
        <RouterLink v-for="item in navigation" :key="item.to" :to="item.to">
          {{ item.label }}
        </RouterLink>
      </nav>

      <div class="public-header__actions">
        <details
          v-if="navigationMode === 'collapsed'"
          class="public-header__mobile-nav"
          data-mobile-nav
        >
          <summary aria-label="展开主要导航">导航</summary>
          <nav aria-label="移动端主要导航">
            <RouterLink v-for="item in navigation" :key="item.to" :to="item.to">
              {{ item.label }}
            </RouterLink>
          </nav>
        </details>

        <div v-if="authStore.session" class="public-header__account" data-account-menu>
          <div class="public-header__auth public-header__account-trigger" tabindex="0" aria-haspopup="true" data-auth-action>
            <UserAvatar :avatar="authStore.currentUser?.avatar" :label="authLabel" size="small" />
            <span>{{ authLabel }}</span>
          </div>
          <div class="public-header__account-menu">
            <RouterLink v-if="authStore.session.role === 'user'" to="/user">用户中心</RouterLink>
            <button type="button" @click="logout">退出</button>
          </div>
        </div>
        <RouterLink v-else class="public-header__auth" to="/login" data-auth-action>
          <span class="public-header__guest-mark" aria-hidden="true">↗</span>
          <span>登录</span>
        </RouterLink>
      </div>
    </div>
  </header>
</template>

<style scoped lang="scss">
.public-header {
  position: sticky;
  z-index: 30;
  top: 0;
  color: #fff;
  background: rgba(6, 22, 46, 0.96);
  box-shadow: 0 12px 34px rgba(3, 15, 32, 0.2);
  backdrop-filter: blur(18px);
}

.public-header__inner {
  display: grid;
  grid-template-columns: auto 1fr auto;
  gap: clamp(20px, 4vw, 54px);
  align-items: center;
  width: min(var(--zx-content-width), calc(100% - 40px));
  min-height: 74px;
  margin: 0 auto;
}

.public-header__desktop-nav {
  display: flex;
  gap: clamp(18px, 2.3vw, 31px);
  justify-content: center;
  color: #adbed4;
  font-size: 14px;
}

.public-header__desktop-nav a {
  position: relative;
  padding: 27px 0 25px;
}

.public-header__desktop-nav a::after {
  position: absolute;
  right: 0;
  bottom: 17px;
  left: 0;
  height: 2px;
  border-radius: 2px;
  background: var(--zx-gold-500);
  content: '';
  opacity: 0;
  transform: scaleX(0.4);
  transition: 180ms ease;
}

.public-header__desktop-nav a:hover,
.public-header__desktop-nav a.router-link-exact-active {
  color: #fff;
}

.public-header__desktop-nav a:hover::after,
.public-header__desktop-nav a.router-link-exact-active::after {
  opacity: 1;
  transform: scaleX(1);
}

.public-header__actions {
  display: flex;
  gap: 12px;
  align-items: center;
}

.public-header__auth {
  display: inline-flex;
  gap: 8px;
  align-items: center;
  min-height: 40px;
  padding: 5px 12px 5px 6px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 999px;
  font-size: 13px;
  transition: 180ms ease;
}

.public-header__auth:hover {
  border-color: var(--zx-gold-500);
  color: var(--zx-navy-950);
  background: var(--zx-gold-500);
}

.public-header__account {
  position: relative;
}

.public-header__account-trigger {
  cursor: pointer;
}

.public-header__account-menu {
  position: absolute;
  top: 100%;
  right: 0;
  display: none;
  min-width: 140px;
  padding: 8px;
  border-radius: 12px;
  background: var(--zx-navy-900);
  box-shadow: 0 16px 36px rgba(0, 0, 0, 0.25);
}

.public-header__account:hover .public-header__account-menu,
.public-header__account:has(.public-header__account-trigger:focus-visible) .public-header__account-menu,
.public-header__account-menu:focus-within {
  display: grid;
}

.public-header__account-menu a,
.public-header__account-menu button {
  width: 100%;
  padding: 10px 12px;
  border: 0;
  border-radius: 8px;
  color: #fff;
  background: transparent;
  cursor: pointer;
  font: inherit;
  text-align: left;
}

.public-header__account-menu a:hover,
.public-header__account-menu button:hover {
  background: rgba(47, 125, 244, 0.2);
}

.public-header__guest-mark {
  display: grid;
  width: 28px;
  height: 28px;
  place-items: center;
  border-radius: 50%;
  color: #fff;
  background: var(--zx-blue-600);
  font-weight: 800;
}

.public-header__mobile-nav {
  position: relative;
}

.public-header__mobile-nav summary {
  padding: 9px 13px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 999px;
  color: #dce7f5;
  cursor: pointer;
  font-size: 13px;
  list-style: none;
}

.public-header__mobile-nav summary::-webkit-details-marker {
  display: none;
}

.public-header__mobile-nav nav {
  position: absolute;
  top: 48px;
  right: 0;
  display: grid;
  width: min(240px, calc(100vw - 28px));
  padding: 10px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: var(--zx-radius-md);
  background: var(--zx-navy-900);
  box-shadow: 0 20px 45px rgba(0, 0, 0, 0.25);
}

.public-header__mobile-nav nav a {
  padding: 12px 14px;
  border-radius: 10px;
  color: #c9d6e7;
}

.public-header__mobile-nav nav a:hover,
.public-header__mobile-nav nav a.router-link-exact-active {
  color: #fff;
  background: rgba(47, 125, 244, 0.2);
}

@media (max-width: 899px) {
  .public-header__inner {
    grid-template-columns: 1fr auto;
    gap: 12px;
  }
}

@media (max-width: 480px) {
  .public-header__inner {
    width: calc(100% - 28px);
    min-height: 66px;
  }

  .public-header__actions {
    gap: 8px;
  }

  .public-header__auth {
    padding-right: 9px;
  }

  .public-header__auth > span:last-child {
    max-width: 72px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}
</style>
