<script setup lang="ts">
import { RouterLink, useRoute } from 'vue-router'

const route = useRoute()

const navigation = [
  { label: '工作台', to: '/admin', mark: '序' },
  { label: '课程管理', to: '/admin/courses', mark: '课' },
  { label: '订单管理', to: '/admin/orders', mark: '单' },
  { label: '拼团管理', to: '/admin/group-buys', mark: '团' },
  { label: '秒杀管理', to: '/admin/seckills', mark: '秒' },
  { label: '题库管理', to: '/admin/questions', mark: '题' },
  { label: '考试管理', to: '/admin/exams', mark: '考' },
  { label: '优惠券', to: '/admin/coupons', mark: '券' },
  { label: '屏蔽词', to: '/admin/blocked-words', mark: '词' },
] as const

const isActive = (target: string) =>
  target === '/admin'
    ? route.path === target
    : route.path === target || route.path.startsWith(`${target}/`)
</script>

<template>
  <aside class="admin-sidebar">
    <RouterLink class="admin-brand" to="/admin">
      <span>序</span>
      <div>
        <strong>知序课堂</strong>
        <small>管理控制台</small>
      </div>
    </RouterLink>

    <nav aria-label="管理端导航">
      <RouterLink
        v-for="item in navigation"
        :key="item.to"
        :to="item.to"
        :class="{ 'is-active': isActive(item.to) }"
        :aria-current="isActive(item.to) ? 'page' : undefined"
      >
        <span class="nav-mark" aria-hidden="true">{{ item.mark }}</span>
        {{ item.label }}
      </RouterLink>
    </nav>
  </aside>
</template>

<style scoped lang="scss">
.admin-sidebar {
  position: sticky;
  top: 0;
  display: flex;
  flex-direction: column;
  height: 100vh;
  padding: 26px 18px 20px;
  color: #c1cee0;
  background: #091f3d;
}

.admin-brand {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 0 10px 28px;
}

.admin-brand > span {
  display: grid;
  width: 38px;
  height: 38px;
  place-items: center;
  border-radius: 12px;
  color: #102a4c;
  background: #ffd36c;
  font-family: 'Songti SC', serif;
  font-size: 20px;
}

.admin-brand strong,
.admin-brand small {
  display: block;
}

.admin-brand strong {
  color: #fff;
}

.admin-brand small {
  margin-top: 3px;
  color: #8096b4;
  font-size: 10px;
}

nav {
  display: grid;
  gap: 5px;
}

nav a {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 9px 12px;
  border-radius: 11px;
  font-size: 14px;
}

nav a:hover,
nav a:focus-visible,
nav a.is-active {
  color: #fff;
  background: rgba(40, 120, 255, 0.2);
}

nav a:focus-visible {
  outline: 2px solid #ffd36c;
  outline-offset: 2px;
}

.nav-mark {
  display: grid;
  width: 26px;
  height: 26px;
  flex: 0 0 26px;
  place-items: center;
  border: 1px solid rgba(193, 206, 224, 0.32);
  border-radius: 8px;
  color: #9fb0c7;
  font-size: 11px;
  font-weight: 800;
}

nav a.is-active .nav-mark {
  color: #102a4c;
  border-color: #ffd36c;
  background: #ffd36c;
}

</style>
