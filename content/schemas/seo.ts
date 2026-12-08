import { z } from 'zod';

import { Text } from './common';

/**
 * SEO của một trang — dùng chung cho trang landing (content layer) và bài viết (blog API).
 * Khớp hợp đồng `Seo` trong brief: { title, description, ogImage?, canonical?, noindex? }.
 */
export const Seo = z.object({
  // Giới hạn cứng rộng: dữ liệu từ admin dài hơn khuyến nghị không làm vỡ trang.
  // Khuyến nghị (title ≤ 70, description ≤ 200) kiểm cho nội dung tĩnh ở tests/content.
  title: Text.max(300),
  description: Text.max(500),
  /** URL ảnh Open Graph (https://… hoặc /đường-dẫn trong public/). */
  ogImage: z
    .string()
    .refine((v) => v.startsWith('/') || v.startsWith('https://'))
    .optional(),
  /** Đường dẫn hoặc URL canonical. Bỏ trống → dùng URL công khai của trang. */
  canonical: z.string().optional(),
  noindex: z.boolean().optional(),
});

export type TSeo = z.infer<typeof Seo>;
