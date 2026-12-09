# Content layer

Nội dung các trang landing (Trang chủ, Đội ngũ, Hành trình, Bài đăng — phần tĩnh, Đặt lịch) và thông tin chung của site đi qua một lớp duy nhất. Từ GĐ8, một phần nội dung lấy từ backend **`GET /public/v1/site`** (bản admin đã xuất bản); phần còn lại vẫn **tĩnh** trong repo. Chọn nguồn bằng **một file cấu hình** — không phải sửa trang hay component.

> Blog (danh sách, chi tiết bài) **không** đi qua content layer: luôn lấy từ backend qua `lib/api/posts.ts`.

## 1. Sơ đồ

```
content/pages/<slug>.ts ─┐                         ┌─ 'static' → nội dung tĩnh (không gọi mạng)
content/site.ts ─────────┤                         │
                         ├─► resolvePageContent ───┤
content/sources.config.ts┘    (content/resolve.ts) └─ 'api'    → GET /site qua lib/api/site.ts
                                     │                            (force-cache, tag site, 3600s)
                                     │                            → ghi đè FIELD backend có lên section tĩnh
                                     ▼                              (content/adapters/site-overrides.ts)
                     zod validate (schema đầy đủ) ──► getPageContent(slug)  ◄── app/<route>/page.tsx
                                                                                 generateMetadata
```

## 2. Quy tắc (bắt buộc — ESLint kiểm tra)

1. **Component trình bày chỉ nhận dữ liệu qua props.** File trong `components/**` không được import giá trị từ `@/content`, `@/lib/api`, `@/lib/env` (chỉ `import type` để khai báo props).
2. **Trang chỉ lấy nội dung landing qua `getPageContent(slug)` / `getSiteSettings()`** từ `@/content`. Không import `content/pages/*`, `content/site`, `content/adapters/*`.
3. **Mỗi section có đúng một schema zod** (`content/schemas/sections/*.ts`) — là hợp đồng chung cho nguồn tĩnh và API. Kiểu TypeScript suy ra từ schema (`SectionData<'home','hero'>`).
4. **Nội dung tĩnh được validate trước mỗi build** (`prebuild` → `npm run test:content`). Sai cấu trúc → build dừng, báo đúng field.
5. Mọi request tới backend đi qua `lib/api/client.ts` (`import 'server-only'`).

## 3. Bản đồ file

| File                                 | Vai trò                                                                     |
| ------------------------------------ | --------------------------------------------------------------------------- |
| `content/schemas/common.ts`          | Kiểu dùng chung: `Text`, `Href`, `Image`, `Photo`, `Cta`, `IconName`        |
| `content/schemas/seo.ts`             | `Seo` — dùng chung cho trang landing và bài viết                            |
| `content/schemas/site.ts`            | `SiteSettings` — header, footer, menu, liên hệ, giờ mở cửa                  |
| `content/schemas/sections/*.ts`      | Một schema mỗi section                                                      |
| `content/schemas/pages.ts`           | Ghép section thành schema trang                                             |
| `content/pages/<slug>.ts`            | Nội dung tĩnh (`satisfies PageInput<'<slug>'>`)                             |
| `content/site.ts`                    | Thông tin chung tĩnh                                                        |
| `content/sources.config.ts`          | **Nơi duy nhất chọn nguồn** static/api                                      |
| `content/adapters/static.ts`         | Nguồn tĩnh (`StaticSource`)                                                 |
| `content/adapters/api.ts`            | Nguồn backend (`ApiSource`): `GET /site`; 404 → `null` (dùng nội dung tĩnh) |
| `content/adapters/site-overrides.ts` | Hàm thuần: `/site` → phần ghi đè từng section và thông tin site             |
| `content/resolve.ts`                 | Lõi: đọc nguồn, áp phần ghi đè, validate                                    |
| `content/index.ts`                   | API công khai: `getPageContent`, `getSiteSettings`, kiểu dữ liệu            |
| `lib/api/client.ts`                  | `apiGet()` — base URL, token, timeout 8s, cache, tags, lỗi, zod             |
| `lib/api/site.ts` · `schemas.ts`     | `GET /site` và schema zod theo OpenAPI 1.9.1 của backend                    |
| `lib/api/tags.ts`                    | Tên tag revalidate (nguồn duy nhất)                                         |
| `mocks/server.mjs` · `handler.mjs`   | Mock backend `/public/v1` (dữ liệu `mocks/data/site.json`, `posts.json`)    |

## 4. Trang và section

