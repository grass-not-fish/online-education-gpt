<script setup lang="ts">
import { RouterView } from 'vue-router'

import PublicFooter from '@/components/common/PublicFooter.vue'
import PublicHeader from '@/components/common/PublicHeader.vue'
</script>

<template>
  <div class="user-layout" data-layout="user">
    <PublicHeader />

    <main class="user-main">
      <RouterView />
    </main>

    <PublicFooter />
  </div>
</template>

<style scoped lang="scss">
.user-layout {
  min-height: 100vh;
  background: var(--zx-canvas);
}

.user-main {
  min-height: calc(100vh - 190px);
}
</style>
