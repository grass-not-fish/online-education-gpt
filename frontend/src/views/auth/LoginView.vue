<script setup lang="ts">
import { reactive, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'

import PasswordVisibilityIcon from '@/components/common/PasswordVisibilityIcon.vue'
import { getPostLoginDestination } from '@/router/guard'
import { useAuthStore } from '@/stores/authStore'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()
const form = reactive({ email: '', password: '' })
const error = ref('')
const submitting = ref(false)
const passwordVisible = ref(false)
const inputSuggestionAttributes = {
  autocomplete: 'off',
  autocorrect: 'off',
  autocapitalize: 'off',
  spellcheck: 'false',
} as const

const submit = async () => {
  error.value = ''
  submitting.value = true
  try {
    const session = await auth.login(form.email, form.password)
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : undefined
    await router.replace(getPostLoginDestination(session, redirect))
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : '登录失败，请重试'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <section class="auth-card">
    <p class="auth-card__eyebrow">WELCOME BACK</p>
    <h1>登录知序课堂</h1>
    <p class="auth-card__lead">继续你的学习路径，让每一步都有迹可循。</p>

    <form autocomplete="off" @submit.prevent="submit">
      <label><span class="required-field-label">邮箱</span><input v-model="form.email" v-bind="inputSuggestionAttributes" name="email" type="email" placeholder="请输入邮箱" required /></label>
      <div class="password-field">
        <label for="login-password" class="required-field-label">密码</label>
        <div class="password-input">
          <input id="login-password" v-model="form.password" v-bind="inputSuggestionAttributes" name="password" :type="passwordVisible ? 'text' : 'password'" maxlength="8" placeholder="请输入 8 位密码" required />
          <button type="button" data-password-visibility :aria-label="passwordVisible ? '隐藏密码' : '显示密码'" :aria-pressed="passwordVisible" @click="passwordVisible = !passwordVisible"><PasswordVisibilityIcon :visible="passwordVisible" /></button>
        </div>
      </div>
      <p v-if="error" class="form-error" role="alert">{{ error }}</p>
      <button type="submit" :disabled="submitting">{{ submitting ? '登录中…' : '登录' }}</button>
    </form>

    <p class="auth-switch">还没有账号？<RouterLink to="/register">立即注册</RouterLink></p>
  </section>
</template>

<style scoped src="./auth-form.scss" lang="scss"></style>
