<script setup lang="ts">
import { RouterView } from 'vue-router'
import { useAuthStore } from '@/stores/authStore'

const auth = useAuthStore()
</script>

<template>
  <main v-if="auth.initializing" class="auth-loading" role="status" aria-live="polite">正在恢复登录状态…</main>
  <RouterView v-else />
</template>

<style lang="scss">
@use './styles/tokens';
@use './styles/reset';
@use './styles/user-theme';
@use './styles/admin-theme';

.auth-loading {
  display: grid;
  min-height: 100vh;
  place-items: center;
  color: #102a4c;
  background: #f4f7fb;
}

.placeholder-page {
  min-height: 320px;
  padding: clamp(28px, 5vw, 56px);
  border: 1px solid rgba(21, 63, 112, 0.1);
  border-radius: 24px;
  background: #fff;
  box-shadow: 0 18px 50px rgba(16, 48, 92, 0.08);
}

.placeholder-page__eyebrow {
  margin: 0 0 12px;
  color: #2878ff;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}

.placeholder-page h1 {
  margin: 0;
  color: #102a4c;
  font-family: "Noto Serif SC", "Songti SC", serif;
  font-size: clamp(30px, 4vw, 48px);
  line-height: 1.2;
}

.placeholder-page__hint {
  max-width: 620px;
  margin: 18px 0 0;
  color: #687791;
  font-size: 16px;
  line-height: 1.8;
}

</style>
