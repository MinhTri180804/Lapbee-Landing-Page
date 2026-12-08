import Image from 'next/image';

import type { TPublicBlock } from '@/lib/api/schemas';
import { cx } from '@/components/ui/cx';

import styles from './Blocks.module.css';
import { CalloutBlock } from './CalloutBlock';
import { CodeBlock } from './CodeBlock';
import { EmbedBlock } from './EmbedBlock';
import { InlineHtml } from './InlineHtml';
import { ListBlock } from './ListBlock';

export type PostBlocksLabels = {
  /** Nhãn cho trình đọc màn hình ở mục checklist. */
  doneLabel: string;
  todoLabel: string;
  /** Tiêu đề iframe nhúng (vd. "Nội dung nhúng"). */
  embedTitle: string;
};

type PostBlocksProps = {
  blocks: readonly TPublicBlock[];
  /** Origin của site (SITE_URL) — phân biệt link nội bộ / link ngoài khi làm sạch HTML. */
  siteOrigin: string;
  labels: PostBlocksLabels;
};

const HEADING = { 2: 'h2', 3: 'h3', 4: 'h4' } as const;

/**
 * Nội dung bài viết từ danh sách khối đã chuẩn hoá của backend (`PublicBlock`, 10 loại), render
 * hoàn toàn trên server. Field HTML đi qua `InlineHtml` (làm sạch lần hai); chữ thuần render thường.
 */
export function PostBlocks({ blocks, siteOrigin, labels }: PostBlocksProps) {
  return (
    <>
      {blocks.map((block, i) => {
        switch (block.type) {
          case 'paragraph':
            return <InlineHtml key={i} as="p" html={block.html} siteOrigin={siteOrigin} />;
          case 'heading':
            return (
              <InlineHtml
                key={i}
                as={HEADING[block.level]}
                id={block.anchor}
                className={styles.heading}
                html={block.html}
                siteOrigin={siteOrigin}
              />
            );
          case 'list':
            return (
              <ListBlock
                key={i}
                style={block.style}
                start={block.start}
                counterType={block.counterType}
                items={block.items}
                siteOrigin={siteOrigin}
                doneLabel={labels.doneLabel}
                todoLabel={labels.todoLabel}
              />
            );
          case 'quote':
            return (
              <figure key={i} className={styles.quote}>
                <InlineHtml as="blockquote" html={block.html} siteOrigin={siteOrigin} />
                {block.captionHtml && (
                  <InlineHtml as="figcaption" html={block.captionHtml} siteOrigin={siteOrigin} />
                )}
              </figure>
            );
          case 'image':
            return (
              <figure key={i} className={cx(styles.image, block.stretched && styles.stretched)}>
                <Image
                  src={block.image.url}
                  alt={block.image.alt}
                  width={block.image.width}
                  height={block.image.height}
                  sizes={
                    block.stretched
                      ? '(max-width: 1100px) 100vw, 1040px'
                      : '(max-width: 820px) 100vw, 760px'
                  }
                  className="lb-photo"
                />
                {block.captionHtml && (
                  <InlineHtml as="figcaption" html={block.captionHtml} siteOrigin={siteOrigin} />
                )}
              </figure>
            );
          case 'divider':
            return <hr key={i} />;
          case 'code':
            return <CodeBlock key={i} code={block.code} language={block.language} />;
          case 'table': {
            const [head, ...body] = block.withHeadings ? block.rows : [undefined, ...block.rows];
            return (
              <div key={i} className={styles.tableWrap}>
                <table>
                  {head && (
                    <thead>
                      <tr>
                        {head.map((cell, c) => (
                          <InlineHtml key={c} as="th" html={cell} siteOrigin={siteOrigin} />
                        ))}
                      </tr>
                    </thead>
                  )}
                  <tbody>
                    {body.map((row, r) => (
                      <tr key={r}>
                        {row!.map((cell, c) => (
                          <InlineHtml key={c} as="td" html={cell} siteOrigin={siteOrigin} />
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          }
          case 'callout':
            return (
              <CalloutBlock
                key={i}
                variant={block.variant}
                title={block.title}
                html={block.html}
                siteOrigin={siteOrigin}
              />
            );
          case 'embed':
            return (
              <EmbedBlock
                key={i}
                service={block.service}
                embedUrl={block.embedUrl}
                width={block.width}
                height={block.height}
                captionHtml={block.captionHtml}
                title={labels.embedTitle}
                siteOrigin={siteOrigin}
              />
            );
        }
      })}
    </>
  );
}
