<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref } from 'vue'

export interface ConfirmActionOptions {
  title: string
  message: string
  confirmLabel: string
  tone?: 'primary' | 'danger'
}

const visible = ref(false)
const options = ref<ConfirmActionOptions>({
  title: '',
  message: '',
  confirmLabel: '确认',
  tone: 'primary',
})
const cancelButton = ref<HTMLButtonElement | null>(null)
let pendingResolve: ((confirmed: boolean) => void) | null = null

const settle = (confirmed: boolean) => {
  if (!pendingResolve) return
  const resolve = pendingResolve
  pendingResolve = null
  visible.value = false
  resolve(confirmed)
}

const request = (nextOptions: ConfirmActionOptions): Promise<boolean> => {
  settle(false)
  options.value = { tone: 'primary', ...nextOptions }
  visible.value = true
  void nextTick(() => cancelButton.value?.focus())
  return new Promise<boolean>((resolve) => {
    pendingResolve = resolve
  })
}

const handleKeydown = (event: KeyboardEvent) => {
  if (event.key !== 'Escape') return
  event.preventDefault()
  settle(false)
}

onBeforeUnmount(() => settle(false))

defineExpose({ request })
</script>

<template>
  <dialog
    v-if="visible"
    open
    role="dialog"
    aria-modal="true"
    aria-labelledby="confirm-action-title"
    class="confirm-action-dialog"
    @keydown="handleKeydown"
    @click.self="settle(false)"
  >
    <div class="confirm-action-dialog__panel">
      <p class="confirm-action-dialog__eyebrow">操作确认</p>
      <h2 id="confirm-action-title">{{ options.title }}</h2>
      <p class="confirm-action-dialog__message">{{ options.message }}</p>
      <div class="confirm-action-dialog__actions">
        <button ref="cancelButton" data-cancel-action type="button" @click="settle(false)">
          取消
        </button>
        <button
          data-confirm-action
          type="button"
          :class="options.tone"
          @click="settle(true)"
        >
          {{ options.confirmLabel }}
        </button>
      </div>
    </div>
  </dialog>
</template>

<style scoped lang="scss">
.confirm-action-dialog {
  position: fixed;
  z-index: 1000;
  inset: 0;
  display: grid;
  width: 100%;
  max-width: none;
  height: 100%;
  max-height: none;
  margin: 0;
  padding: 24px;
  place-items: center;
  border: 0;
  background: rgba(6, 25, 51, 0.54);
}

.confirm-action-dialog__panel {
  width: min(440px, 100%);
  padding: 28px;
  border: 1px solid rgba(19, 72, 137, 0.15);
  border-radius: 18px;
  background: #fff;
  box-shadow: 0 24px 70px rgba(6, 31, 66, 0.24);
}

.confirm-action-dialog__eyebrow {
  margin: 0 0 8px;
  color: var(--zx-blue-600);
  font-size: 12px;
  font-weight: 800;
}

h2 {
  margin: 0;
  color: var(--zx-navy-900);
  font-size: 22px;
}

.confirm-action-dialog__message {
  margin: 14px 0 0;
  color: var(--zx-ink-600);
  line-height: 1.7;
}

.confirm-action-dialog__actions {
  display: flex;
  gap: 10px;
  justify-content: flex-end;
  margin-top: 24px;
}

button {
  min-width: 88px;
  padding: 10px 16px;
  border: 1px solid var(--zx-border);
  border-radius: 9px;
  color: var(--zx-ink-900);
  background: #fff;
  font-weight: 700;
}

button.primary {
  color: #fff;
  border-color: var(--zx-blue-600);
  background: var(--zx-blue-600);
}

button.danger {
  color: #fff;
  border-color: var(--zx-danger);
  background: var(--zx-danger);
}

button:focus-visible {
  outline: 3px solid rgba(40, 120, 255, 0.32);
  outline-offset: 2px;
}

@media (prefers-reduced-motion: no-preference) {
  .confirm-action-dialog__panel {
    animation: confirm-dialog-in 160ms ease-out;
  }
}

@keyframes confirm-dialog-in {
  from { opacity: 0; transform: translateY(8px) scale(.98); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
</style>
