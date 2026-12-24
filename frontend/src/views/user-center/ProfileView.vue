<script setup lang="ts">
import { reactive, ref } from 'vue'

import UserAvatar from '@/components/common/UserAvatar.vue'
import { uploadUserImage } from '@/services/imageUploadService'
import { useAuthStore } from '@/stores/authStore'
import type { Gender } from '@/types/auth'

const authStore = useAuthStore()
const user = authStore.currentUser
const form = reactive({
  nickname: user?.nickname ?? '',
  gender: (user?.gender ?? 'unspecified') as Gender,
})
const message = ref('')
const saving = ref(false)
const avatarFile = ref<File | null>(null)
const avatarInput = ref<HTMLInputElement | null>(null)
const uploadedAvatarId = ref<string | null>(null)

const chooseAvatar = (event: Event) => {
  avatarFile.value = (event.target as HTMLInputElement).files?.[0] ?? null
  uploadedAvatarId.value = null
}

const save = async () => {
  if (saving.value) return
  message.value = ''
  saving.value = true
  try {
    if (avatarFile.value && !uploadedAvatarId.value) uploadedAvatarId.value = await uploadUserImage(avatarFile.value)
    await authStore.updateProfile({
      nickname: form.nickname,
      gender: form.gender,
      ...(uploadedAvatarId.value ? { avatarFileId: uploadedAvatarId.value } : {}),
    })
    avatarFile.value = null
    if (avatarInput.value) avatarInput.value.value = ''
    uploadedAvatarId.value = null
    message.value = '资料已保存'
  } catch (error) {
    message.value = error instanceof Error ? error.message : '资料保存失败'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <section class="center-page">
    <header><p>账户设置</p><h1>修改资料</h1><span>邮箱作为登录账号，不支持在此修改。</span></header>
    <form class="settings-card" @submit.prevent="save">
      <label>邮箱<input data-profile-email :value="user?.email" type="email" readonly /></label>
      <label><span class="required-field-label">昵称</span><input v-model="form.nickname" data-profile-nickname maxlength="30" placeholder="请输入昵称" required /></label>
      <fieldset>
        <legend>头像</legend>
        <label class="avatar-picker" data-avatar-picker>
          <UserAvatar :avatar="authStore.currentUser?.avatar ?? ''" :label="form.nickname" size="large" />
          <span class="sr-only">选择新头像</span>
          <input ref="avatarInput" data-profile-avatar type="file" accept="image/png,image/jpeg,image/webp" @change="chooseAvatar" />
        </label>
        <small v-if="avatarFile">已选择：{{ avatarFile.name }}</small>
        <small>点击头像选择图片。支持 PNG、JPEG、WebP，最大 2 MB。</small>
      </fieldset>
      <label>性别<select v-model="form.gender"><option value="unspecified">不公开</option><option value="female">女</option><option value="male">男</option></select></label>
      <p v-if="message" role="status">{{ message }}</p>
      <button type="submit" :disabled="saving">{{ saving ? '保存中…' : '保存修改' }}</button>
    </form>
  </section>
</template>

<style scoped lang="scss">
.center-page header{margin-bottom:24px}.center-page header p{margin:0 0 6px;color:var(--zx-blue-600);font-size:12px;font-weight:800}.center-page h1{margin:0;color:var(--zx-navy-900)}.center-page header span{display:block;margin-top:7px;color:var(--zx-ink-600)}.settings-card{display:grid;gap:20px;max-width:680px;padding:28px;border:1px solid var(--zx-border);border-radius:18px;background:#fff}.settings-card>label{display:grid;gap:8px;color:var(--zx-ink-900);font-size:13px;font-weight:700}.settings-card input,.settings-card select{min-height:44px;padding:0 13px;border:1px solid var(--zx-border);border-radius:10px;color:var(--zx-ink-900);background:#fff}.settings-card input[readonly]{color:var(--zx-ink-600);background:#f4f7fb}.settings-card fieldset{margin:0;padding:0;border:0}.settings-card legend{margin-bottom:10px;font-size:13px;font-weight:700}.avatar-picker{display:inline-flex;position:relative;cursor:pointer}.avatar-picker:focus-within{outline:2px solid var(--zx-blue-600);outline-offset:3px;border-radius:34%}.avatar-picker input{position:absolute;width:1px;height:1px;min-height:0;padding:0;opacity:0}.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}.settings-card fieldset small{display:block;margin-top:8px;color:var(--zx-ink-600)}.settings-card>p{margin:0;color:var(--zx-success)}.settings-card>button{justify-self:start;min-height:44px;padding:0 22px;border:0;border-radius:999px;color:#fff;background:var(--zx-blue-600);font-weight:800}.settings-card>button:disabled{opacity:.55}
</style>
