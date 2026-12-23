<script setup lang="ts">
withDefaults(
  defineProps<{
    label: string
    tone?: 'neutral' | 'info' | 'success' | 'warning' | 'danger'
  }>(),
  { tone: 'neutral' },
)
</script>

<template>
  <span class="status-tag" :data-tone="tone">{{ label }}</span>
</template>

<style scoped lang="scss">
.status-tag {
  display: inline-flex;
  align-items: center;
  min-height: 26px;
  padding: 4px 9px;
  border-radius: 999px;
  color: #58687d;
  background: #eef2f6;
  font-size: 11px;
  font-weight: 800;
  white-space: nowrap;
}

.status-tag[data-tone='info'] { color: #1d5da9; background: #e7f1ff; }
.status-tag[data-tone='success'] { color: #126a48; background: #e5f6ee; }
.status-tag[data-tone='warning'] { color: #8a5616; background: #fff3df; }
.status-tag[data-tone='danger'] { color: #a33c3c; background: #ffebeb; }
</style>
