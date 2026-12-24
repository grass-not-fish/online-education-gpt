<script setup lang="ts">
import { ref } from 'vue'

const props = defineProps<{
  placeholder: string
  submitLabel?: string
}>()
const emit = defineEmits<{ submit: [content: string, clear: () => void] }>()

const content = ref('')
const submitting = ref(false)

const submit = async () => {
  const value = content.value.trim()
  if (!value || submitting.value) return
  submitting.value = true
  try {
    emit('submit', value, () => {
      content.value = ''
    })
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <form class="reply-composer" @submit.prevent="submit">
    <label>
      <span class="required-field-label">内容</span>
      <span class="sr-only">{{ props.placeholder }}</span>
      <textarea v-model="content" :placeholder="props.placeholder" rows="3" required></textarea>
    </label>
    <button type="submit" :disabled="!content.trim() || submitting">
      {{ props.submitLabel ?? '发布回复' }}
    </button>
  </form>
</template>

<style scoped lang="scss">
.reply-composer{display:grid;gap:10px}.reply-composer label{display:block}.reply-composer textarea{width:100%;min-height:88px;padding:13px 14px;border:1px solid var(--zx-border);border-radius:12px;resize:vertical;background:#fff;line-height:1.6}.reply-composer textarea:focus{border-color:var(--zx-blue-600);outline:3px solid rgba(40,120,255,.14)}.reply-composer button{justify-self:end;padding:9px 16px;border:0;border-radius:999px;color:#fff;background:var(--zx-blue-600);font-weight:700}.reply-composer button:disabled{cursor:not-allowed;opacity:.5}.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)}
</style>
