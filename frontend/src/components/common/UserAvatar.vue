<script setup lang="ts">
import { computed, ref } from 'vue'

const props = withDefaults(
  defineProps<{ avatar?: string; label: string; size?: 'small' | 'medium' | 'large' }>(),
  { avatar: '', size: 'medium' },
)

const themeClass = computed(() => {
  if (props.avatar === 'avatar-gold') return 'user-avatar--gold'
  if (props.avatar === 'avatar-blue') return 'user-avatar--blue'
  return 'user-avatar--navy'
})

const failedAvatar = ref('')
const imageUrl = computed(() =>
  props.avatar && !['avatar-gold', 'avatar-blue', 'avatar-navy'].includes(props.avatar) && failedAvatar.value !== props.avatar
    ? props.avatar
    : '',
)

const handleImageError = () => {
  failedAvatar.value = props.avatar
}
</script>

<template>
  <span
    class="user-avatar"
    :class="[themeClass, `user-avatar--${size}`]"
    :data-avatar="avatar"
    data-user-avatar
    aria-hidden="true"
  >
    <img v-if="imageUrl" :src="imageUrl" alt="" @error="handleImageError" />
    <template v-else>{{ label.slice(0, 1) || '学' }}</template>
  </span>
</template>

<style scoped lang="scss">
.user-avatar { display: inline-grid; flex: none; place-items: center; overflow: hidden; border-radius: 34%; color: #fff; font-family: var(--zx-font-display); font-weight: 800; box-shadow: inset 0 0 0 1px rgba(255,255,255,.18); }
.user-avatar img { display: block; width: 100%; height: 100%; object-fit: cover; }
.user-avatar--small { width: 28px; height: 28px; border-radius: 50%; font-size: 12px; }
.user-avatar--medium { width: 44px; height: 44px; font-size: 17px; }
.user-avatar--large { width: 52px; height: 52px; font-size: 20px; }
.user-avatar--navy { background: linear-gradient(135deg, var(--zx-blue-500), var(--zx-navy-900)); }
.user-avatar--blue { background: linear-gradient(135deg, #4ba8ff, #1658bd); }
.user-avatar--gold { color: var(--zx-navy-950); background: linear-gradient(135deg, #ffe39a, var(--zx-gold-500)); }
</style>
