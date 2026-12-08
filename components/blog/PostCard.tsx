import type { TPostSummary } from '@/lib/api/schemas';
import { formatDate } from '@/lib/format';
import { routes } from '@/lib/routes';
import { Badge } from '@/components/ui/Badge';
import { Card, CardLink } from '@/components/ui/Card';
import { PhotoFrame } from '@/components/ui/PhotoFrame';

import styles from './PostCard.module.css';

type PostCardProps = {
  post: TPostSummary;
  /** Thẻ lớn (bài nổi bật đầu danh sách). */
  large?: boolean;
  /** Hậu tố thời gian đọc, vd. "đọc" → "4 phút đọc". */
  readingTimeSuffix?: string;
  /** Mức heading của tiêu đề bài (mặc định h3). */
  headingLevel?: 'h2' | 'h3';
  /** Ảnh nằm trong màn hình đầu → tải sớm. */
  priority?: boolean;
  /** Nhãn trên khung gạch chéo khi bài không có ảnh bìa. */
  coverPlaceholder?: string;
};

/** Thẻ bài viết: ảnh bìa, danh mục, ngày, tiêu đề (link phủ cả thẻ), tóm tắt, thời gian đọc. */
export function PostCard({
  post,
  large = false,
  readingTimeSuffix = 'đọc',
  headingLevel: Heading = 'h3',
  priority = false,
  coverPlaceholder = 'ẢNH MINH HOẠ',
}: PostCardProps) {
  return (
    <Card as="article" interactive padding={0} className={styles.card}>
      {/* Bài không có ảnh bìa (cover: null) → khung gạch chéo theo design system. */}
      <PhotoFrame
        image={
          post.cover && {
            src: post.cover.url,
            width: post.cover.width,
            height: post.cover.height,
            alt: post.cover.alt,
          }
        }
        label={coverPlaceholder}
        ratio={large ? '16/9' : '3/2'}
        rounded={false}
        sizes={
          large
            ? '(max-width: 820px) 100vw, 1240px'
            : '(max-width: 560px) 100vw, (max-width: 820px) 50vw, 400px'
        }
        priority={priority}
      />
      <div className={styles.body}>
        <div className={styles.meta}>
          <Badge tone={post.category.slug === 'khuyen-mai' ? 'brand' : 'neutral'}>
            {post.category.name}
          </Badge>
          <time className="lb-label" dateTime={post.date ?? post.publishedAt}>
            {formatDate(post.date ?? post.publishedAt)}
          </time>
        </div>
        <Heading className={large ? styles.titleLarge : styles.title}>
          <CardLink href={routes.post(post.slug)}>{post.title}</CardLink>
        </Heading>
        <p className={styles.excerpt}>{post.excerpt}</p>
        <span className={`lb-label ${styles.reading}`}>
          {post.readingMinutes} phút {readingTimeSuffix}
        </span>
      </div>
    </Card>
  );
}
