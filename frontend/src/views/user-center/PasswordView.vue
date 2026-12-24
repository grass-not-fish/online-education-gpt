<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'

import PasswordVisibilityIcon from '@/components/common/PasswordVisibilityIcon.vue'
import { useAuthStore } from '@/stores/authStore'

const authStore = useAuthStore()
const router = useRouter()
const form = reactive({ currentPassword: '', newPassword: '', confirmPassword: '' })
const message = ref('')
const saving = ref(false)
const visible = reactive({ current: false, next: false, confirm: false })

const save = async () => {
  if (saving.value) return
  message.value = ''
  if (form.newPassword !== form.confirmPassword) {
    message.value = '两次输入的新密码不一致'
    return
  }
  saving.value = true
  try {
    await authStore.changePassword(form.currentPassword, form.newPassword)
    await router.replace({ path: '/login', query: { passwordChanged: '1' } })
  } catch (error) {
    message.value = error instanceof Error ? error.message : '密码修改失败'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <section class="center-page">
    <header><p>账户安全</p><h1>修改密码</h1><span>新密码固定为 8 位，并同时包含英文字母和数字。</span></header>
    <form class="settings-card" @submit.prevent="save">
      <div class="password-field">
        <label for="current-password" class="required-field-label">当前密码</label>
        <div class="password-input">
          <input id="current-password" v-model="form.currentPassword" :type="visible.current ? 'text' : 'password'" autocomplete="current-password" maxlength="8" placeholder="请输入当前密码" required />
          <button type="button" data-password-visibility :aria-label="visible.current ? '隐藏当前密码' : '显示当前密码'" :aria-pressed="visible.current" @click="visible.current = !visible.current"><PasswordVisibilityIcon :visible="visible.current" /></button>
        </div>
      </div>
      <div class="password-field">
        <label for="new-password" class="required-field-label">新密码</label>
        <div class="password-input">
          <input id="new-password" v-model="form.newPassword" :type="visible.next ? 'text' : 'password'" autocomplete="new-password" minlength="8" maxlength="8" placeholder="请输入 8 位字母与数字" required />
          <button type="button" data-password-visibility :aria-label="visible.next ? '隐藏新密码' : '显示新密码'" :aria-pressed="visible.next" @click="visible.next = !visible.next"><PasswordVisibilityIcon :visible="visible.next" /></button>
        </div>
      </div>
      <div class="password-field">
        <label for="confirm-password" class="required-field-label">确认新密码</label>
        <div class="password-input">
          <input id="confirm-password" v-model="form.confirmPassword" :type="visible.confirm ? 'text' : 'password'" autocomplete="new-password" minlength="8" maxlength="8" placeholder="请再次输入新密码" required />
          <button type="button" data-password-visibility :aria-label="visible.confirm ? '隐藏确认新密码' : '显示确认新密码'" :aria-pressed="visible.confirm" @click="visible.confirm = !visible.confirm"><PasswordVisibilityIcon :visible="visible.confirm" /></button>
        </div>
      </div>
      <p v-if="message" role="alert">{{ message }}</p>
      <button type="submit" :disabled="saving">{{ saving ? '修改中…' : '修改密码' }}</button>
    </form>
  </section>
</template>

<style scoped lang="scss">
.center-page header{margin-bottom:24px}.center-page header p{margin:0 0 6px;color:var(--zx-blue-600);font-size:12px;font-weight:800}.center-page h1{margin:0;color:var(--zx-navy-900)}.center-page header span{display:block;margin-top:7px;color:var(--zx-ink-600)}.settings-card{display:grid;gap:20px;max-width:620px;padding:28px;border:1px solid var(--zx-border);border-radius:18px;background:#fff}.settings-card label{display:grid;gap:8px;font-size:13px;font-weight:700}.settings-card input{box-sizing:border-box;min-height:44px;padding:0 13px;border:1px solid var(--zx-border);border-radius:10px}.password-field{display:grid;gap:8px}.password-input{position:relative}.password-input input{width:100%;padding-right:64px}.password-input input::-ms-reveal,.password-input input::-ms-clear{display:none}.password-input button{display:grid;position:absolute;top:50%;right:8px;transform:translateY(-50%);width:36px;min-height:36px;place-items:center;padding:0;border:0;border-radius:6px;background:transparent;color:var(--zx-blue-600);cursor:pointer}.password-input button:focus-visible{outline:2px solid var(--zx-blue-600);outline-offset:1px}.settings-card p{margin:0;color:var(--zx-danger)}.settings-card>button{justify-self:start;min-height:44px;padding:0 22px;border:0;border-radius:999px;color:#fff;background:var(--zx-blue-600);font-weight:800}.settings-card>button:disabled{opacity:.55}
</style>
