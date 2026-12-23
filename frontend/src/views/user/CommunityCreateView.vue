<script setup lang="ts">
import { ref } from 'vue'

import ReplyComposer from '@/components/community/ReplyComposer.vue'
import { publishPost } from '@/services/communityService'
import { uploadUserImage } from '@/services/imageUploadService'
import { useAuthStore } from '@/stores/authStore'

const authStore = useAuthStore()
const errorMessage = ref('')
const successMessage = ref('')
const imageFile = ref<File | null>(null)
const imageInput = ref<HTMLInputElement | null>(null)
const uploadedImageId = ref<string | null>(null)
const submitting = ref(false)

const chooseImage = (event: Event) => {
  imageFile.value = (event.target as HTMLInputElement).files?.[0] ?? null
  uploadedImageId.value = null
}

const publish = async (content: string, clear: () => void) => {
  if (authStore.session?.role !== 'user' || submitting.value) return
  submitting.value = true
  errorMessage.value = ''
  successMessage.value = ''
  try {
    if (imageFile.value && !uploadedImageId.value) uploadedImageId.value = await uploadUserImage(imageFile.value)
    await publishPost(authStore.session.userId, content, uploadedImageId.value ?? undefined)
    clear()
    imageFile.value = null
    if (imageInput.value) imageInput.value.value = ''
    uploadedImageId.value = null
    successMessage.value = '动态已发布'
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '帖子发布失败'
  } finally {
    submitting.value = false
  }
}
</script>

<template><main class="create-post user-page-shell"><RouterLink to="/community">← 返回社区</RouterLink><section><p>SHARE A NOTE</p><h1>发布学习动态</h1><span>帖子不需要标题或分类，直接分享此刻的学习收获。</span><label class="image-picker">帖子配图（可选）<input ref="imageInput" data-post-image type="file" accept="image/png,image/jpeg,image/webp" @change="chooseImage" /></label><p v-if="errorMessage" class="form-error" role="alert">{{ errorMessage }}</p><p v-if="successMessage" role="status">{{ successMessage }}</p><ReplyComposer placeholder="写下你的学习发现" submit-label="发布动态" @submit="publish" /></section></main></template>

<style scoped lang="scss">
.create-post{padding:54px 0 90px}.create-post>a{color:var(--zx-blue-600);font-weight:700}.create-post section{max-width:760px;margin-top:20px;padding:clamp(28px,6vw,54px);border:1px solid var(--zx-border);border-radius:22px;background:#fff;box-shadow:var(--zx-shadow-soft)}section>p:first-child{margin:0;color:var(--zx-blue-600);font-size:11px;font-weight:800}h1{margin:8px 0;color:var(--zx-navy-900);font-family:var(--zx-font-display);font-size:clamp(32px,5vw,48px)}section>span{display:block;margin-bottom:26px;color:var(--zx-ink-600)}.form-error{color:var(--zx-danger)}
</style>
