<script setup lang="ts">
withDefaults(
  defineProps<{
    compact?: boolean
  }>(),
  { compact: false },
)
</script>

<template>
  <RouterLink class="app-logo" to="/" aria-label="知序课堂首页">
    <span class="app-logo__mark" aria-hidden="true">
      <i></i>
      <strong>序</strong>
    </span>
    <span v-if="!compact" class="app-logo__wordmark">
      <strong>知序课堂</strong>
      <small>ZHIXU CLASSROOM</small>
    </span>
  </RouterLink>
</template>

<style scoped lang="scss">
.app-logo {
  display: inline-flex;
  justify-self: start;
  gap: 11px;
  align-items: center;
  min-width: max-content;
  width: max-content;
}

.app-logo__mark {
  position: relative;
  display: grid;
  width: 43px;
  height: 43px;
  place-items: center;
  overflow: hidden;
  border: 1px solid rgba(232, 185, 79, 0.66);
  border-radius: 15px 15px 15px 5px;
  color: var(--zx-gold-500);
  font-family: var(--zx-font-display);
  font-size: 21px;
}

.app-logo__mark i {
  position: absolute;
  right: -10px;
  bottom: -12px;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: rgba(47, 125, 244, 0.32);
}

.app-logo__mark strong {
  position: relative;
}

.app-logo__wordmark > * {
  display: block;
}

.app-logo__wordmark > strong {
  color: #fff;
  font-family: var(--zx-font-display);
  font-size: 19px;
  letter-spacing: 0.08em;
}

.app-logo__wordmark small {
  margin-top: 2px;
  color: #92a8c5;
  font-size: 8px;
  letter-spacing: 0.15em;
}
</style>
