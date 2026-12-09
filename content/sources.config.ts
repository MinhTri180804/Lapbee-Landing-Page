import type { PageSlug, SectionKey } from './schemas/pages';

/**
 * ┌──────────────────────────────────────────────────────────────────────────┐
 * │ NƠI DUY NHẤT chọn nguồn nội dung cho trang landing.                       │
 * │ 'static' → đọc từ content/pages/*.ts (SSG thuần, không gọi mạng)          │
 * │ 'api'    → ghi đè field backend có từ GET /site (ISR, tag site, 1h)       │
 * └──────────────────────────────────────────────────────────────────────────┘
 *
 * Backend (`/public/v1/site`, OpenAPI 1.9.1) có:
 *   - home: SEO, hero (chữ, nhãn nút, eyebrow, ảnh), số liệu, dịch vụ (tiêu đề + mục), quy trình,
 *     khối doanh nghiệp, tiêu đề + số bài của "Bài đăng mới";
 *   - team: SEO, hero, đội ngũ, nguyên tắc;  journey: SEO, hero, mốc hành trình, thẻ CTA;
 *   - thông tin liên hệ chung, giờ hoạt động (chuỗi `hours` + `openingHours` từng ngày).
 * Cách ghép từng field: content/adapters/site-overrides.ts. Link/icon nút và chip hero luôn tĩnh.
 * Trang posts, booking không có API (backend cố ý không quản nhãn giao diện) → chỉ 'static'.
 * Site chưa xuất bản (404) → mọi phần dùng nội dung tĩnh. Hướng dẫn: docs/CONTENT_LAYER.md
 */

export type ContentSource = 'static' | 'api';

export type PageSourceConfig<S extends PageSlug> = {
  /** Nguồn mặc định cho seo và mọi section không khai báo riêng. */
  default: ContentSource;
  /** Nguồn cho metadata SEO (mặc định theo `default`). */
  seo?: ContentSource;
  /** Nguồn riêng theo section. Key sai → lỗi khi typecheck. */
  sections?: Partial<Record<SectionKey<S>, ContentSource>>;
};

export type SourcesConfig = {
  /** Thông tin chung (header, footer, liên hệ): static → content/site.ts, api → GET /site. */
  site: ContentSource;
  pages: { [S in PageSlug]: PageSourceConfig<S> };
};

export const sources: SourcesConfig = {
  site: 'api',
  pages: {
    home: {
      default: 'static',
      seo: 'api',
      sections: {
        hero: 'api',
        stats: 'api',
        services: 'api',
        process: 'api',
        business: 'api',
        latestPosts: 'api',
      },
    },
    team: {
      default: 'static',
      seo: 'api',
      sections: { hero: 'api', members: 'api', principles: 'api' },
    },
    journey: {
      default: 'static',
      seo: 'api',
      sections: { hero: 'api', timeline: 'api', ctaBanner: 'api' },
    },
    posts: { default: 'static' },
    booking: { default: 'static' },
  },
};
