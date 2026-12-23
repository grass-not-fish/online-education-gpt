<script setup lang="ts">
import { RouterView } from 'vue-router'

import AdminHeader from '@/components/admin/AdminHeader.vue'
import AdminSidebar from '@/components/admin/AdminSidebar.vue'
</script>

<template>
  <div class="admin-layout" data-layout="admin">
    <AdminSidebar />

    <section class="admin-workspace">
      <AdminHeader />

      <main class="admin-main">
        <RouterView />
      </main>
    </section>
  </div>
</template>

<style scoped lang="scss">
.admin-layout {
  display: grid;
  grid-template-columns: 230px minmax(0, 1fr);
  min-width: 1040px;
  min-height: 100vh;
  background: #f2f5f9;
}

.admin-workspace {
  min-width: 0;
}

.admin-main {
  padding: 28px 32px 56px;
}
</style>