| Slug (content layer) | URL công khai | Section (key → schema)                                                                                                                                                             |
| -------------------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `home`               | `/`           | `hero` → HeroSection · `stats` → StatsSection · `services` → ServicesSection · `process` → ProcessSection · `business` → BusinessBandSection · `latestPosts` → LatestPostsSection* |
| `team`               | `/doi-ngu`    | `hero` → PageHeroSection · `members` → TeamGridSection · `principles` → PrinciplesSection                                                                                          |
| `journey`            | `/hanh-trinh` | `hero` → PageHeroSection · `timeline` → TimelineSection · `ctaBanner` → CtaBannerSection                                                                                           |
| `posts`              | `/bai-dang`   | `hero` → PageHeroSection · `listing` → PostsListingSection*                                                                                                                        |
| `booking`            | `/dat-lich`   | `hero` → PageHeroSection · `form` → BookingFormSection · `contact` → BookingContactSection                                                                                         |

\* Chỉ là cấu hình/nhãn; danh sách bài lấy từ blog API.

Mỗi trang còn có `seo` (schema `Seo`). Thông tin chung (`SiteSettings`) có nguồn riêng `sources.site`.

Quy ước dữ liệu: tiêu đề xuống dòng bằng `\n`; ảnh chưa có → `image: null` (hiển thị placeholder gạch chéo kèm `label`); link nội bộ dùng **URL công khai tiếng Việt** (`/dat-lich`, không phải `/booking`) — test kiểm tra điều này.

## 5. Cấu hình nguồn

```ts
// content/sources.config.ts (hiện tại)
export const sources: SourcesConfig = {
  site: 'api',
  pages: {
    home: {
      default: 'static',
      seo: 'api',
      sections: { hero: 'api', stats: 'api', services: 'api' },
    },
    team: { default: 'static', sections: { members: 'api' } },
    journey: { default: 'static', sections: { timeline: 'api' } },
    posts: { default: 'static' },
    booking: { default: 'static' },
  },
};
```

- `default`: nguồn cho `seo` và mọi section không khai báo riêng. `seo`, `sections`: nguồn riêng; key sai → lỗi typecheck.
- Toàn `static` → content layer **không gọi `fetch`** → trang là SSG thuần. Có phần `api` → một request `GET /site` (tag `site`, revalidate 3600s) → trang tự thành ISR.
- Layout (header, footer) dùng `getSiteSettings()`; `site: 'api'` nên **mọi trang** gắn tag `site` — webhook `site` làm mới cả site.

### Backend sở hữu field nào (ghi đè lên nội dung tĩnh)

| Nội dung           | Field từ `GET /site`                                                                                                  | Giữ từ nội dung tĩnh                                             |
| ------------------ | --------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `home.hero`        | `h1a`, `h1b`, `h1hl` → `title = "h1a\nh1b h1hl."`, `highlight`; `lead`; nhãn `cta1`/`cta2`; `showEyebrow` + `eyebrow` | ảnh, chip "14+", link và icon của nút CTA                        |
| `home.stats`       | `stats` (`v`, `l`)                                                                                                    | tiêu đề ẩn                                                       |
| `home.services`    | `services` (icon, title, desc, time) — chỉ mục đang hiện                                                              | tiêu đề, đoạn dẫn, CTA "Nhận báo giá", neo `#dich-vu`            |
| `home.seo`         | `seoTitle`, `seoDesc` (trống → bản tĩnh)                                                                              | —                                                                |
| `team.members`     | `team` (name, role, since, bio, photo)                                                                                | tiêu đề ẩn                                                       |
| `journey.timeline` | `timeline` (media `photos` / `quote` / `none`)                                                                        | tiêu đề ẩn                                                       |
| `SiteSettings`     | `name`, `phone`, `email`, `hours`, `address` (trống → bản tĩnh)                                                       | menu, CTA header, footer, `openingHours` dạng cấu trúc, `mapUrl` |

Section backend không có (`process`, `business`, `principles`, form đặt lịch, hero trang con, CTA cuối Hành trình…) chỉ có nguồn `static`; đặt `'api'` cho chúng → `ContentSourceError`.

Eyebrow hero: nội dung tĩnh không khai báo → trạng thái mở cửa tự động (`OpenStatus`); từ backend: `showEyebrow=false` → ẩn, ngược lại hiện đúng chữ admin nhập. Icon dịch vụ không có trong registry → icon `wrench`. Danh sách rỗng (admin ẩn hết) → section không render.

## 6. Hành vi khi lỗi

| Tình huống                                                                | Kết quả                                                                                                               |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `GET /site` trả **404** (site chưa xuất bản lần nào)                      | Dùng **nội dung tĩnh**, log một dòng `[content] GET /site 404 …` — trang không vỡ                                     |
| Status khác 2xx (401, 429, 5xx), timeout 8s, mất kết nối, không phải JSON | `throw` (`ApiHttpError` kèm `code` của problem+json, `ApiTimeoutError`, `ApiNetworkError`, `ApiInvalidResponseError`) |
| Response sai schema, hoặc dữ liệu ghép vi phạm ràng buộc                  | `throw` kèm đường dẫn field — **không render nửa vời**                                                                |
| Section cấu hình `api` nhưng backend không sở hữu section đó              | `throw ContentSourceError`                                                                                            |

