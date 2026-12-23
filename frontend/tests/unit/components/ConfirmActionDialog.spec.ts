import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import ConfirmActionDialog from '@/components/common/ConfirmActionDialog.vue'

type ConfirmOptions = {
  title: string
  message: string
  confirmLabel: string
  tone?: 'primary' | 'danger'
}

type DialogExposed = {
  request: (options: ConfirmOptions) => Promise<boolean>
}

const request = (
  wrapper: ReturnType<typeof mount>,
  options: ConfirmOptions = {
    title: '发布课程',
    message: '发布后用户端将展示该课程。',
    confirmLabel: '确认发布',
  },
) => (wrapper.vm as unknown as DialogExposed).request(options)

describe('ConfirmActionDialog', () => {
  it('shows the requested content and resolves true once after confirmation', async () => {
    const wrapper = mount(ConfirmActionDialog, { attachTo: document.body })
    const result = request(wrapper)
    await flushPromises()

    expect(wrapper.get('[role="dialog"]').attributes('open')).toBeDefined()
    expect(wrapper.text()).toContain('发布课程')
    expect(wrapper.text()).toContain('发布后用户端将展示该课程。')
    expect(wrapper.get('[data-confirm-action]').text()).toBe('确认发布')
    expect(document.activeElement).toBe(wrapper.get('[data-cancel-action]').element)

    await wrapper.get('[data-confirm-action]').trigger('click')
    await expect(result).resolves.toBe(true)
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('resolves false from the cancel button, Escape, and backdrop', async () => {
    const wrapper = mount(ConfirmActionDialog)

    const cancelResult = request(wrapper)
    await flushPromises()
    await wrapper.get('[data-cancel-action]').trigger('click')
    await expect(cancelResult).resolves.toBe(false)

    const escapeResult = request(wrapper)
    await flushPromises()
    await wrapper.get('[role="dialog"]').trigger('keydown', { key: 'Escape' })
    await expect(escapeResult).resolves.toBe(false)

    const backdropResult = request(wrapper)
    await flushPromises()
    await wrapper.get('[role="dialog"]').trigger('click')
    await expect(backdropResult).resolves.toBe(false)
  })

  it('can reopen with new content after a settled request', async () => {
    const wrapper = mount(ConfirmActionDialog)

    const firstResult = request(wrapper)
    await flushPromises()
    await wrapper.get('[data-confirm-action]').trigger('click')
    await expect(firstResult).resolves.toBe(true)

    const secondResult = request(wrapper, {
      title: '删除章节',
      message: '删除后无法恢复。',
      confirmLabel: '确认删除',
      tone: 'danger',
    })
    await flushPromises()
    expect(wrapper.text()).toContain('删除章节')
    expect(wrapper.get('[data-confirm-action]').classes()).toContain('danger')
    await wrapper.get('[data-cancel-action]').trigger('click')
    await expect(secondResult).resolves.toBe(false)
  })
})
