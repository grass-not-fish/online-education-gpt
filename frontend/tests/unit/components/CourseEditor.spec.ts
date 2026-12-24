import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'

import CourseEditor from '@/components/course/CourseEditor.vue'
import { adminImageUploadAdapter } from '@/services/imageUploadService'
import type { Course } from '@/types/course'

const draftCourse: Course = {
  id: 'course-draft',
  type: 'article',
  title: '结构化写作课',
  cover: '/img/writing.jpg',
  summary: '用结构化方法写出清晰内容。',
  description: '<p>详细介绍</p>',
  instructor: '顾知',
  originalPrice: 19900,
  salePrice: 9900,
  status: 'draft',
  enrollmentCount: 0,
  createdAt: '2026-11-05T00:00:00.000Z',
  chapters: [],
}

const mountEditor = (course?: Course) => mount(CourseEditor, {
  props: course ? { course } : {},
  global: {
    stubs: {
      RichTextEditor: {
        props: ['modelValue'],
        emits: ['update:modelValue'],
        template: '<textarea data-rich-text :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />',
      },
      RichTextContent: { props: ['html'], template: '<div data-rich-text-readonly>{{ html }}</div>' },
      RouterLink: { template: '<a><slot /></a>' },
    },
  },
})

describe('CourseEditor', () => {
  afterEach(() => vi.restoreAllMocks())

  it('uses the cover preview as the file picker and replaces it after upload', async () => {
    const upload = vi.spyOn(adminImageUploadAdapter, 'upload').mockResolvedValue('/api/files/new-cover')
    const wrapper = mountEditor()
    const picker = wrapper.get('[data-cover-picker]')
    const input = wrapper.get('#course-cover')

    expect(picker.element.tagName).toBe('LABEL')
    expect(picker.text()).toContain('点击选择封面')
    expect(picker.find('img').exists()).toBe(false)
    expect(picker.find('#course-cover').exists()).toBe(true)

    Object.defineProperty(input.element, 'files', {
      configurable: true,
      value: [new File(['image'], 'cover.png', { type: 'image/png' })],
    })
    await input.trigger('change')
    await flushPromises()

    expect(upload).toHaveBeenCalledOnce()
    expect(picker.get('img').attributes('src')).toBe('/api/files/new-cover')
    expect(picker.text()).toContain('点击更换封面')
    wrapper.unmount()
  })

  it('shows an existing cover inside the clickable picker', () => {
    const wrapper = mountEditor(draftCourse)
    const picker = wrapper.get('[data-cover-picker]')

    expect(picker.element.tagName).toBe('LABEL')
    expect(picker.get('img').attributes('src')).toBe('/img/writing.jpg')
    expect(picker.find('#course-cover').exists()).toBe(true)
    expect(picker.text()).toContain('点击更换封面')
    wrapper.unmount()
  })

  it('offers only video and audio for a new course', () => {
    const wrapper = mountEditor()
    expect(wrapper.findAll('#course-type option').map((option) => option.attributes('value'))).toEqual([
      'video',
      'audio',
    ])
    wrapper.unmount()
  })

  it('disables browser suggestions while preserving input constraints', () => {
    const wrapper = mountEditor()

    expect(wrapper.get('form').attributes('autocomplete')).toBe('off')
    for (const selector of ['#course-title', '#course-instructor', '#course-original-price', '#course-summary']) {
      const field = wrapper.get(selector)
      expect(field.attributes('autocomplete')).toBe('off')
      expect(field.attributes('autocorrect')).toBe('off')
      expect(field.attributes('autocapitalize')).toBe('off')
      expect(field.attributes('spellcheck')).toBe('false')
    }
    expect(wrapper.get('#course-title').attributes('required')).toBeDefined()
    expect(wrapper.get('#course-original-price').attributes('inputmode')).toBe('decimal')
    expect(wrapper.get('#course-title').attributes('placeholder')).toBe('例如：TypeScript 系统入门')
    expect(wrapper.get('#course-instructor').attributes('placeholder')).toBe('请输入讲师姓名')
    expect(wrapper.get('#course-original-price').attributes('placeholder')).toBe('例如：299.00')
    expect(wrapper.get('#course-sale-price').attributes('placeholder')).toBe('例如：199.00')
    expect(wrapper.get('#course-summary').attributes('placeholder')).toBe('用一句话介绍课程价值（可选）')
    expect(wrapper.get('#course-summary').attributes('required')).toBeUndefined()
    expect(wrapper.get('#course-cover').attributes('type')).toBe('file')
  })

  it('uses decimal text inputs, filters invalid characters, and emits integer cents', async () => {
    const wrapper = mountEditor()
    const originalPrice = wrapper.get('#course-original-price')
    const salePrice = wrapper.get('#course-sale-price')

    expect(originalPrice.attributes('type')).toBe('text')
    expect(originalPrice.attributes('inputmode')).toBe('decimal')
    await originalPrice.setValue('12a.345.6')
    await salePrice.setValue('9.9x')
    expect((originalPrice.element as HTMLInputElement).value).toBe('12.34')

    await wrapper.get('#course-title').setValue('新课程')
    await wrapper.get('#course-instructor').setValue('新讲师')
    await wrapper.get('#course-summary').setValue('课程简介')
    await wrapper.get('[data-rich-text]').setValue('<p>课程介绍</p>')
    await wrapper.get('form').trigger('submit')

    expect(wrapper.emitted('submit')?.[0]?.[0]).toMatchObject({
      originalPrice: 1234,
      salePrice: 990,
    })
  })

  it('submits zero yuan for both course prices', async () => {
    const wrapper = mountEditor()
    await wrapper.get('#course-original-price').setValue('0')
    await wrapper.get('#course-sale-price').setValue('0')
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('submit')?.[0]?.[0]).toMatchObject({ originalPrice: 0, salePrice: 0 })
    wrapper.unmount()
  })

  it('allows an empty introduction and details while marking required fields', async () => {
    const wrapper = mountEditor()
    await wrapper.get('form').trigger('submit')
    expect(wrapper.emitted('submit')?.[0]?.[0]).toMatchObject({ summary: '', description: '' })
    expect(wrapper.get('label[for="course-title"]').classes()).toContain('required-field-label')
    expect(wrapper.get('label[for="course-summary"]').classes()).not.toContain('required-field-label')
  })

  it('lets a draft edit every basic field and exposes the recommended title length', () => {
    const wrapper = mountEditor(draftCourse)

    expect(wrapper.get('#course-title').attributes('disabled')).toBeUndefined()
    expect(wrapper.get('#course-type').attributes('disabled')).toBeUndefined()
    expect(wrapper.get('#course-original-price').attributes('disabled')).toBeUndefined()
    expect(wrapper.get('#course-title').attributes('maxlength')).toBe('40')
    expect(wrapper.text()).toContain('建议不超过 40 字')
  })

  it('locks name, type and prices for a downlisted course while keeping instructor and content editable', () => {
    const wrapper = mountEditor({ ...draftCourse, status: 'downlisted' })

    expect(wrapper.get('#course-title').attributes('disabled')).toBeDefined()
    expect(wrapper.get('#course-type').attributes('disabled')).toBeDefined()
    expect(wrapper.get('#course-original-price').attributes('disabled')).toBeDefined()
    expect(wrapper.get('#course-instructor').attributes('disabled')).toBeUndefined()
    expect(wrapper.get('#course-cover').attributes('disabled')).toBeUndefined()
    expect(wrapper.find('[data-rich-text]').exists()).toBe(true)
  })

  it('renders a published course as read-only', () => {
    const wrapper = mountEditor({ ...draftCourse, status: 'published' })

    expect(wrapper.get('#course-instructor').attributes('disabled')).toBeDefined()
    expect(wrapper.find('[data-rich-text-readonly]').exists()).toBe(true)
    expect(wrapper.find('button[type="submit"]').exists()).toBe(false)
  })
})
