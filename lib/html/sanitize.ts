import 'server-only';

import sanitizeHtml, { type IOptions } from 'sanitize-html';

/**
 * Lớp làm sạch THỨ HAI cho HTML nội dòng trong khối bài viết (backend đã làm sạch hai lần).
 * Áp cho field `html`, `…Html` và ô bảng trước `dangerouslySetInnerHTML`.
 *
 * Thư viện: `sanitize-html` — thuần JS, chạy trên server không cần DOM/jsdom (DOMPurify cần jsdom
 * trên server, nặng hơn nhiều); chạy lúc render ISR nên kết quả nằm trong cache.
 *
 * Whitelist đúng như backend: `b strong i em u s a mark code br`. Thẻ khác bị bỏ (giữ chữ bên trong),
 * `script/style/iframe/…` bị bỏ kèm nội dung; mọi thuộc tính khác (`on*`, `style`, `class`) bị bỏ.
 * Link: chỉ `/đường-dẫn`, `#neo`, `https:`, `mailto:`, `tel:`. Link ra ngoài site:
 * `rel="noopener nofollow"`, `target="_blank"`; link nội bộ không có target.
 */

export type SanitizeOptions = {
  /** Origin của site (SITE_URL) — link cùng origin không bị coi là link ngoài. */
  siteOrigin: string;
};

const INLINE_TAGS = ['b', 'strong', 'i', 'em', 'u', 's', 'a', 'mark', 'code', 'br'];

function isExternal(href: string, siteOrigin: string): boolean {
  if (!/^https?:\/\//i.test(href)) return false; // tương đối, #, mailto:, tel:
  try {
    return new URL(href).origin !== new URL(siteOrigin).origin;
  } catch {
    return true;
  }
}

/** `/path` (không phải `//host` hay `/\host`). */
const SAFE_RELATIVE = /^\/(?![/\\])/;

function buildOptions({ siteOrigin }: SanitizeOptions): IOptions {
  return {
    allowedTags: INLINE_TAGS,
    allowedAttributes: { a: ['href', 'rel', 'target'] },
    allowedSchemes: ['https', 'mailto', 'tel'],
    allowProtocolRelative: false,
    disallowedTagsMode: 'discard',
    transformTags: {
      a: (tagName, attribs) => {
        const href = (attribs.href ?? '').trim();
        const allowed =
          SAFE_RELATIVE.test(href) || href.startsWith('#') || /^(https|mailto|tel):/i.test(href);
        const out: Record<string, string> = {};
        if (allowed) {
          out.href = href;
          if (isExternal(href, siteOrigin))
            Object.assign(out, { rel: 'noopener nofollow', target: '_blank' });
        }
        return { tagName, attribs: out };
      },
    },
  };
}

/** HTML nội dòng không tin cậy → HTML an toàn để render. */
export function sanitizeInlineHtml(dirty: string, options: SanitizeOptions): string {
  return sanitizeHtml(dirty, buildOptions(options)).trim();
}
