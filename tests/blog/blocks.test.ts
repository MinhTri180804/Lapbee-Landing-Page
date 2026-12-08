import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { PostBlocks } from '@/components/blog/blocks/PostBlocks';
import { PostToc } from '@/components/blog/blocks/PostToc';
import { isAllowedEmbed } from '@/components/blog/blocks/EmbedBlock';
import { Post, type TPublicBlock } from '@/lib/api/schemas';
import postsJson from '@/mocks/data/posts.json';

const siteOrigin = 'https://lapbee.vn';
const labels = { doneLabel: 'Đã xong', todoLabel: 'Chưa xong', embedTitle: 'Nội dung nhúng' };
const render = (blocks: TPublicBlock[]) =>
  renderToStaticMarkup(createElement(PostBlocks, { blocks, siteOrigin, labels }));

/** Bỏ khối code (component async — tô màu Shiki có test riêng) và ảnh (next/image cần runtime Next). */
const renderable = (slug: string) =>
  Post.parse(postsJson.items.find((p) => p.slug === slug)).content.blocks.filter(
    (b) => b.type !== 'code' && b.type !== 'image',
  );

describe('PostBlocks', () => {
  it('bài HTML độc hại: không còn script, on*, javascript:, iframe lạ; chữ thuần được escape', () => {
    const html = render(renderable('mau-kiem-tra-sanitize-html'));
    // Kiểm thẻ/thuộc tính (chữ hiển thị như "Link javascript:" là text bình thường).
    expect(html).not.toMatch(/<script|<img|<span|\son[a-z]+=|href="javascript|href="data:/i);
    // iframe duy nhất là embed hợp lệ (đúng host của dịch vụ); embed host lạ đã bị bỏ.
    expect(html.match(/<iframe [^>]*>/g)).toEqual([
      expect.stringContaining('src="https://www.youtube.com/embed/'),
    ]);
    expect(html).toContain('<a>Link javascript:</a>');
    // callout.title là chữ thuần → hiển thị nguyên văn, đã escape
    expect(html).toContain('&lt;b&gt;title là chữ thuần&lt;/b&gt;');
    // link ngoài trong ô bảng: target _top bị thay bằng _blank + rel
    expect(html).toContain(
      '<a href="https://evil.example" rel="noopener nofollow" target="_blank">ô 2</a>',
    );
  });

  it('bài mẫu: heading có id = anchor, checklist, danh sách lồng, bảng có thead, callout', () => {
    const html = render(renderable('chuan-bi-gi-truoc-khi-mang-may-di-sua'));
    expect(html).toContain('<h2 class="');
    expect(html).toContain('id="chuan-bi-truoc-khi-dem-may-di-sua"');
    expect(html).toContain('<ol>');
    expect(html).toContain('Đã xong: </span>');
    expect(html).toMatch(/<thead><tr><th>Triệu chứng<\/th>/);
    expect(html).toContain('<aside class=');
  });

  it('embed hợp lệ → iframe sandbox + lazy; embed host lạ bị bỏ', () => {
    const html = render(renderable('mau-kiem-tra-sanitize-html'));
    expect(html).toContain('<iframe src="https://www.youtube.com/embed/');
    expect(html).toContain('sandbox=');
    expect(html).toContain('loading="lazy"');
    expect(html).not.toContain('evil.example/embed');
  });

  it('mục lục: từ 3 heading cấp 2–3, link tới #anchor', () => {
    const blocks = renderable('chuan-bi-gi-truoc-khi-mang-may-di-sua');
    const toc = renderToStaticMarkup(
      createElement(PostToc, { blocks, label: 'Mục lục', siteOrigin }),
    );
    expect(toc).toContain('href="#chuan-bi-truoc-khi-dem-may-di-sua"');
    expect(toc).not.toContain('#ghi-chu-them'); // h4 không vào mục lục
    const short = renderToStaticMarkup(
      createElement(PostToc, { blocks: blocks.slice(0, 2), label: 'Mục lục', siteOrigin }),
    );
    expect(short).toBe('');
  });

  it('embed: chỉ https và đúng host của dịch vụ', () => {
    expect(isAllowedEmbed('youtube', 'https://www.youtube.com/embed/x')).toBe(true);
    expect(isAllowedEmbed('vimeo', 'https://player.vimeo.com/video/1')).toBe(true);
    expect(isAllowedEmbed('youtube', 'https://evil.example/embed/x')).toBe(false);
    expect(isAllowedEmbed('youtube', 'http://www.youtube.com/embed/x')).toBe(false);
    expect(isAllowedEmbed('unknown', 'https://www.youtube.com/embed/x')).toBe(false);
  });
});
