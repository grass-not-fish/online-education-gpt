import { Injectable } from '@nestjs/common';
import sanitizeHtml from 'sanitize-html';

const courseImagePath =
  /^\/api\/files\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;
const normalizeCell = (tagName: string, attribs: Record<string, string>) => {
  for (const key of ['colspan', 'rowspan']) {
    if (!/^[1-9]\d*$/.test(attribs[key] ?? '')) delete attribs[key];
  }
  return { tagName, attribs };
};

@Injectable()
export class HtmlSanitizer {
  sanitize(value: string) {
    return sanitizeHtml(value, {
      allowedTags: [
        'p',
        'br',
        'h2',
        'h3',
        'strong',
        'em',
        's',
        'blockquote',
        'ul',
        'ol',
        'li',
        'a',
        'img',
        'table',
        'thead',
        'tbody',
        'tr',
        'th',
        'td',
        'span',
      ],
      allowedAttributes: {
        a: ['href', 'target', 'title', 'rel'],
        img: ['src', 'alt', 'title'],
        td: ['colspan', 'rowspan'],
        th: ['colspan', 'rowspan'],
        span: ['style'],
      },
      allowedStyles: {
        span: {
          'font-family': [/^["']?(?:Arial|Georgia|SimSun|SimHei|Microsoft YaHei)["']?$/],
          'font-size': [/^(?:12|14|16|18|24|32)px$/],
        },
      },
      allowedSchemes: ['https'],
      allowProtocolRelative: false,
      nonTextTags: ['script', 'style', 'textarea', 'option', 'iframe', 'svg', 'math'],
      transformTags: {
        a: (tagName, attribs) => {
          delete attribs.rel;
          if (attribs.target === '_blank') attribs.rel = 'noopener noreferrer';
          else delete attribs.target;
          return { tagName, attribs };
        },
        td: normalizeCell,
        th: normalizeCell,
      },
      exclusiveFilter: ({ tag, attribs }) =>
        tag === 'img' && !courseImagePath.test(attribs.src ?? ''),
    }).trim();
  }

  imageIds(sanitizedHtml: string) {
    return [
      ...new Set(
        [...sanitizedHtml.matchAll(/<img\b[^>]*\ssrc="([^"]+)"/g)].flatMap(
          (match) => courseImagePath.exec(match[1] ?? '')?.[1]?.toLowerCase() ?? [],
        ),
      ),
    ];
  }

  exceedsTableLimit(sanitizedHtml: string) {
    const limit = 20;
    let grid: boolean[][] | undefined;
    let row = -1;
    for (const [tag, attrs = ''] of sanitizedHtml.matchAll(/<\/?(?:table|tr|td|th)\b([^>]*)>/g)) {
      if (tag === '<table>') {
        if (grid) return true;
        grid = Array.from({ length: limit }, () => Array<boolean>(limit).fill(false));
        row = -1;
      } else if (tag === '</table>') {
        grid = undefined;
      } else if (grid && tag === '<tr>') {
        if (++row >= limit) return true;
      } else if (grid && row >= 0 && /^<t[dh]\b/.test(tag)) {
        const column = grid[row]!.indexOf(false);
        const height = Number(/\browspan="([1-9]\d*)"/.exec(attrs)?.[1] ?? 1);
        const width = Number(/\bcolspan="([1-9]\d*)"/.exec(attrs)?.[1] ?? 1);
        if (column < 0 || row + height > limit || column + width > limit) return true;
        for (let y = row; y < row + height; y++) {
          for (let x = column; x < column + width; x++) grid[y]![x] = true;
        }
      }
    }
    return false;
  }
}
