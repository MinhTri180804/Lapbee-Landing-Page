import Link from 'next/link';

import type { SectionData } from '@/content';
import type { TPost } from '@/lib/api/schemas';
import { formatDate } from '@/lib/format';
import { routes } from '@/lib/routes';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { CtaButton } from '@/components/ui/CtaButton';
import { PhotoFrame } from '@/components/ui/PhotoFrame';

import { PostBlocks } from './blocks/PostBlocks';
import { PostToc } from './blocks/PostToc';

import { CopyLinkButton } from './CopyLinkButton';
import styles from './PostArticle.module.css';

type PostArticleProps = {
  post: TPost;
  /** Origin của site (SITE_URL) — để làm sạch link trong nội dung (nội bộ / ngoài). */
  siteOrigin: string;
  labels: SectionData<'posts', 'article'>;
  readingTimeSuffix: string;
  /** URL tuyệt đối của bài (nút sao chép liên kết). */
  shareUrl: string;
};

/** Trang chi tiết bài viết theo design: meta, h1, tóm tắt, byline, ảnh bìa, nội dung, CTA. */
export function PostArticle({
  post,
  siteOrigin,
  labels,
  readingTimeSuffix,
  shareUrl,
}: PostArticleProps) {
  return (
    <article className={`lb-container-narrow ${styles.article}`}>
      <Button href={routes.posts()} variant="ghost" size="sm" iconLeft="arrow-left">
        {labels.backLabel}
      </Button>

      <div className={styles.meta}>
        {post.category && (
          <Link href={routes.category(post.category.slug)} className={styles.category}>
            <Badge tone={post.category.slug === 'khuyen-mai' ? 'brand' : 'neutral'}>
              {post.category.name}
            </Badge>
          </Link>
        )}
        <span className="lb-label">
          <time dateTime={post.date ?? post.publishedAt}>
            {formatDate(post.date ?? post.publishedAt)}
          </time>{' '}
          · {post.readingMinutes} phút {readingTimeSuffix}
        </span>
      </div>

      <h1 className={styles.title}>{post.title}</h1>
      {post.excerpt && <p className={styles.excerpt}>{post.excerpt}</p>}

      <div className={styles.byline}>
        <span>
          {labels.bylinePrefix} <b>{labels.author}</b>
        </span>
        <CopyLinkButton
          url={shareUrl}
          label={labels.copyLinkLabel}
          copiedLabel={labels.copiedLabel}
        />
      </div>

      <PhotoFrame
        className={styles.cover}
        image={
          post.cover && {
            src: post.cover.url,
            width: post.cover.width,
            height: post.cover.height,
            alt: post.cover.alt,
          }
        }
        label={labels.coverPlaceholder}
        ratio={post.cover ? `${post.cover.width}/${post.cover.height}` : '16/9'}
        sizes="(max-width: 820px) 100vw, 760px"
        priority
      />

      <PostToc blocks={post.content.blocks} label={labels.tocLabel} siteOrigin={siteOrigin} />

      {/* Khối nội dung render trên server; field HTML được làm sạch lần hai (InlineHtml). */}
      <div className={styles.prose}>
        <PostBlocks
          blocks={post.content.blocks}
          siteOrigin={siteOrigin}
          labels={{
            doneLabel: labels.checklistDone,
            todoLabel: labels.checklistTodo,
            embedTitle: labels.embedTitle,
          }}
        />
      </div>

      <aside className={styles.cta} aria-label={labels.cta.title}>
        <div>
          <h2 className={styles.ctaTitle}>{labels.cta.title}</h2>
          <p className={styles.ctaBody}>{labels.cta.body}</p>
        </div>
        <CtaButton cta={labels.cta.cta} />
      </aside>
    </article>
  );
}
