<script setup lang="ts">
import { reactive, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'

import { useAuthStore } from '@/stores/authStore'
import { isValidRegistrationPassword } from '@/utils/validators'

const auth = useAuthStore()
const router = useRouter()
const form = reactive({ nickname: '', email: '', password: '', confirmPassword: '' })
const error = ref('')
const submitting = ref(false)
const inputSuggestionAttributes = {
  autocomplete: 'off',
  autocorrect: 'off',
  autocapitalize: 'off',
  spellcheck: 'false',
} as const

const submit = async () => {
  error.value = ''
  if (!isValidRegistrationPassword(form.password)) {
    error.value = '密码须为 8 位字母和数字组合'
    return
  }
  if (form.password !== form.confirmPassword) {
    error.value = '两次输入的密码不一致'
    return
  }

  submitting.value = true
  try {
    await auth.register({
      nickname: form.nickname,
      email: form.email,
      password: form.password,
    })
    await router.replace('/login')
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : '注册失败，请重试'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <section class="auth-card">
    <p class="auth-card__eyebrow">START YOUR PATH</p>
    <h1>创建学员账号</h1>
    <p class="auth-card__lead">注册成功后，请使用新账号登录。</p>

    <form autocomplete="off" @submit.prevent="submit">
      <label><span class="required-field-label">昵称</span><input v-model="form.nickname" v-bind="inputSuggestionAttributes" name="nickname" placeholder="请输入昵称" required /></label>
      <label><span class="required-field-label">邮箱</span><input v-model="form.email" v-bind="inputSuggestionAttributes" name="email" type="email" placeholder="请输入邮箱" required /></label>
      <label><span class="required-field-label">密码</span><input v-model="form.password" v-bind="inputSuggestionAttributes" name="password" type="password" maxlength="8" placeholder="请输入 8 位字母与数字" required /></label>
      <p class="field-hint">固定 8 位，必须同时包含英文字母和数字</p>
      <label><span class="required-field-label">确认密码</span><input v-model="form.confirmPassword" v-bind="inputSuggestionAttributes" name="confirmPassword" type="password" maxlength="8" placeholder="请再次输入密码" required /></label>
      <p v-if="error" class="form-error" role="alert">{{ error }}</p>
      <button type="submit" :disabled="submitting">{{ submitting ? '注册中…' : '注册' }}</button>
    </form>

    <p class="auth-switch">已有账号？<RouterLink to="/login">返回登录</RouterLink></p>
  </section>
</template>

<style scoped src="./auth-form.scss" lang="scss"></style>
