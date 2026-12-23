<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from 'vue'

const props = defineProps<{ modelValue: string }>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
const textarea = ref<HTMLTextAreaElement | null>(null)

const resize = async () => {
  await nextTick()
  if (!textarea.value) return
  textarea.value.style.height = 'auto'
  textarea.value.style.height = `${textarea.value.scrollHeight}px`
}

const handleInput = (event: Event) => {
  emit('update:modelValue', (event.target as HTMLTextAreaElement).value)
  void resize()
}

watch(() => props.modelValue, () => void resize())
onMounted(() => void resize())
</script>

<template>
  <textarea
    ref="textarea"
    :value="modelValue"
    rows="3"
    style="resize: none; overflow-y: hidden"
    @input="handleInput"
  ></textarea>
</template>
