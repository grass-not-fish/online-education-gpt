import { describe, expect, it } from 'vitest'

import { normalizePastedRichText, sanitizeRichText } from '@/utils/richText'

describe('sanitizeRichText typography', () => {
  it('keeps approved font and size styles and removes other declarations', () => {
    const html = '<p><span style="font-family: Arial; font-size: 18px; color: red; background-image: url(https://evil.example/x)">正文</span></p>'
    const result = sanitizeRichText(html, 'api')
    expect(result).toContain('font-family: Arial')
    expect(result).toContain('font-size: 18px')
    expect(result).not.toMatch(/color|background|evil/i)
  })

  it('removes unapproved font and size values', () => {
    const result = sanitizeRichText('<span style="font-family: Comic Sans MS; font-size: 99px">正文</span>', 'api')
    expect(result).toBe('正文')
  })
})

describe('normalizePastedRichText', () => {
  it('keeps supported Word semantics and removes Office-only or unsafe markup', () => {
    const html = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office">
        <body>
          <p class="MsoNormal" style="mso-margin-top-alt:auto" onclick="evil()">
            正文 <b>加粗</b><i>斜体</i><script>evil()</script>
          </p>
          <p class="MsoListParagraph" style="mso-list:l0 level1 lfo1">
            <span style="mso-list:Ignore">·<span>&nbsp;</span></span>第一项
          </p>
          <p class="MsoListParagraph" style="mso-list:l0 level1 lfo1">
            <span style="mso-list:Ignore">·<span>&nbsp;</span></span>第二项
          </p>
          <table><tbody><tr><td>单元格</td></tr></tbody></table>
          <o:p>Office 元数据</o:p>
          <img src="https://example.com/word-image.png" onerror="evil()">
        </body>
      </html>
    `

    const result = normalizePastedRichText(html, '')

    expect(result).toContain('<strong>加粗</strong>')
    expect(result).toContain('<em>斜体</em>')
    expect(result).toContain('<ul><li>第一项</li><li>第二项</li></ul>')
    expect(result).toContain('<table><tbody><tr><td>单元格</td></tr></tbody></table>')
    expect(result).not.toMatch(/Mso|mso-|onclick|onerror|script|Office 元数据|word-image/i)
  })

  it('escapes plain text and keeps non-empty lines as paragraphs', () => {
    expect(normalizePastedRichText('', '第一行\n\n<script>第二行</script>')).toBe(
      '<p>第一行</p><p>&lt;script&gt;第二行&lt;/script&gt;</p>',
    )
  })
})
