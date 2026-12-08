import type { TPublicBlock } from '@/lib/api/schemas';

import styles from './Blocks.module.css';
import { InlineHtml } from './InlineHtml';

/** Số heading tối thiểu để hiện mục lục (bài ngắn không cần). */
export const TOC_MIN_HEADINGS = 3;

type PostTocProps = { blocks: readonly TPublicBlock[]; label: string; siteOrigin: string };

/** Mục lục từ các khối heading cấp 2–3 (link tới `#anchor`). Ít hơn 3 heading → không render. */
export function PostToc({ blocks, label, siteOrigin }: PostTocProps) {
  const headings = blocks.filter(
    (b): b is Extract<TPublicBlock, { type: 'heading' }> => b.type === 'heading' && b.level <= 3,
  );
  if (headings.length < TOC_MIN_HEADINGS) return null;
  return (
    <nav className={styles.toc} aria-label={label}>
      <p className={`lb-label ${styles.tocLabel}`}>{label}</p>
      <ol>
        {headings.map((h) => (
          <li key={h.anchor} className={h.level === 3 ? styles.tocSub : undefined}>
            {/* Chỉ lấy chữ của heading: link lồng link là HTML không hợp lệ. */}
            <a href={`#${h.anchor}`}>
              <InlineHtml html={h.html.replace(/<\/?a\b[^>]*>/gi, '')} siteOrigin={siteOrigin} />
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
