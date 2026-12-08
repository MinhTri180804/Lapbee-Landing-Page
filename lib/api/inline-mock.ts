import 'server-only';

import posts from '@/mocks/data/posts.json';
import site from '@/mocks/data/site.json';
import { createMockHandler } from '@/mocks/handler.mjs';

/**
 * MOCK_API_INLINE=true — trả dữ liệu mẫu ngay trong tiến trình Next, không gọi mạng.
 * Chỉ dùng cho bản preview/demo (vd. Vercel cho khách xem trước) khi chưa có backend thật.
 *
 * Dùng chung logic route với mock server (mocks/handler.mjs); dữ liệu JSON được đóng gói vào bản
 * build (import tĩnh) nên chạy được trên serverless. Ảnh bìa trỏ tới public/mock/images (cùng domain).
 * Response vẫn đi qua zod và xử lý lỗi y như backend thật (lib/api/client.ts).
 */
const DATA: Record<string, unknown> = {
  'posts.json': posts,
  'site.json': site,
};

const handle = createMockHandler({ load: async (path) => DATA[path] });

/** `url` là URL đầy đủ của API (vd. http://localhost:4010/public/v1/posts?…); bỏ tiền tố /public/v1. */
export async function inlineMockResponse(url: URL): Promise<Response> {
  const route = new URL(
    url.pathname.replace(/^.*?\/public\/v1(?=\/)/, '') + url.search,
    url.origin,
  );
  const { status, body } = await handle(route, (path) => `/mock${path}`);
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}
