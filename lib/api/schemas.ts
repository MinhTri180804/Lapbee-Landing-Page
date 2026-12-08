import { z } from 'zod';

import { DAYS } from '@/lib/opening-hours';

/**
 * Schema response của backend `/public/v1` — theo `lapbee-backend/openapi.json` 1.9.1
 * (backend là nguồn sự thật; tài liệu bàn giao: docs/PLAN.md GĐ8).
 * Mọi response đều qua zod: sai cấu trúc → `apiGet` throw, không render nửa vời.
 *
 * Chữ thuần (title, excerpt, kw, code, callout.title…) render như text React (tự escape).
 * Chỉ field tên `html` / `…Html` và ô bảng mang HTML (đã làm sạch ở backend, landing làm sạch
 * thêm một lần — components/blog/blocks).
 */

const IsoDate = z.iso.datetime({ offset: true });
const HttpUrl = z.url({ protocol: /^https?$/ });

/** Slug tiếng Việt không dấu: chữ thường, số, gạch ngang. */
export const PostSlug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'slug không hợp lệ');

/**
 * Ảnh từ thư viện media (`PublicImage`): `width`/`height` là kích thước biến thể đang dùng → truyền
 * thẳng vào next/image. URL tuyệt đối http(s); dữ liệu mẫu MOCK_API_INLINE dùng đường dẫn trong site.
 */
export const PublicImage = z.object({
  url: z.union([HttpUrl, z.string().regex(/^\/(?!\/)\S*$/, 'đường dẫn ảnh không hợp lệ')]),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  alt: z.string(),
});

export const PostCategory = z.object({
  slug: PostSlug,
  name: z.string().min(1),
});

/* ───────────────────────── GET /site ───────────────────────── */

/** Một ngày trong `openingHours` (backend đã điền sẵn giờ và lý do). */
export const OpeningDay = z.object({
  day: z.enum(DAYS),
  isOpen: z.boolean(),
  /** "HH:MM" (phút bất kỳ, `close > open`); null khi nghỉ. */
  open: z.string().nullable(),
  close: z.string().nullable(),
  /** Rỗng khi mở cửa hoặc không ghi lý do. */
  closedReason: z.string(),
});

/** Giờ hoạt động từng ngày; `timezone` luôn `Asia/Ho_Chi_Minh`; đúng 7 ngày mon → sun. */
export const OpeningHours = z.object({
  timezone: z.string(),
  days: z.array(OpeningDay).length(7),
});

