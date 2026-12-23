<script setup lang="ts">
import Image from '@tiptap/extension-image'
import { TableKit } from '@tiptap/extension-table'
import StarterKit from '@tiptap/starter-kit'
import { EditorContent, useEditor } from '@tiptap/vue-3'
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'

import { FontStyle } from './fontStyle'

import {
  adminImageUploadAdapter,
  type ImageUploadAdapter,
} from '@/services/imageUploadService'
import { validateImage } from '@/services/imageUploadService'
import {
  normalizePastedRichText,
  RICH_TEXT_FONTS,
  RICH_TEXT_SIZES,
  sanitizeRichText,
  type RichTextImagePolicy,
} from '@/utils/richText'

const props = withDefaults(
  defineProps<{
    modelValue: string
    uploadAdapter?: ImageUploadAdapter
    imagePolicy?: RichTextImagePolicy
  }>(),
  { uploadAdapter: () => adminImageUploadAdapter, imagePolicy: 'api' },
)
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const errorMessage = ref('')
const tableRows = ref(2)
const tableColumns = ref(2)
const linkUrl = ref('')
const fontLabels: Record<(typeof RICH_TEXT_FONTS)[number], string> = {
  Arial: 'Arial', Georgia: 'Georgia', SimSun: '宋体', SimHei: '黑体', 'Microsoft YaHei': '微软雅黑',
}
const imageInput = ref<HTMLInputElement | null>(null)
const imageDialogOpen = ref(false)
const imageDialogClose = ref<HTMLButtonElement | null>(null)
const imageDialogTrigger = ref<HTMLButtonElement | null>(null)
type ImageEntry = { file: File; preview: string; source: string; error: string; status: 'ready' | 'uploading' | 'uploaded' | 'failed' }
const imageEntries = ref<ImageEntry[]>([])
const uploadingImages = ref(false)
const imageDialogError = ref('')
const transactionVersion = ref(0)
const inputSuggestionAttributes = {
  autocomplete: 'off',
  autocorrect: 'off',
  autocapitalize: 'off',
  spellcheck: 'false',
} as const
const initialContent = sanitizeRichText(props.modelValue, props.imagePolicy)
let lastEmittedHtml = initialContent

const editor = useEditor({
  content: initialContent,
  editorProps: {
    attributes: {
      autocomplete: 'off',
      autocorrect: 'off',
      autocapitalize: 'off',
      spellcheck: 'false',
    },
  },
  extensions: [
    StarterKit,
    FontStyle,
    Image.configure({ allowBase64: false }),
    TableKit.configure({ table: { resizable: true } }),
  ],
  onUpdate: ({ editor: currentEditor }) => {
    const safeHtml = sanitizeRichText(currentEditor.getHTML(), props.imagePolicy)
    lastEmittedHtml = safeHtml
    emit('update:modelValue', safeHtml)
  },
  onTransaction: () => {
    transactionVersion.value += 1
  },
})

watch(
  () => props.modelValue,
  (value) => {
    if (!editor.value) return
    const safeValue = sanitizeRichText(value, props.imagePolicy)
    if (safeValue === lastEmittedHtml) return
    if (safeValue !== editor.value.getHTML()) {
      editor.value.commands.setContent(safeValue, { emitUpdate: false })
    }
  },
)

const revokeImagePreviews = () => imageEntries.value.forEach(({ preview }) => {
  if (preview) URL.revokeObjectURL(preview)
})
onBeforeUnmount(() => {
  revokeImagePreviews()
  editor.value?.destroy()
})

const run = (command: () => boolean) => {
  errorMessage.value = ''
  command()
}

const setFontStyle = (attribute: 'fontFamily' | 'fontSize', value: string) => {
  if (!editor.value) return
  const current = editor.value.getAttributes('fontStyle') as { fontFamily?: string; fontSize?: string }
  const updated = { ...current, [attribute]: value || null }
  if (!updated.fontFamily && !updated.fontSize) {
    run(() => editor.value?.chain().focus().unsetMark('fontStyle').run() ?? false)
  } else {
    run(() => editor.value?.chain().focus().setMark('fontStyle', updated).run() ?? false)
  }
}

const openImageDialog = async () => {
  imageDialogError.value = ''
  imageDialogOpen.value = true
  await nextTick()
  imageDialogClose.value?.focus()
}

const closeImageDialog = () => {
  if (uploadingImages.value) return
  imageDialogOpen.value = false
  imageDialogError.value = ''
  revokeImagePreviews()
  imageEntries.value = []
  if (imageInput.value) imageInput.value.value = ''
  nextTick(() => imageDialogTrigger.value?.focus())
}

