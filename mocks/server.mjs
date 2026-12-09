#!/usr/bin/env node
/**
 * Mock backend cho dev/test — Node thuần, không dependency.
 *
 *   node mocks/server.mjs                 # cổng 4010 (MOCK_PORT để đổi; 0 = cổng ngẫu nhiên)
 *
 * Mô phỏng backend `/public/v1` (lapbee-backend OpenAPI 1.9.1). API_BASE_URL = http://localhost:4010/public/v1
 *   GET  /health                          → { ok: true }
 *   GET  /public/v1/site                  → mocks/data/site.json (404 NOT_FOUND nếu không có file)
 *   GET  /public/v1/categories            → { items: { id, slug, name, description, count }[] }
 *   GET  /public/v1/posts?cat=&q=&page=&perPage=  → { items, total, page, perPage, totalPages }
 *   GET  /public/v1/posts/slugs           → { items: { slug, updatedAt, noindex }[] }
 *   GET  /public/v1/posts/:slug           → Post (khối nội dung); bài không published → 404
 *   GET  /images/<file>.webp              → ảnh trong mocks/data/images/
 * Lỗi: application/problem+json `{ type, title, status, code, detail }` như backend. Không kiểm token.
 *
 * Dữ liệu mẫu đặc biệt trong posts.json: `chuan-bi-gi-truoc-khi-mang-may-di-sua` (đủ 10 loại khối),
 * `mau-kiem-tra-sanitize-html` (HTML độc hại, noindex), `ban-nhap-chua-dang` (draft → 404).
 *
 * Giả lập sự cố (dùng để kiểm tra "API lỗi → giữ cache cũ"):
 *   MOCK_FAIL=500|timeout|bad-schema|down   khi khởi động, hoặc lúc đang chạy:
 *   curl -X POST localhost:4010/__mock/fail -d '{"mode":"500"}'   (mode null = bình thường)
 *   MOCK_DELAY_MS=300                       thêm độ trễ cho mọi response
 *
 * Route JSON nằm ở mocks/handler.mjs (dùng chung với MOCK_API_INLINE). Ở đây: HTTP, ảnh, giả lập lỗi.
 * Dữ liệu đọc lại từ đĩa mỗi request → sửa file JSON là thấy ngay (để thử revalidate).
 */
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createMockHandler } from './handler.mjs';

const DATA_DIR = join(dirname(fileURLToPath(import.meta.url)), 'data');
const PORT = Number(process.env.MOCK_PORT ?? 4010);
const DELAY_MS = Number(process.env.MOCK_DELAY_MS ?? 0);
const FAIL_MODES = new Set(['500', 'timeout', 'bad-schema', 'down']);

let failMode = FAIL_MODES.has(process.env.MOCK_FAIL ?? '') ? process.env.MOCK_FAIL : null;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function send(res, status, body) {
  const type = status >= 400 ? 'application/problem+json' : 'application/json';
  res.writeHead(status, { 'Content-Type': `${type}; charset=utf-8` });
  res.end(JSON.stringify(body));
}

async function readJson(relativePath) {
  try {
    return JSON.parse(await readFile(join(DATA_DIR, relativePath), 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return undefined;
    throw error;
  }
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf8');
}

// Route JSON dùng chung với chế độ MOCK_API_INLINE (mocks/handler.mjs).
const handle = createMockHandler({ load: readJson });

async function route(req, res, url) {
  if (req.method === 'POST' && url.pathname === '/__mock/fail') {
    const { mode = null } = JSON.parse((await readBody(req)) || '{}');
    if (mode !== null && !FAIL_MODES.has(mode))
      return send(res, 400, { error: 'mode không hợp lệ' });
    failMode = mode;
    return send(res, 200, { failMode });
  }
  if (req.method !== 'GET') return send(res, 405, { error: 'Method not allowed' });
  if (url.pathname === '/health') return send(res, 200, { ok: true, failMode });

  if (failMode === 'down') {
    req.socket.destroy(); // giả lập backend chết: đóng kết nối không trả lời
    return;
  }
  if (failMode === 'timeout') return; // không bao giờ trả lời
  if (failMode === '500') {
    return send(res, 500, {
      type: 'about:blank',
      title: 'INTERNAL',
      status: 500,
      code: 'INTERNAL',
      detail: 'Mock lỗi 500',
    });
  }
  if (failMode === 'bad-schema') return send(res, 200, { items: 42, settings: null });

  const image = url.pathname.match(/^\/images\/([a-z0-9-]+\.webp)$/);
  if (image) {
    try {
      const file = await readFile(join(DATA_DIR, 'images', image[1]));
      res.writeHead(200, { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=3600' });
      return res.end(file);
    } catch {
      return send(res, 404, { error: 'Not found' });
    }
  }
  const PREFIX = '/public/v1';
  if (!url.pathname.startsWith(`${PREFIX}/`)) {
    return send(res, 404, {
      type: 'about:blank',
      title: 'NOT_FOUND',
      status: 404,
      code: 'NOT_FOUND',
      detail: 'Không tìm thấy.',
    });
  }
  const route = new URL(url.pathname.slice(PREFIX.length) + url.search, 'http://mock');
  // Ảnh: URL tuyệt đối theo origin client đã gọi (như backend thật trả URL CDN / media-files).
  const origin = `http://${req.headers.host ?? `127.0.0.1:${PORT}`}`;
  const { status, body } = await handle(route, (path) => `${origin}${path}`);
  return send(res, status, body);
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const started = Date.now();
  res.on('finish', () => {
    console.log(
      `[mock] ${req.method} ${url.pathname}${url.search} → ${res.statusCode} ${Date.now() - started}ms`,
    );
  });
  try {
    if (DELAY_MS > 0) await sleep(DELAY_MS);
    await route(req, res, url);
  } catch (error) {
    console.error('[mock] lỗi:', error);
    if (!res.headersSent) send(res, 500, { error: 'Mock server error' });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  const { port } = server.address();
  // Dòng này được test đọc để biết cổng khi MOCK_PORT=0.
  console.log(
    `[mock] listening on http://127.0.0.1:${port}${failMode ? ` (fail=${failMode})` : ''}`,
  );
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