export const SiteResponse = z.object({
  settings: z.object({
    name: z.string(),
    phone: z.string(),
    email: z.string(),
    /** Chuỗi sẵn để hiện: admin tự gõ, hoặc backend tự sinh từ `openingHours`; rỗng khi chưa cấu hình. */
    hours: z.string(),
    /** null khi admin chưa cấu hình → không hiện bảng ngày / trạng thái. */
    openingHours: OpeningHours.nullable(),
    address: z.string(),
    seoTitle: z.string(),
    seoDesc: z.string(),
    showEyebrow: z.boolean(),
    eyebrow: z.string(),
    /** Nối `hours` vào sau `eyebrow`: `${eyebrow} · ${hours}`. */
    eyebrowShowHours: z.boolean(),
    /** Tiêu đề hero: dòng 1, dòng 2 (trước từ tô vàng), từ tô vàng. */
    h1a: z.string(),
    h1b: z.string(),
    h1hl: z.string(),
    lead: z.string(),
    /** Chỉ là NHÃN nút; link do landing quyết (cta1 → /dat-lich, cta2 → #dich-vu). */
    cta1: z.string(),
    cta2: z.string(),
    stats: z.array(z.object({ v: z.string(), l: z.string() })),

    /* Mọi field dưới đây luôn có mặt: `""` / `[]` khi admin chưa nhập. Danh sách không giới hạn số mục. */
    /** Ảnh bên phải hero (biến thể portrait); null = chưa có ảnh → placeholder + `heroImageLabel`. */
    heroImage: PublicImage.nullable(),
    heroImageLabel: z.string(),

    /** Khối doanh nghiệp (trang chủ). `bizCta` chỉ là NHÃN nút. */
    bizEyebrow: z.string(),
    bizTitle: z.string(),
    bizLead: z.string(),
    bizCta: z.string(),
    showBizPhone: z.boolean(),
    bizPoints: z.array(z.string()),

    /** Quy trình (trang chủ). Mỗi bước: `title` khác rỗng; `desc`, `badge` có thể rỗng. */
    processEyebrow: z.string(),
    processTitle: z.string(),
    processLead: z.string(),
    processCta: z.string(),
    processSteps: z.array(
      z.object({ icon: z.string(), title: z.string(), desc: z.string(), badge: z.string() }),
    ),

    /** Tiêu đề khối Dịch vụ và Bài đăng mới (trang chủ). */
    servicesTitle: z.string(),
    servicesIntro: z.string(),
    servicesCta: z.string(),
    postsTitle: z.string(),
    postsCta: z.string(),
    postsCount: z.number().int().min(1).max(6),

    /** Trang Đội ngũ. Mỗi nguyên tắc: `title` khác rỗng; `desc`, `proof` có thể rỗng. */
    teamSeoTitle: z.string(),
    teamSeoDesc: z.string(),
    teamEyebrow: z.string(),
    teamTitle: z.string(),
    teamLead: z.string(),
    principlesLabel: z.string(),
    principlesTitle: z.string(),
    principlesIntro: z.string(),
    principles: z.array(
      z.object({ icon: z.string(), title: z.string(), desc: z.string(), proof: z.string() }),
    ),

    /** Trang Hành trình. */
    journeySeoTitle: z.string(),
    journeySeoDesc: z.string(),
    journeyEyebrow: z.string(),
    journeyTitle: z.string(),
    journeyLead: z.string(),
    journeyCtaTitle: z.string(),
    journeyCta: z.string(),
  }),
  /** Chỉ mục đang hiển thị, đã sắp. `icon` thuộc danh sách cố định của admin. */
  services: z.array(
    z.object({ icon: z.string(), title: z.string(), desc: z.string(), time: z.string() }),
  ),
  team: z.array(
    z.object({
      name: z.string(),
      role: z.string(),
      since: z.number().int(),
      bio: z.string(),
      photo: PublicImage.nullable(),
    }),
  ),
  /** Sắp theo năm tăng dần. */
  timeline: z.array(
    z.object({
      year: z.string(),
      title: z.string(),
      body: z.string(),
      media: z.enum(['photos', 'quote', 'none']),
      quote: z.object({ text: z.string(), by: z.string(), role: z.string() }).nullable(),
      /** Phần tử đầu hiển thị lớn; `image: null` = ô chưa có ảnh (placeholder + nhãn). */
      photos: z.array(z.object({ label: z.string(), image: PublicImage.nullable() })),
    }),
  ),
  publishedAt: IsoDate,
});

/* ─────────────────── GET /posts, /posts/:slug ─────────────────── */

export const PostSummary = z.object({
  slug: PostSlug,
  title: z.string().min(1),
  excerpt: z.string(),
  /** Ngày hiển thị `YYYY-MM-DD` (null → dùng `publishedAt`). */
  date: z.iso.date().nullable(),
  featured: z.boolean(),
  /** Từ khoá chính (chữ thuần). */
  kw: z.string(),
  category: PostCategory,
  /** Không bắt buộc ảnh bìa → null hiển thị placeholder. */
  cover: PublicImage.nullable(),
  readingMinutes: z.number().int().min(1),
  publishedAt: IsoDate,
  updatedAt: IsoDate,
});

/** `GET /posts?cat=&q=&page=&perPage=` — `featured` lên đầu, rồi `publishedAt` giảm dần. */
export const PostListResponse = z.object({
  items: z.array(PostSummary),
  total: z.number().int().min(0),
  page: z.number().int().min(1),
  perPage: z.number().int().min(1),
  /** 0 khi không có bài. */
  totalPages: z.number().int().min(0),
});

