/**
 * Tag revalidate — NGUỒN DUY NHẤT cho tên tag, khớp đúng tag backend gửi qua webhook
 * (`POST /api/revalidate`, docs/WEBHOOK.md): `site`, `posts`, `post:<slug>`, `categories`.
 * Tag tối đa 256 ký tự, mỗi fetch tối đa 128 tag (giới hạn của Next.js).
 */
export const cacheTags = {
  /** Mọi danh sách bài viết, sitemap, khối "Bài đăng mới". */
  posts: 'posts',
  /** Một bài viết cụ thể. */
  post: (slug: string) => `post:${slug}`,
  /** Danh sách chuyên mục và số bài. */
  categories: 'categories',
  /** Mọi dữ liệu dựng từ `GET /site`: header, footer, liên hệ, các section landing lấy từ API. */
  site: 'site',
} as const;

/** Thời gian revalidate dự phòng (giây) khi không có webhook. */
export const DEFAULT_REVALIDATE_SECONDS = 3600;
