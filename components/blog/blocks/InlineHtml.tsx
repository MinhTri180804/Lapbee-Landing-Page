import { createElement, type JSX } from 'react';

import { sanitizeInlineHtml } from '@/lib/html/sanitize';

type InlineHtmlProps = {
  /** HTML nội dòng từ backend (field `html`, `…Html`, ô bảng). */
  html: string;
  siteOrigin: string;
  as?: keyof JSX.IntrinsicElements;
  className?: string;
  id?: string;
};

/**
 * Render HTML nội dòng SAU khi làm sạch lần nữa (lib/html/sanitize.ts — lớp bảo vệ thứ hai;
 * backend đã làm sạch). Chỉ dùng cho field HTML; chữ thuần render như text React thường.
 */
export function InlineHtml({ html, siteOrigin, as = 'span', className, id }: InlineHtmlProps) {
  return createElement(as, {
    className,
    id,
    dangerouslySetInnerHTML: { __html: sanitizeInlineHtml(html, { siteOrigin }) },
  });
}
