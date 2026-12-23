import DOMPurify from 'dompurify'

export type RichTextImagePolicy = 'local' | 'api'

const ALLOWED_TAGS = [
  'p', 'br', 'h2', 'h3', 'strong', 'em', 's', 'blockquote', 'ul', 'ol', 'li',
  'a', 'img', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'span',
] as const

export const RICH_TEXT_FONTS = ['Arial', 'Georgia', 'SimSun', 'SimHei', 'Microsoft YaHei'] as const
export const RICH_TEXT_SIZES = ['12px', '14px', '16px', '18px', '24px', '32px'] as const
const allowedFonts = new Set<string>(RICH_TEXT_FONTS)
const allowedSizes = new Set<string>(RICH_TEXT_SIZES)

const DATA_IMAGE_PATTERN = /^data:image\/(?:png|jpeg|webp);base64,/i

const isAllowedImageSource = (source: string, policy: RichTextImagePolicy): boolean => {
  if (DATA_IMAGE_PATTERN.test(source)) return policy === 'local'
  return policy === 'api' && (/^https:\/\//i.test(source) || /^\/api\/files\/[A-Za-z0-9-]+$/.test(source))
}

/** 清理富文本并按当前存储策略限制图片来源。 */
export const sanitizeRichText = (
  html: string,
  imagePolicy: RichTextImagePolicy = 'local',
): string => {
  const sanitized = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [...ALLOWED_TAGS],
    ALLOWED_ATTR: ['href', 'target', 'rel', 'src', 'alt', 'title', 'colspan', 'rowspan', 'style'],
    ALLOW_DATA_ATTR: false,
  })
  const document = new DOMParser().parseFromString(sanitized, 'text/html')

  document.querySelectorAll('[style]').forEach((element) => {
    if (element.tagName !== 'SPAN') element.removeAttribute('style')
  })
  document.querySelectorAll('span').forEach((span) => {
    const family = span.style.fontFamily.replace(/^['"]|['"]$/g, '')
    const size = span.style.fontSize
    const declarations = [
      allowedFonts.has(family) ? `font-family: ${family === 'Microsoft YaHei' ? `'${family}'` : family}` : '',
      allowedSizes.has(size) ? `font-size: ${size}` : '',
    ].filter(Boolean)
    if (declarations.length) span.setAttribute('style', declarations.join('; '))
    else span.replaceWith(...Array.from(span.childNodes))
  })

  document.querySelectorAll('img').forEach((image) => {
    const source = image.getAttribute('src') ?? ''
    if (!isAllowedImageSource(source, imagePolicy)) image.remove()
  })
  document.querySelectorAll('a[target="_blank"]').forEach((link) => {
    link.setAttribute('rel', 'noopener noreferrer')
  })

  return document.body.innerHTML
}

const normalizeInlineTags = (document: Document) => {
  const replacements = [
    ['b', 'strong'],
    ['i', 'em'],
  ] as const
  replacements.forEach(([source, target]) => {
    document.querySelectorAll(source).forEach((element) => {
      const replacement = document.createElement(target)
      replacement.append(...Array.from(element.childNodes))
      element.replaceWith(replacement)
    })
  })
}

const normalizeWordLists = (document: Document) => {
  const fragment = document.createDocumentFragment()
  let currentList: HTMLUListElement | HTMLOListElement | null = null
  let currentType: 'ul' | 'ol' | null = null

  Array.from(document.body.children).forEach((element) => {
    const className = element.getAttribute('class') ?? ''
    const style = element.getAttribute('style') ?? ''
    const isListParagraph =
      element.tagName === 'P'
      && (/MsoListParagraph/i.test(className) || /mso-list/i.test(style))

    if (!isListParagraph) {
      currentList = null
      currentType = null
      fragment.append(element)
      return
    }

    const marker = element.querySelector('[style*="mso-list:Ignore" i]')
    const markerText = marker?.textContent?.trim() ?? ''
    const type: 'ul' | 'ol' =
      /level-number-format\s*:\s*(?:decimal|alpha|roman)/i.test(style)
      || /^\d+[.)、]/.test(markerText)
        ? 'ol'
        : 'ul'
    marker?.remove()

    if (!currentList || currentType !== type) {
      currentList = document.createElement(type)
      currentType = type
      fragment.append(currentList)
    }
    const item = document.createElement('li')
    item.innerHTML = element.innerHTML.trim()
    currentList.append(item)
  })

  document.body.replaceChildren(fragment)
}

const normalizeWordHtml = (html: string): string => {
  const document = new DOMParser().parseFromString(html, 'text/html')
  document.querySelectorAll('script, style, meta, link').forEach((element) => element.remove())
  document.querySelectorAll('*').forEach((element) => {
    if (element.tagName.includes(':')) element.remove()
  })
  normalizeInlineTags(document)
  normalizeWordLists(document)
  return document.body.innerHTML
}

const plainTextToRichText = (plainText: string): string => {
  const document = new DOMParser().parseFromString('', 'text/html')
  plainText.split(/\r?\n/).forEach((line) => {
    if (!line.trim()) return
    const paragraph = document.createElement('p')
    paragraph.textContent = line
    document.body.append(paragraph)
  })
  return document.body.innerHTML
}

/** 将 Word/普通文本剪贴板内容转换为编辑器支持且安全的语义 HTML。 */
export const normalizePastedRichText = (
  html: string,
  plainText: string,
  imagePolicy: RichTextImagePolicy = 'local',
): string => sanitizeRichText(
  html.trim() ? normalizeWordHtml(html) : plainTextToRichText(plainText),
  imagePolicy,
)
