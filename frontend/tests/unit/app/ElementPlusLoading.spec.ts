import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'

import ElementPlusProbe from '../../fixtures/ElementPlusProbe.vue'

describe('Element Plus loading', () => {
  it('auto-imports a used component without global registration', () => {
    const wrapper = mount(ElementPlusProbe)

    expect(wrapper.get('button.el-button').text()).toBe('按需组件')
  })
})
