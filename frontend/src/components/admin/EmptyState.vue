<script setup lang="ts">
defineProps<{
  title: string
  description?: string
  actionLabel?: string
  to?: string
  compact?: boolean
}>()
</script>

<template>
  <div class="empty-state" :class="{ 'is-compact': compact }" data-empty-state>
    <p>{{ title }}</p>
    <small v-if="description">{{ description }}</small>
    <RouterLink v-if="actionLabel && to" :to="to">{{ actionLabel }}</RouterLink>
  </div>
</template>

<style scoped lang="scss">
.empty-state {
  display: grid;
  justify-items: center;
  padding: 40px 24px;
  border: 1px dashed #cdd8e6;
  border-radius: 14px;
  color: #718097;
  text-align: center;
  background: #fff;
}

.empty-state.is-compact {
  border: 0;
  border-radius: 0;
}

p {
  margin: 0;
  color: #344963;
  font-weight: 700;
}

small {
  max-width: 420px;
  margin-top: 7px;
  line-height: 1.6;
}

a {
  margin-top: 14px;
  padding: 8px 13px;
  border-radius: 8px;
  color: #fff;
  background: #2878ff;
  font-size: 12px;
  font-weight: 800;
}

a:focus-visible {
  outline: 3px solid rgba(40, 120, 255, 0.25);
  outline-offset: 2px;
}
</style>
