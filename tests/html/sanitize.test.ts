import { describe, expect, it } from 'vitest';

import { highlightCode, languageLabel } from '@/lib/html/highlight';
import { sanitizeInlineHtml } from '@/lib/html/sanitize';

const clean = (html: string) => sanitizeInlineHtml(html, { siteOrigin: 'https://lapbee.vn' });

describe('sanitizeInlineHtml (lớp làm sạch thứ hai cho HTML nội dòng)', () => {
  it('giữ đúng whitelist của backend: b strong i em u s a mark code br', () => {
    const html =
      '<b>b</b><strong>s</strong><i>i</i><em>e</em><u>u</u><s>x</s><mark>m</mark><code>c</code><br>';
    expect(clean(html)).toBe(
      '<b>b</b><strong>s</strong><i>i</i><em>e</em><u>u</u><s>x</s><mark>m</mark><code>c</code><br />',
    );
  });

  it('thẻ khối và thẻ lạ bị bỏ, giữ chữ; script/style/iframe bỏ kèm nội dung', () => {
    expect(clean('<p>đoạn</p><h1>t</h1><span>s</span>')).toBe('đoạnts');
    expect(
      clean('a<script>alert(1)</script><style>x{}</style><iframe src="https://x.y"></iframe>b'),
    ).toBe('ab');
    expect(clean('<svg><script>alert(1)</script></svg>')).toBe('');
  });

  it('bỏ thuộc tính sự kiện, style, class; ảnh bị bỏ', () => {
    expect(clean('<b onclick="x()" style="color:red" class="c">hi</b>')).toBe('<b>hi</b>');
    expect(clean('<img src="x" onerror="alert(1)">chữ')).toBe('chữ');
  });

  it('link: chỉ /đường-dẫn, #neo, https:, mailto:, tel: — còn lại mất href', () => {
    for (const href of [
      'javascript:alert(1)',
      ' JaVaScRiPt:alert(1)',
      'data:text/html,x',
      'http://x.vn',
      '//evil.example',
      '/\\evil.example',
    ]) {
      expect(clean(`<a href="${href}">x</a>`), href).toBe('<a>x</a>');
    }
    expect(clean('<a href="/dat-lich">x</a>')).toBe('<a href="/dat-lich">x</a>');
    expect(clean('<a href="#muc-1">x</a>')).toBe('<a href="#muc-1">x</a>');
    expect(clean('<a href="tel:19000000">x</a>')).toBe('<a href="tel:19000000">x</a>');
  });

  it('link ngoài: rel noopener nofollow + target _blank; link nội bộ bỏ target/rel', () => {
    expect(clean('<a href="https://evil.example" target="_top" rel="opener">x</a>')).toBe(
      '<a href="https://evil.example" rel="noopener nofollow" target="_blank">x</a>',
    );
    expect(clean('<a href="https://lapbee.vn/dat-lich" target="_blank" rel="opener">x</a>')).toBe(
      '<a href="https://lapbee.vn/dat-lich">x</a>',
    );
  });
});

describe('highlightCode (Shiki, server)', () => {
  it('code là chữ thuần: được escape, có màu theo hai theme', async () => {
    const html = await highlightCode('<script>alert("x")</script>', 'html');
    expect(html).toContain('class="shiki');
    expect(html).not.toContain('<script>');
    expect(html).toContain('&#x3C;');
    expect(html).toContain('--shiki-dark');
  });

  it('ngôn ngữ lạ / plaintext → không tô màu nhưng vẫn escape', async () => {
    const html = await highlightCode('<b>x</b>', 'brainfuck');
    expect(html).not.toContain('<b>');
    expect(languageLabel('brainfuck')).toBe('text');
    expect(languageLabel('bash')).toBe('bash');
  });
});
