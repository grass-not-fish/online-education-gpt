import { HtmlSanitizer } from '../../../src/modules/courses/infrastructure/html-sanitizer';

describe('course HTML sanitizer', () => {
  const sanitizer = new HtmlSanitizer();

  it('preserves only approved font and size styles on spans', () => {
    const html = sanitizer.sanitize(
      '<p><span style="font-family: Arial; font-size: 18px; color: red">正文</span>' +
        '<span style="font-family: Comic Sans MS; font-size: 99px">其他</span></p>',
    );
    expect(html).toContain('font-family:Arial');
    expect(html).toContain('font-size:18px');
    expect(html).not.toMatch(/color|Comic Sans|99px/i);
  });

  it('retains every editor font and size across server sanitization', () => {
    for (const font of ['Arial', 'Georgia', 'SimSun', 'SimHei', 'Microsoft YaHei']) {
      for (const size of [12, 14, 16, 18, 24, 32]) {
        const input = `<span style="font-family: '${font}'; font-size: ${size}px">正文</span>`;
        const result = sanitizer.sanitize(input);
        expect(result).toContain('font-family:');
        expect(result).toContain(`font-size:${size}px`);
        expect(sanitizer.sanitize(result)).toBe(result);
      }
    }
  });

  it('preserves supported rich-text structure and safe attributes', () => {
    expect(
      sanitizer.sanitize(
        '<h2>标题</h2><table><tbody><tr><td colspan="2">内容</td></tr></tbody></table>',
      ),
    ).toBe('<h2>标题</h2><table><tbody><tr><td colspan="2">内容</td></tr></tbody></table>');
  });

  it('removes executable elements, unknown tags, event handlers and unsafe URLs', () => {
    const result = sanitizer.sanitize(
      '<script src="https://evil.example/x.js"></script><style>body{display:none}</style>' +
        '<svg><a onload="steal()">svg</a></svg><p onclick=steal()>safe</p>' +
        '<img src="javascript:steal()" onerror="steal()"><a href="javascript:steal()">link</a>',
    );
    expect(result).toContain('<p>safe</p>');
    expect(result).not.toMatch(/script|style|svg|onclick|onerror|javascript:/i);
  });

  it('adds rel protection to links opened in a new tab', () => {
    expect(
      sanitizer.sanitize('<a target="_blank" href="https://example.com/course">course</a>'),
    ).toBe(
      '<a target="_blank" href="https://example.com/course" rel="noopener noreferrer">course</a>',
    );
  });

  it('preserves escaped link parameters and only keeps local upload image paths', () => {
    const imageId = '550e8400-e29b-41d4-a716-446655440099';
    const html = sanitizer.sanitize(
      '<a href="https://example.com/?a=1&amp;b=2">查看</a>' +
        '<img src="https://example.com/example.png">' +
        '<img src="/api/files/' +
        imageId +
        '">',
    );
    expect(html).toContain('a=1&amp;b=2');
    expect(sanitizer.sanitize(html)).toBe(html);
    expect(sanitizer.imageIds(html)).toEqual([imageId]);
    expect(html).not.toContain('example.png');
  });

  it('limits tables to twenty rows and columns, including spans', () => {
    const row = '<tr><td>内容</td></tr>';
    const exceeds = (markup: string) => sanitizer.exceedsTableLimit(sanitizer.sanitize(markup));
    expect(exceeds('<table>' + row.repeat(20) + '</table>')).toBe(false);
    expect(exceeds('<table>' + row.repeat(21) + '</table>')).toBe(true);
    expect(exceeds('<table><tr><td colspan="21">内容</td></tr></table>')).toBe(true);
    expect(exceeds('<table><tr><td rowspan="21">内容</td></tr></table>')).toBe(true);
  });
});
