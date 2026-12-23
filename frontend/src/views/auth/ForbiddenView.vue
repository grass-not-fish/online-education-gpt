<script setup lang="ts">
import { RouterLink } from 'vue-router'
</script>

<template>
  <section class="auth-card forbidden">
    <p class="auth-card__eyebrow">403 · FORBIDDEN</p>
    <h1>当前账号无权访问</h1>
    <p class="auth-card__lead">请返回与你的身份对应的页面，或切换账号后重试。</p>
    <RouterLink class="primary-link" to="/">返回首页</RouterLink>
  </section>
</template>

<style scoped src="./auth-form.scss" lang="scss"></style>
