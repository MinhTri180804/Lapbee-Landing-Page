import 'server-only';

import { cache } from 'react';

import { apiGet } from './client';
import {
  CategoryListResponse,
  Post,
  PostListResponse,
  PostSlugsResponse,
  type TCategory,
  type TPost,
  type TPostList,
  type TPostSlug,
} from './schemas';
import { cacheTags } from './tags';

/*
 * Blog API. Tham số là giá trị nguyên thuỷ để React `cache()` gộp các lần gọi trùng trong một lần
 * render (generateMetadata + page) — `apiGet` truyền `signal` nên Next không tự gộp fetch.
 * Lỗi → throw (giữ bản cache cũ); 404 → `ApiNotFoundError` (trang gọi `notFound()`).
 */

/**
 * `GET /posts?cat=&q=&page=&perPage=` — `featured` lên đầu, rồi mới nhất trước.
 * - Danh sách / chuyên mục: tag `posts`, revalidate 3600s.
 * - Có `q` (tìm kiếm): không cache — từ khoá tuỳ ý, cache sẽ phình vô hạn trên ổ đĩa.
 * `cat` sai mẫu slug → backend 400; đúng mẫu nhưng không tồn tại → danh sách rỗng.
 */
export const getPosts = cache(
  async (page = 1, perPage = 8, cat?: string, q?: string): Promise<TPostList> =>
    apiGet('/posts', {
      schema: PostListResponse,
      tags: [cacheTags.posts],
      revalidate: q ? 0 : undefined,
      query: { page, perPage, cat, q },
    }),
);

/** `GET /posts/:slug` — tags `posts`, `post:<slug>`. Bài nháp/đã gỡ/slug cũ → 404 (`ApiNotFoundError`). */
export const getPost = cache(async (slug: string): Promise<TPost> =>
  apiGet(`/posts/${encodeURIComponent(slug)}`, {
    schema: Post,
    tags: [cacheTags.posts, cacheTags.post(slug)],
  }),
);

/** `GET /posts/slugs` — tag `posts`, sắp `updatedAt` giảm dần, có `noindex` (sitemap bỏ bài noindex). */
export const getPostSlugs = cache(async (): Promise<TPostSlug[]> => {
  const { items } = await apiGet('/posts/slugs', {
    schema: PostSlugsResponse,
    tags: [cacheTags.posts],
  });
  return items;
});

/** `GET /categories` — tag `categories` (backend gửi tag này cả khi số bài đổi). */
export const getCategories = cache(async (): Promise<TCategory[]> => {
  const { items } = await apiGet('/categories', {
    schema: CategoryListResponse,
    tags: [cacheTags.categories],
  });
  return items;
});
