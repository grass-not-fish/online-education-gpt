import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import AutoResizeTextarea from '@/components/common/AutoResizeTextarea.vue'

describe('AutoResizeTextarea', () => {
  it('grows to its content height and cannot be manually resized', async () => {
    const wrapper = mount(AutoResizeTextarea, { props: { modelValue: '课程简介' } })
    const textarea = wrapper.get('textarea')
    Object.defineProperty(textarea.element, 'scrollHeight', { configurable: true, value: 136 })

    await textarea.setValue('更长的课程简介')

    expect((textarea.element as HTMLTextAreaElement).style.height).toBe('136px')
    expect(wrapper.find('textarea').attributes('style')).toContain('resize: none')
  })
})