const addImageFiles = (files: FileList | File[]) => {
  if (uploadingImages.value) return
  imageDialogError.value = ''
  for (const file of Array.from(files)) {
    try {
      validateImage(file)
      imageEntries.value.push({
        file,
        preview: URL.createObjectURL?.(file) ?? '',
        source: '',
        error: '',
        status: 'ready',
      })
    } catch (error) {
      imageDialogError.value = error instanceof Error ? error.message : '图片格式不支持'
    }
  }
}

const handleImageSelection = (event: Event) => {
  const input = event.target as HTMLInputElement
  if (input.files) addImageFiles(input.files)
  input.value = ''
}

const handleImageDrop = (event: DragEvent) => {
  event.preventDefault()
  if (event.dataTransfer?.files) addImageFiles(event.dataTransfer.files)
}

const uploadImages = async () => {
  if (uploadingImages.value || !imageEntries.value.some(({ status }) => status !== 'uploaded')) return
  uploadingImages.value = true
  imageDialogError.value = ''
  for (const entry of imageEntries.value) {
    if (entry.status === 'uploaded') continue
    entry.status = 'uploading'
    try {
      entry.source = await props.uploadAdapter.upload(entry.file)
      entry.status = 'uploaded'
      entry.error = ''
    } catch (error) {
      entry.status = 'failed'
      entry.error = error instanceof Error ? error.message : '图片上传失败，请重试'
      imageDialogError.value = entry.error
    }
  }
  uploadingImages.value = false
}

const insertImages = () => {
  if (!editor.value || !imageEntries.value.length || imageEntries.value.some(({ status }) => status !== 'uploaded')) return
  const images = imageEntries.value.map(({ file, source }) => ({ type: 'image', attrs: { src: source, alt: file.name } }))
  editor.value.chain().focus().insertContent(images).run()
  closeImageDialog()
}

const setLink = () => {
  if (!editor.value) return
  const url = linkUrl.value.trim()
  if (!url) {
    run(() => editor.value?.chain().focus().unsetLink().run() ?? false)
    return
  }
  if (!/^https?:\/\//i.test(url)) {
    errorMessage.value = '链接地址必须以 http:// 或 https:// 开头'
    return
  }
  run(() => editor.value?.chain().focus().setLink({ href: url }).run() ?? false)
}

const insertTable = () => {
  if (!editor.value) return
  const rows = Math.min(20, Math.max(1, Math.trunc(tableRows.value)))
  const cols = Math.min(20, Math.max(1, Math.trunc(tableColumns.value)))
  tableRows.value = rows
  tableColumns.value = cols
  run(() => editor.value?.chain().focus().insertTable({ rows, cols, withHeaderRow: false }).run() ?? false)
}

const handlePaste = (event: ClipboardEvent) => {
  if (!editor.value || !event.clipboardData) return
  const html = event.clipboardData.getData('text/html')
  const plainText = event.clipboardData.getData('text/plain')
  if (!html && !plainText) return
  event.preventDefault()
  const content = normalizePastedRichText(html, plainText, props.imagePolicy)
  if (content) editor.value.chain().focus().insertContent(content).run()
}

const selectedTableSize = computed(() => {
  void transactionVersion.value
  const currentEditor = editor.value
  if (!currentEditor) return { rows: 0, columns: 0 }
  const { $from } = currentEditor.state.selection
  for (let depth = $from.depth; depth >= 0; depth -= 1) {
    const node = $from.node(depth)
    if (node.type.name === 'table') {
      return { rows: node.childCount, columns: node.firstChild?.childCount ?? 0 }
    }
  }
  return { rows: 0, columns: 0 }
})

const canAddRow = computed(() => {
  void transactionVersion.value
  return editor.value?.can().addRowAfter() ?? false
})

const canAddColumn = computed(() => {
  void transactionVersion.value
  return editor.value?.can().addColumnAfter() ?? false
})

const activeFontFamily = computed(() => {
  void transactionVersion.value
  return (editor.value?.getAttributes('fontStyle').fontFamily as string | undefined) ?? ''
})
const activeFontSize = computed(() => {
  void transactionVersion.value
  return (editor.value?.getAttributes('fontStyle').fontSize as string | undefined) ?? ''
})

const addRow = () => {
  if (!editor.value || selectedTableSize.value.rows >= 20) {
    errorMessage.value = '表格最多支持 20 行'
    return
  }
  run(() => editor.value?.chain().focus().addRowAfter().run() ?? false)
}

