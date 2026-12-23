import { Mark } from '@tiptap/vue-3'

export const FontStyle = Mark.create({
  name: 'fontStyle',
  addAttributes() {
    return {
      fontFamily: { default: null, parseHTML: (element) => element.style.fontFamily || null },
      fontSize: { default: null, parseHTML: (element) => element.style.fontSize || null },
    }
  },
  parseHTML() {
    return [{ tag: 'span[style]' }]
  },
  renderHTML({ HTMLAttributes }) {
    const declarations = [
      HTMLAttributes.fontFamily ? `font-family: ${HTMLAttributes.fontFamily}` : '',
      HTMLAttributes.fontSize ? `font-size: ${HTMLAttributes.fontSize}` : '',
    ].filter(Boolean)
    return ['span', { style: declarations.join('; ') }, 0]
  },
})