Vì lỗi được throw: lúc **build** → build dừng (không deploy bản rỗng); lúc **revalidate nền** → Next giữ bản cache tốt gần nhất. Log mỗi lỗi một dòng `[api] …`, không có token.

Ghi chú kỹ thuật (Next 16, đã kiểm trong `node_modules/next`): cache `fetch` là opt-in nên client đặt `cache: 'force-cache'` + `next: { revalidate, tags }`; Next bỏ `signal` khi revalidate nền nên timeout có thêm bộ hẹn giờ riêng; truyền `signal` tắt memoization của fetch nên các hàm API bọc React `cache()`.

## 7. Hợp đồng API

Nguồn sự thật: `lapbee-backend/openapi.json` (1.9.1), phần `/public/v1`. Schema zod tương ứng: `lib/api/schemas.ts`.

- `API_BASE_URL` = `<origin backend>/public/v1`; header `Authorization: Bearer lbp_…` (`API_TOKEN`).
- Route dùng: `GET /site`, `GET /categories`, `GET /posts?cat=&q=&page=&perPage=`, `GET /posts/:slug`, `GET /posts/slugs`.
- Lỗi RFC 9457 (`application/problem+json`, field `code`). Giới hạn 600 request/phút cho mỗi token + IP.
- Giờ hoạt động (1.9.x): `settings.hours` là chuỗi sẵn để hiện (footer, liên hệ); `settings.openingHours` (7 ngày mon → sun, hoặc `null`) → trạng thái "Đang nhận máy / Đã đóng cửa" và bảng 7 ngày ở trang Đặt lịch, tính ở client theo `openingHours.timezone` (`lib/opening-hours.ts`), không theo giờ máy người xem. `null` → không hiện bảng/trạng thái, không rơi về giờ tĩnh. `eyebrowShowHours` → eyebrow hero là `${eyebrow} · ${hours}`.
- Ảnh (`PublicImage`): Cloudinary (`res.cloudinary.com`, luôn được phép) hoặc `http://localhost:<port>/media-files/…` khi backend chạy local (host của `API_BASE_URL`).

## 8. Hướng dẫn: thêm một field/section lấy từ backend

1. Backend thêm field vào `GET /site` (và OpenAPI).
2. Cập nhật `SiteResponse` trong `lib/api/schemas.ts` + dữ liệu mock `mocks/data/site.json`.
3. Viết phần ghi đè trong `content/adapters/site-overrides.ts` (hàm `override(sectionTĩnh) → section`) + test trong `tests/content/site-overrides.test.ts`.
4. Đặt `'api'` cho section đó trong `content/sources.config.ts`.
5. Kiểm tra: `npm test`; `npm run dev:mock` (mock cổng 4010, dev cổng 3001); sửa `mocks/data/site.json`, gửi webhook `site` (`docs/WEBHOOK.md`) → tải lại trang thấy nội dung mới (bản standalone: lần đầu còn bản cũ, lần sau là bản mới).
6. Giả lập lỗi: `curl -X POST localhost:4010/__mock/fail -d '{"mode":"500"}'` (hoặc `timeout`, `bad-schema`, `down`) → trang **vẫn hiển thị bản cũ**; `-d '{"mode":null}'` để trả lại bình thường. Xoá tạm `mocks/data/site.json` → mock trả 404 → nội dung tĩnh.

**Quay lại static:** đổi dòng cấu hình. Nội dung tĩnh luôn phải hợp lệ (validate mỗi lần build), kể cả khi section đang lấy từ API — nó là bản dự phòng khi site chưa xuất bản.

## 9. Thêm section hoặc trang mới

1. Tạo schema trong `content/schemas/sections/<ten>.ts`.
2. Thêm key vào trang tương ứng trong `content/schemas/pages.ts` (hoặc thêm trang mới vào `PageSchemas` + `sources.pages` + `content/adapters/static.ts` + `lib/routes.ts`).
3. Viết nội dung trong `content/pages/<slug>.ts` — typecheck báo thiếu/sai field.
4. Viết component trong `components/sections/` nhận `SectionData<'<slug>', '<key>'>` qua props.
5. `npm test`.

## 10. Lệnh hữu ích

| Lệnh                   | Việc                                                                            |
| ---------------------- | ------------------------------------------------------------------------------- |
| `npm run test:content` | Validate nội dung tĩnh (chạy tự động trước build)                               |
| `npm test`             | Toàn bộ test: content layer, lib/api, mock server, webhook, khối bài            |
| `npm run mock`         | Mock backend `/public/v1` cổng 4010 (`MOCK_PORT`, `MOCK_FAIL`, `MOCK_DELAY_MS`) |