const addColumn = () => {
  if (!editor.value || selectedTableSize.value.columns >= 20) {
    errorMessage.value = '表格最多支持 20 列'
    return
  }
  run(() => editor.value?.chain().focus().addColumnAfter().run() ?? false)
}
</script>

<template>
  <div class="rich-text-editor">
    <div v-if="editor" class="rich-text-editor__toolbar" role="toolbar" aria-label="富文本工具栏">
      <div class="rich-text-editor__group">
        <button type="button" aria-label="撤销" :disabled="!editor.can().undo()" @click="run(() => editor!.chain().focus().undo().run())">↶</button>
        <button type="button" aria-label="重做" :disabled="!editor.can().redo()" @click="run(() => editor!.chain().focus().redo().run())">↷</button>
      </div>
      <div class="rich-text-editor__group">
        <button type="button" :aria-pressed="editor.isActive('heading', { level: 2 })" @click="run(() => editor!.chain().focus().toggleHeading({ level: 2 }).run())">标题</button>
        <label>字体
          <select data-font-family :value="activeFontFamily" aria-label="字体" @change="setFontStyle('fontFamily', ($event.target as HTMLSelectElement).value)">
            <option value="">默认</option>
            <option v-for="font in RICH_TEXT_FONTS" :key="font" :value="font">{{ fontLabels[font] }}</option>
          </select>
        </label>
        <label>字号
          <select data-font-size :value="activeFontSize" aria-label="字号" @change="setFontStyle('fontSize', ($event.target as HTMLSelectElement).value)">
            <option value="">默认</option>
            <option v-for="size in RICH_TEXT_SIZES" :key="size" :value="size">{{ size }}</option>
          </select>
        </label>
      </div>
      <div class="rich-text-editor__group">
        <button type="button" aria-label="加粗" :aria-pressed="editor.isActive('bold')" @click="run(() => editor!.chain().focus().toggleBold().run())"><strong>B</strong></button>
        <button type="button" aria-label="斜体" :aria-pressed="editor.isActive('italic')" @click="run(() => editor!.chain().focus().toggleItalic().run())"><em>I</em></button>
        <button type="button" :aria-pressed="editor.isActive('bulletList')" @click="run(() => editor!.chain().focus().toggleBulletList().run())">无序列表</button>
        <button type="button" :aria-pressed="editor.isActive('orderedList')" @click="run(() => editor!.chain().focus().toggleOrderedList().run())">有序列表</button>
      </div>
      <div class="rich-text-editor__group">
        <button ref="imageDialogTrigger" data-open-image-dialog type="button" @click="openImageDialog">▧ 图片</button>
        <label>链接 <input v-model="linkUrl" v-bind="inputSuggestionAttributes" data-link-url type="url" placeholder="https://" /></label>
        <button data-set-link type="button" :aria-pressed="editor.isActive('link')" @click="setLink">设置链接</button>
      </div>
      <div class="rich-text-editor__group">
        <label>行 <input v-model.number="tableRows" v-bind="inputSuggestionAttributes" data-table-rows type="number" min="1" max="20" placeholder="行数" /></label>
        <label>列 <input v-model.number="tableColumns" v-bind="inputSuggestionAttributes" data-table-cols type="number" min="1" max="20" placeholder="列数" /></label>
        <button data-insert-table type="button" @click="insertTable">插入表格</button>
        <button data-add-row type="button" :disabled="!canAddRow" @click="addRow">下方加行</button>
        <button data-add-column type="button" :disabled="!canAddColumn" @click="addColumn">右侧加列</button>
      </div>
    </div>
    <div @paste.capture="handlePaste">
      <EditorContent :editor="editor" />
    </div>
    <div class="rich-text-editor__status">正文编辑中 <span>支持 PNG / JPEG / WebP · 单张不超过 2 MB</span></div>
    <p v-if="errorMessage" class="rich-text-editor__error" role="alert">{{ errorMessage }}</p>
    <div v-if="imageDialogOpen" class="rich-text-editor__overlay">
      <div data-image-dialog class="rich-text-editor__dialog" role="dialog" aria-modal="true" aria-labelledby="image-dialog-title" @keydown.esc="closeImageDialog">
        <div class="rich-text-editor__dialog-heading">
          <h3 id="image-dialog-title">插入图片</h3>
          <button ref="imageDialogClose" type="button" :disabled="uploadingImages" aria-label="关闭图片上传" @click="closeImageDialog">×</button>
        </div>
        <div class="rich-text-editor__dialog-tab">本地上传</div>
        <div class="rich-text-editor__dropzone" @dragover.prevent @drop="handleImageDrop">
          <span class="rich-text-editor__upload-icon" aria-hidden="true">↑</span>
          <strong>拖拽图片到这里，或选择本地图片</strong>
          <small>可一次选择多张 · PNG、JPEG、WebP · 每张不超过 2 MB</small>
          <label class="rich-text-editor__choose">选择图片
            <input ref="imageInput" data-image-input type="file" accept="image/png,image/jpeg,image/webp" multiple :disabled="uploadingImages" @change="handleImageSelection" />
          </label>
        </div>
        <ul v-if="imageEntries.length" class="rich-text-editor__files">
          <li v-for="(entry, index) in imageEntries" :key="`${entry.file.name}-${index}`">
            <img v-if="entry.preview" :src="entry.preview" alt="" />
            <span><strong>{{ entry.file.name }}</strong><small>{{ Math.ceil(entry.file.size / 1024) }} KB</small></span>
            <b :class="{ 'is-failed': entry.status === 'failed' }">{{ entry.status === 'uploaded' ? '上传成功' : entry.status === 'uploading' ? '上传中…' : entry.status === 'failed' ? '上传失败' : '等待上传' }}</b>
          </li>
        </ul>
        <p v-if="imageDialogError" class="rich-text-editor__error" role="alert">{{ imageDialogError }}</p>
        <div class="rich-text-editor__dialog-actions">
          <span>{{ imageEntries.length ? `已选择 ${imageEntries.length} 张图片` : '尚未选择图片' }}</span>
          <div>
            <button data-cancel-image-dialog type="button" :disabled="uploadingImages" @click="closeImageDialog">取消</button>
            <button data-upload-images type="button" :disabled="uploadingImages || !imageEntries.some(({ status }) => status !== 'uploaded')" @click="uploadImages">{{ uploadingImages ? '上传中…' : imageEntries.some(({ status }) => status === 'failed') ? '重试上传' : '开始上传' }}</button>
            <button data-insert-images class="is-primary" type="button" :disabled="!imageEntries.length || imageEntries.some(({ status }) => status !== 'uploaded')" @click="insertImages">插入正文</button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.rich-text-editor { position: relative; border: 1px solid #cbd5e2; border-radius: 4px; background: #fff; }
.rich-text-editor__toolbar { display: flex; flex-wrap: wrap; gap: 4px 0; padding: 7px 9px; border-bottom: 1px solid var(--zx-border); background: #f3f6fa; }
.rich-text-editor__group { display: flex; align-items: center; flex-wrap: wrap; gap: 3px; padding: 0 7px; border-right: 1px solid #d7e0ea; }
.rich-text-editor__group:first-child { padding-left: 0; }
.rich-text-editor__group:last-child { border-right: 0; }
.rich-text-editor__toolbar button, .rich-text-editor__toolbar label { min-height: 30px; padding: 4px 7px; border: 1px solid transparent; border-radius: 3px; color: var(--zx-ink-900); background: transparent; font-size: 12px; }
.rich-text-editor__toolbar button:hover, .rich-text-editor__toolbar button:focus-visible { border-color: #9fc4ec; background: #e8f2ff; }
.rich-text-editor__toolbar button[aria-pressed='true'] { color: var(--zx-blue-600); border-color: #9fc4ec; background: #e8f2ff; }
.rich-text-editor__toolbar button:disabled { cursor: not-allowed; opacity: .45; }
.rich-text-editor__toolbar label { display: inline-flex; gap: 5px; align-items: center; color: var(--zx-ink-600); }
.rich-text-editor__toolbar input, .rich-text-editor__toolbar select { min-height: 24px; padding: 2px 4px; border: 1px solid #cbd5e2; border-radius: 3px; color: var(--zx-ink-900); background: #fff; font-size: 12px; }
.rich-text-editor__toolbar select[data-font-family] { max-width: 108px; }
.rich-text-editor__toolbar select[data-font-size] { max-width: 70px; }
.rich-text-editor__toolbar input[type='number'] { width: 43px; }
.rich-text-editor__toolbar input[type='url'] { width: 108px; }
.rich-text-editor :deep(.ProseMirror) { min-height: 220px; padding: 22px 26px; outline: 0; line-height: 1.8; }
.rich-text-editor :deep(.ProseMirror:focus-visible) { box-shadow: inset 0 0 0 2px #d8eafb; }
.rich-text-editor :deep(.ProseMirror img) { display: block; max-width: 100%; height: auto; margin: 12px 0; }
.rich-text-editor :deep(.ProseMirror table) { width: 100%; border-collapse: collapse; table-layout: fixed; }
.rich-text-editor :deep(.ProseMirror td), .rich-text-editor :deep(.ProseMirror th) { min-width: 60px; padding: 8px; border: 1px solid #aebdce; vertical-align: top; }
.rich-text-editor :deep(.selectedCell) { background: #eaf2ff; }
.rich-text-editor__status { display: flex; justify-content: space-between; gap: 8px; flex-wrap: wrap; padding: 6px 10px; border-top: 1px solid var(--zx-border); color: var(--zx-ink-600); background: #f7f9fc; font-size: 11px; }
.rich-text-editor__error { margin: 0; padding: 9px 12px; color: var(--zx-danger); background: #fff1f1; font-size: 12px; }
.rich-text-editor__overlay { position: fixed; inset: 0; z-index: 1000; display: grid; place-items: center; padding: 20px; background: rgb(9 25 47 / 55%); }
.rich-text-editor__dialog { width: min(650px, 100%); max-height: min(90vh, 760px); overflow-y: auto; border: 1px solid #b9c8da; border-radius: 7px; background: #fff; box-shadow: 0 20px 60px rgb(9 25 47 / 26%); }
.rich-text-editor__dialog-heading { display: flex; justify-content: space-between; align-items: center; padding: 13px 18px; border-bottom: 1px solid var(--zx-border); }
.rich-text-editor__dialog-heading h3 { margin: 0; color: var(--zx-navy-900); font-size: 15px; }
.rich-text-editor__dialog-heading button { border: 0; background: transparent; color: var(--zx-ink-600); font-size: 22px; }
.rich-text-editor__dialog-tab { display: inline-block; margin: 0 18px; padding: 11px 19px; border-bottom: 2px solid var(--zx-blue-600); color: var(--zx-blue-600); font-size: 13px; font-weight: 700; }
.rich-text-editor__dropzone { display: grid; justify-items: center; gap: 7px; margin: 12px 18px 16px; padding: 22px 12px; border: 1px dashed #80b5e7; border-radius: 4px; background: #f1f7ff; text-align: center; }
.rich-text-editor__dropzone strong { color: var(--zx-navy-900); font-size: 13px; }
.rich-text-editor__dropzone small { color: var(--zx-ink-600); font-size: 11px; }
.rich-text-editor__upload-icon { color: var(--zx-blue-600); font-size: 28px; }
.rich-text-editor__choose { position: relative; overflow: hidden; margin-top: 5px; padding: 7px 15px; border: 1px solid var(--zx-blue-600); border-radius: 3px; color: var(--zx-blue-600); background: #fff; font-size: 12px; font-weight: 700; }
.rich-text-editor__choose input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; }
.rich-text-editor__files { display: grid; gap: 0; margin: 0 18px 14px; padding: 0; list-style: none; }
.rich-text-editor__files li { display: grid; grid-template-columns: 44px minmax(0, 1fr) 72px; align-items: center; gap: 10px; padding: 7px 0; border-bottom: 1px solid var(--zx-border); }
.rich-text-editor__files img { width: 44px; height: 38px; border-radius: 3px; object-fit: cover; }
.rich-text-editor__files strong { display: block; overflow: hidden; color: var(--zx-ink-900); font-size: 12px; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.rich-text-editor__files small { color: var(--zx-ink-600); font-size: 11px; }
.rich-text-editor__files b { color: var(--zx-blue-600); font-size: 11px; font-weight: 600; text-align: right; }
.rich-text-editor__files b.is-failed { color: var(--zx-danger); }
.rich-text-editor__dialog-actions { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px; padding: 12px 18px; border-top: 1px solid var(--zx-border); color: var(--zx-ink-600); font-size: 11px; }
.rich-text-editor__dialog-actions > div { display: flex; flex-wrap: wrap; gap: 7px; }
.rich-text-editor__dialog-actions button { padding: 7px 12px; border: 1px solid #cbd5e2; border-radius: 3px; color: var(--zx-ink-900); background: #fff; font-size: 12px; }
.rich-text-editor__dialog-actions button.is-primary { border-color: var(--zx-blue-600); color: #fff; background: var(--zx-blue-600); }
.rich-text-editor__dialog-actions button:disabled { cursor: not-allowed; opacity: .5; }
@media (max-width: 600px) { .rich-text-editor :deep(.ProseMirror) { padding: 16px; } .rich-text-editor__group { border-right: 0; } }
</style>
