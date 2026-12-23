<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, RouterView } from 'vue-router'

import UserAvatar from '@/components/common/UserAvatar.vue'
import { useAuthStore } from '@/stores/authStore'

const authStore = useAuthStore()
const user = computed(() => authStore.currentUser)
const avatarLabel = computed(() => user.value?.nickname.slice(0, 1) || '学')

const sections = [
  {
    label: '我的学习',
    links: [
      { label: '学习概览', to: '/user' },
      { label: '学习记录', to: '/user/study-records' },
      { label: '我的考试', to: '/user/exams' },
      { label: '我的收藏', to: '/user/favorites' },
    ],
  },
  {
    label: '我的内容',
    links: [
      { label: '购买记录', to: '/user/orders' },
      { label: '我的优惠券', to: '/user/coupons' },
      { label: '我的帖子', to: '/user/posts' },
    ],
  },
  {
    label: '账户设置',
    links: [
      { label: '修改资料', to: '/user/profile' },
      { label: '修改密码', to: '/user/password' },
    ],
  },
]
</script>

<template>
  <div class="center-layout" data-layout="user-center">
    <header class="center-header">
      <RouterLink class="center-brand" to="/">
        <span>序</span>
        <strong>知序课堂</strong>
      </RouterLink>
      <RouterLink class="back-link" to="/">返回课程首页</RouterLink>
    </header>

    <div class="center-frame">
      <aside class="center-sidebar">
        <div class="profile-card">
          <UserAvatar :avatar="user?.avatar" :label="avatarLabel" />
          <div>
            <strong>{{ user?.nickname ?? '知序学员' }}</strong>
            <small>持续学习，保持进步</small>
          </div>
        </div>

        <nav aria-label="用户中心导航">
          <section v-for="section in sections" :key="section.label">
            <p>{{ section.label }}</p>
            <RouterLink v-for="link in section.links" :key="link.to" :to="link.to">
              {{ link.label }}
            </RouterLink>
          </section>
        </nav>
      </aside>

      <main class="center-main">
        <RouterView />
      </main>
    </div>
  </div>
</template>

<style scoped lang="scss">
.center-layout {
  min-height: 100vh;
  background: #f4f7fb;
}

.center-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 68px;
  padding: 0 max(24px, calc((100% - 1220px) / 2));
  color: #fff;
  background: #0b294f;
}

.center-brand {
  display: flex;
  gap: 10px;
  align-items: center;
  font-family: "Noto Serif SC", "Songti SC", serif;
  font-size: 18px;
}

.center-brand span {
  color: #ffd36c;
}

.back-link {
  color: #b7c7dc;
  font-size: 14px;
}

.center-frame {
  display: grid;
  grid-template-columns: 236px minmax(0, 1fr);
  gap: 28px;
  width: min(1220px, calc(100% - 40px));
  margin: 0 auto;
  padding: 24px 0;
}

.center-sidebar {
  align-self: start;
  padding: 20px;
  border: 1px solid #e4eaf2;
  border-radius: 20px;
  background: #fff;
}

.profile-card {
  display: flex;
  gap: 12px;
  align-items: center;
  padding-bottom: 18px;
  border-bottom: 1px solid #edf1f6;
}

.profile-card strong,
.profile-card small {
  display: block;
}

.profile-card small {
  margin-top: 4px;
  color: #8491a6;
  font-size: 11px;
}

nav section p {
  margin: 22px 12px 8px;
  color: #9aa5b5;
  font-size: 12px;
}

nav a {
  display: block;
  margin: 3px 0;
  padding: 9px 12px;
  border-radius: 10px;
  color: #53627a;
  font-size: 14px;
}

nav a:hover,
nav a.router-link-exact-active {
  color: #1768e4;
  background: #edf4ff;
}

.center-main {
  min-width: 0;
}

@media (max-width: 760px) {
  .center-frame {
    grid-template-columns: 1fr;
  }

  .center-sidebar nav {
    display: flex;
    gap: 8px;
    overflow-x: auto;
  }

  .center-sidebar nav section {
    display: contents;
  }

  .center-sidebar nav p {
    display: none;
  }

  .center-sidebar nav a {
    flex: 0 0 auto;
  }
}
</style>
