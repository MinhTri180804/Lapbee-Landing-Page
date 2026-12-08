# Webhook làm mới cache (`POST /api/revalidate`)

Backend LAPBEE gọi endpoint này mỗi khi nội dung công khai đổi, để landing làm mới các trang liên quan **không cần build lại**. Hợp đồng do backend định nghĩa (`lapbee-backend/README.md`, mục "Hợp đồng webhook"; `openapi.json` → `info.description`). Code: `app/api/revalidate/route.ts`, `lib/revalidate/*`.

Không có webhook (hoặc webhook lỗi) thì trang vẫn tự làm mới sau tối đa **3600 giây**, chỉ chậm hơn.

## 1. Cấu hình

| Bên     | Biến                      | Giá trị                                                                                   |
| ------- | ------------------------- | ----------------------------------------------------------------------------------------- |
| Backend | `FRONTEND_REVALIDATE_URL` | `https://<domain landing>/api/revalidate` (local: `http://localhost:3001/api/revalidate`) |
| Backend | `REVALIDATE_SECRET`       | Chuỗi ngẫu nhiên ≥ 32 ký tự (`openssl rand -hex 32`)                                      |
| Landing | `REVALIDATE_SECRET`       | **Giống hệt** giá trị bên backend                                                         |

Backend cần chạy **tiến trình worker** (`npm run start:worker`) thì mới gửi webhook. Lần gửi thất bại xem ở `GET /admin/v1/delivery/failures`.

## 2. Request backend gửi

```http
POST /api/revalidate
Content-Type: application/json
X-Lapbee-Timestamp: 1764730000
X-Lapbee-Signature: sha256=<hex>

{"id":"0192…","occurredAt":"2026-12-03T03:04:05.000Z","tags":["categories","post:mua-he","posts"]}
```

- `X-Lapbee-Signature` = `sha256=` + hex của `HMAC-SHA256(REVALIDATE_SECRET, timestamp + "." + rawBody)`, tính trên **raw body** đúng như nhận được.
- Tối đa 50 tag mỗi request. Thay đổi trong 2 giây được gom thành một request.

## 3. Landing xử lý

1. Đọc raw body (tối đa 32 KB, quá → 413).
2. Kiểm chữ ký bằng `timingSafeEqual`; thiếu header, sai chữ ký, timestamp lệch quá **300 giây** → **401**.
3. Validate body bằng zod (`id`, `occurredAt`, `tags` 1–50, tag dạng `[a-z0-9][a-z0-9:_-]*`) → sai **400**.
4. `id` đã xử lý gần đây → **200** `{ revalidated: false, duplicate: true }` (không làm mới lại).
5. `revalidateTag(tag, 'max')` cho từng tag (bỏ trùng) → **200** `{ revalidated: true, id, tags, now }`.

Thiếu `REVALIDATE_SECRET` ở landing → **503** (lỗi cấu hình; backend sẽ thử lại). Method khác `POST` → **405**. Không bao giờ trả 5xx cho lỗi do request (backend thử lại tới 10 lần với 5xx/408/429). Log một dòng mỗi request, không có secret hay chữ ký.

**Vì sao `'max'`:** Next 16 đánh dấu dữ liệu cũ; request kế tiếp vẫn nhận bản cũ trong lúc bản mới dựng ở nền, và bản mới chỉ thay khi dựng **thành công** — backend lỗi đúng lúc đó thì trang cũ vẫn còn. Hệ quả: sau webhook, **lần tải đầu tiên còn thấy nội dung cũ**, lần sau thấy nội dung mới (kể cả bài vừa gỡ: lần đầu còn hiện, lần sau 404).

**Chống trùng `id`:** nhớ trong bộ nhớ từng instance (1000 id, 24 giờ). Passenger chạy nhiều instance nên id trùng có thể tới instance khác — vô hại, chỉ làm mới thêm một lần.

## 4. Tag và trang được làm mới

| Tag           | Backend gửi khi                                                             | Landing làm mới                                                                                                   |
| ------------- | --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `site`        | Admin xuất bản site                                                         | Mọi trang (header/footer, liên hệ) và các section lấy từ `GET /site`: hero, số liệu, dịch vụ, đội ngũ, hành trình |
| `posts`       | Bài được xuất bản, gỡ, sửa khi đang xuất bản, xoá khi đang xuất bản         | Danh sách bài, phân trang, chuyên mục, "Bài đăng mới" ở trang chủ, sitemap                                        |
| `post:<slug>` | Như trên, cho slug của bài (khi đổi slug: cả slug cũ; khi xoá: mọi slug cũ) | Trang chi tiết bài                                                                                                |
| `categories`  | Số bài đổi; chuyên mục được tạo, sửa, xoá                                   | Bộ lọc chuyên mục và số bài, trang chuyên mục, sitemap                                                            |

Tên tag ở landing: `lib/api/tags.ts` (nguồn duy nhất). Landing không dùng `pages` / `page:<slug>` (backend không có).

## 5. Thử

```bash
# Gửi webhook có ký (giả lập backend)
REVALIDATE_SECRET=<secret> node scripts/send-webhook.mjs http://localhost:3001/api/revalidate site posts
# Gửi trùng id / quá hạn
WEBHOOK_ID=evt-1 REVALIDATE_SECRET=<secret> node scripts/send-webhook.mjs <url> site
WEBHOOK_SKEW=-400 REVALIDATE_SECRET=<secret> node scripts/send-webhook.mjs <url> site   # → 401
```

Ở chế độ `next dev` trang luôn render mới mỗi request; muốn thấy đúng hành vi cache, chạy bản build (`npm run build:mock` rồi `node .next/standalone/server.js`). Test tự động: `tests/revalidate/webhook.test.ts` (chữ ký đúng/sai/quá hạn, trùng `id`, body sai, thiếu secret).
