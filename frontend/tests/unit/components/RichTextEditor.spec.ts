import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, ref } from 'vue'
import type { Editor } from '@tiptap/vue-3'

import RichTextContent from '@/components/editor/RichTextContent.vue'
import RichTextEditor from '@/components/editor/RichTextEditor.vue'
import type { ImageUploadAdapter } from '@/services/imageUploadService'

const selectFile = async (wrapper: ReturnType<typeof mount>, file: File) => {
  const input = wrapper.get('[data-image-input]')
  Object.defineProperty(input.element, 'files', { configurable: true, value: [file] })
  await input.trigger('change')
  await flushPromises()
}

describe('RichTextEditor', () => {
  it('disables suggestions in the editable area and toolbar inputs', async () => {
    const wrapper = mount(RichTextEditor, { props: { modelValue: '<p>正文</p>' } })
    await flushPromises()

    for (const selector of ['.ProseMirror', '[data-link-url]', '[data-table-rows]', '[data-table-cols]']) {
      const field = wrapper.get(selector)
      expect(field.attributes('autocorrect')).toBe('off')
      expect(field.attributes('autocapitalize')).toBe('off')
      expect(field.attributes('spellcheck')).toBe('false')
    }
    expect(wrapper.get('[data-link-url]').attributes('autocomplete')).toBe('off')
    expect(wrapper.get('[data-table-rows]').attributes('placeholder')).toBe('行数')
    expect(wrapper.get('[data-table-cols]').attributes('placeholder')).toBe('列数')
  })

  it('normalizes Word HTML when pasted into the editor', async () => {
    const wrapper = mount(RichTextEditor, { props: { modelValue: '<p>已有正文</p>' } })
    await flushPromises()
    const event = new Event('paste', { bubbles: true, cancelable: true })
    Object.defineProperty(event, 'clipboardData', {
      value: {
        getData: (type: string) => {
          if (type === 'text/html') {
            return '<p class="MsoNormal" style="mso-padding-alt:0"><b>Word 加粗</b><script>evil()</script></p>'
          }
          return type === 'text/plain' ? 'Word 加粗' : ''
        },
      },
    })

    wrapper.get('.ProseMirror').element.dispatchEvent(event)
    await flushPromises()

    const html = String(wrapper.emitted('update:modelValue')?.flat().at(-1) ?? '')
    expect(event.defaultPrevented).toBe(true)
    expect(html).toContain('<strong>Word 加粗</strong>')
    expect(html).not.toMatch(/Mso|mso-|script/i)
  })

  it('shows font and size controls and preserves styled content', async () => {
    const wrapper = mount(RichTextEditor, {
      props: { modelValue: '<p><span style="font-family: Arial; font-size: 18px">正文</span></p>' },
    })
    await flushPromises()
    expect(wrapper.find('[data-font-family]').exists()).toBe(true)
    expect(wrapper.find('[data-font-size]').exists()).toBe(true)
    expect(wrapper.get('.ProseMirror').html()).toContain('font-family')
    expect(wrapper.get('.ProseMirror').html()).toContain('font-size')
  })

  it('applies selected font and size to text and emits the styled HTML', async () => {
    const wrapper = mount(RichTextEditor, { props: { modelValue: '<p>正文内容</p>' } })
    await flushPromises()
    const editor = (wrapper.vm as unknown as { editor: Editor }).editor
    editor.commands.setTextSelection({ from: 1, to: 3 })
    await wrapper.get('[data-font-family]').setValue('Arial')
    editor.commands.setTextSelection({ from: 1, to: 3 })
    await wrapper.get('[data-font-size]').setValue('18px')
    const html = String(wrapper.emitted('update:modelValue')?.flat().at(-1) ?? '')
    expect(html).toContain('font-family: Arial')
    expect(html).toContain('font-size: 18px')
    expect(html).toContain('正文')
  })

  it('uploads multiple images in order before inserting them together', async () => {
    const adapter: ImageUploadAdapter = {
      upload: vi.fn()
        .mockResolvedValueOnce('/api/files/550e8400-e29b-41d4-a716-446655440001')
        .mockResolvedValueOnce('/api/files/550e8400-e29b-41d4-a716-446655440002'),
    }
    const wrapper = mount(RichTextEditor, { props: { modelValue: '<p>正文</p>', uploadAdapter: adapter } })
    await flushPromises()
    await wrapper.get('[data-open-image-dialog]').trigger('click')
    const input = wrapper.get('[data-image-input]')
    Object.defineProperty(input.element, 'files', {
      configurable: true,
      value: [new File(['a'], 'a.png', { type: 'image/png' }), new File(['b'], 'b.png', { type: 'image/png' })],
    })
    await input.trigger('change')
    await wrapper.get('[data-upload-images]').trigger('click')
    await flushPromises()
    expect(adapter.upload).toHaveBeenCalledTimes(2)
    await wrapper.get('[data-insert-images]').trigger('click')
    const html = String(wrapper.emitted('update:modelValue')?.flat().at(-1) ?? '')
    expect(html).toContain('446655440001')
    expect(html).toContain('446655440002')
  })

  it('uploads a selected image only after confirmation, then inserts it', async () => {
    const adapter: ImageUploadAdapter = {
      upload: vi.fn().mockResolvedValue('/api/files/550e8400-e29b-41d4-a716-446655440001'),
    }
    const wrapper = mount(RichTextEditor, {
      props: {
        modelValue: '<p>课程正文</p>',
        uploadAdapter: adapter,
        imagePolicy: 'api',
      },
    })
    await flushPromises()

    await wrapper.get('[data-open-image-dialog]').trigger('click')
    await selectFile(
      wrapper,
      new File([new Uint8Array([1])], 'lesson.png', { type: 'image/png' }),
    )
    expect(wrapper.text()).toContain('lesson.png')
    expect(adapter.upload).not.toHaveBeenCalled()
    await wrapper.get('[data-upload-images]').trigger('click')
    await flushPromises()
    expect(adapter.upload).toHaveBeenCalledTimes(1)
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    await wrapper.get('[data-insert-images]').trigger('click')

    const updates = wrapper.emitted('update:modelValue')?.flat() ?? []
    expect(updates.at(-1)).toContain('/api/files/550e8400-e29b-41d4-a716-446655440001')
    expect(wrapper.text()).not.toContain('上传失败')
  })

  it('keeps existing content visible when image upload fails', async () => {
    const adapter: ImageUploadAdapter = {
      upload: vi.fn().mockRejectedValue(new Error('图片上传失败，请重试')),
    }
    const wrapper = mount(RichTextEditor, {
      props: { modelValue: '<p>不能丢失的正文</p>', uploadAdapter: adapter },
    })
    await flushPromises()

    await wrapper.get('[data-open-image-dialog]').trigger('click')
    await selectFile(
      wrapper,
      new File([new Uint8Array([1])], 'lesson.png', { type: 'image/png' }),
    )
    await wrapper.get('[data-upload-images]').trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('不能丢失的正文')
    expect(wrapper.text()).toContain('图片上传失败，请重试')
  })

  it('cancels image selection without changing the document', async () => {
    const adapter: ImageUploadAdapter = { upload: vi.fn() }
    const wrapper = mount(RichTextEditor, { props: { modelValue: '<p>正文</p>', uploadAdapter: adapter } })
    await flushPromises()
    await wrapper.get('[data-open-image-dialog]').trigger('click')
    await selectFile(wrapper, new File(['image'], 'draft.png', { type: 'image/png' }))
    await wrapper.get('[data-cancel-image-dialog]').trigger('click')
    expect(wrapper.find('[data-image-dialog]').exists()).toBe(false)
    expect(adapter.upload).not.toHaveBeenCalled()
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
  })

  it('inserts a table and expands the selected table by row and column', async () => {
    const wrapper = mount(RichTextEditor, { props: { modelValue: '<p>正文</p>' } })
    await flushPromises()

    await wrapper.get('[data-table-rows]').setValue('2')
    await wrapper.get('[data-table-cols]').setValue('2')
    await wrapper.get('[data-insert-table]').trigger('click')
    await wrapper.get('[data-add-row]').trigger('click')
    await wrapper.get('[data-add-column]').trigger('click')
    await flushPromises()

    const html = String(wrapper.emitted('update:modelValue')?.flat().at(-1) ?? '')
    expect(html.match(/<tr/g)).toHaveLength(3)
    expect(html.match(/<td/g)).toHaveLength(9)
  })

  it('preserves the active table selection when used with v-model', async () => {
    const host = defineComponent({
      components: { RichTextEditor },
      setup: () => ({ content: ref('<p>正文</p>') }),
      template: '<RichTextEditor v-model="content" />',
    })
    const wrapper = mount(host)
    await flushPromises()

    await wrapper.get('[data-insert-table]').trigger('click')
    await flushPromises()

    expect(wrapper.get('[data-add-row]').attributes('disabled')).toBeUndefined()
    expect(wrapper.get('[data-add-column]').attributes('disabled')).toBeUndefined()
  })

  it('offers link controls and keeps API-compatible remote images', async () => {
    const wrapper = mount(RichTextEditor, {
      props: {
        modelValue: '<p><a href="https://example.com/lesson">课程链接</a></p><img src="https://cdn.example.com/remote.png">',
      },
    })
    await flushPromises()

    expect(wrapper.find('[data-link-url]').exists()).toBe(true)
    expect(wrapper.find('[data-set-link]').exists()).toBe(true)
    expect(wrapper.html()).toContain('课程链接')
    expect(wrapper.html()).toContain('remote.png')
  })

  it('sanitizes read-only rich text before rendering', () => {
    const wrapper = mount(RichTextContent, {
      props: { html: '<p>安全正文</p><img src=x onerror="evil()"><script>evil()</script>' },
    })

    expect(wrapper.text()).toContain('安全正文')
    expect(wrapper.html()).not.toMatch(/onerror|script/i)
  })

  it('renders saved font and size styles in read-only course content', () => {
    const wrapper = mount(RichTextContent, {
      props: { html: '<p><span style="font-family: Arial; font-size: 18px">课程正文</span></p>' },
    })
    expect(wrapper.html()).toContain('font-family: Arial')
    expect(wrapper.html()).toContain('font-size: 18px')
  })
})