/** Mục danh sách (lồng tối đa 3 cấp; `checked` chỉ có khi checklist). */
export type TListItem = { html: string; checked?: boolean; items: TListItem[] };
const ListItem: z.ZodType<TListItem> = z.lazy(() =>
  z.object({ html: z.string(), checked: z.boolean().optional(), items: z.array(ListItem) }),
);

/** 10 loại khối nội dung đã chuẩn hoá (`PublicBlock`, schemaVersion 1). */
export const PublicBlock = z.discriminatedUnion('type', [
  z.object({ type: z.literal('paragraph'), html: z.string() }),
  z.object({
    type: z.literal('heading'),
    level: z.union([z.literal(2), z.literal(3), z.literal(4)]),
    html: z.string(),
    /** Duy nhất trong bài → `id` của heading, dùng cho mục lục. */
    anchor: z.string().min(1).max(200),
  }),
  z.object({
    type: z.literal('list'),
    style: z.enum(['ordered', 'unordered', 'checklist']),
    start: z.number().int().optional(),
    counterType: z.string().optional(),
    items: z.array(ListItem),
  }),
  z.object({ type: z.literal('quote'), html: z.string(), captionHtml: z.string().optional() }),
  z.object({
    type: z.literal('image'),
    image: PublicImage,
    captionHtml: z.string().optional(),
    stretched: z.boolean(),
  }),
  z.object({ type: z.literal('divider') }),
  /** `code` là CHỮ THUẦN. `language` thuộc danh sách đóng của backend (không có → plaintext). */
  z.object({ type: z.literal('code'), language: z.string(), code: z.string() }),
  z.object({
    type: z.literal('table'),
    withHeadings: z.boolean(),
    /** Mỗi ô là HTML nội dòng. */
    rows: z.array(z.array(z.string())),
  }),
  /** `variant`: info | tip | warning | danger (giá trị lạ → info khi hiển thị). `title` là chữ thuần. */
  z.object({
    type: z.literal('callout'),
    variant: z.string(),
    title: z.string(),
    html: z.string(),
  }),
  /** `embedUrl` do backend dựng từ service + id; landing vẫn kiểm host trước khi nhúng. */
  z.object({
    type: z.literal('embed'),
    service: z.string(),
    id: z.string(),
    embedUrl: HttpUrl,
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    captionHtml: z.string().optional(),
  }),
]);

export const Post = PostSummary.extend({
  content: z.object({ schemaVersion: z.literal(1), blocks: z.array(PublicBlock) }),
  seo: z.object({ title: z.string(), description: z.string(), noindex: z.boolean() }),
});

/** `GET /posts/slugs` — sắp `updatedAt` giảm dần; sitemap bỏ bài `noindex`. */
export const PostSlugsResponse = z.object({
  items: z.array(z.object({ slug: PostSlug, updatedAt: IsoDate, noindex: z.boolean() })),
});

/** `GET /categories` — theo thứ tự hiển thị; `count` = số bài đã xuất bản. */
export const CategoryListResponse = z.object({
  items: z.array(
    PostCategory.extend({
      id: z.string(),
      description: z.string(),
      count: z.number().int().min(0),
    }),
  ),
});

/** Lỗi RFC 9457 (`application/problem+json`). Dựa vào `code` (ổn định), không dựa vào `detail`. */
export const Problem = z.object({
  status: z.number().int(),
  code: z.string(),
  title: z.string().optional(),
  detail: z.string().optional(),
});

export type TPublicImage = z.infer<typeof PublicImage>;
export type TSiteResponse = z.infer<typeof SiteResponse>;
export type TPostSummary = z.infer<typeof PostSummary>;
export type TPostList = z.infer<typeof PostListResponse>;
export type TPost = z.infer<typeof Post>;
export type TPublicBlock = z.infer<typeof PublicBlock>;
export type TPostSlug = z.infer<typeof PostSlugsResponse>['items'][number];
export type TCategory = z.infer<typeof CategoryListResponse>['items'][number];
