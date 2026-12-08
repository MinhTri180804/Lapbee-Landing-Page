/**
 * Chạy mocks/server.mjs thật (cổng ngẫu nhiên) và gọi qua content layer + lib/api,
 * để kiểm tra apiSource chạy được với mock và các tình huống backend lỗi.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { apiSource } from '@/content/adapters/api';
import { staticSource } from '@/content/adapters/static';
import { resolvePageContent } from '@/content/resolve';
import { ApiHttpError, ApiNetworkError, ApiNotFoundError, ApiTimeoutError } from '@/lib/api/errors';
import { getCategories, getPost, getPostSlugs, getPosts } from '@/lib/api/posts';

const SERVER = fileURLToPath(new URL('../../mocks/server.mjs', import.meta.url));
let child: ChildProcess;
let baseUrl: string;

async function setFail(mode: string | null) {
  const res = await fetch(`${baseUrl}/__mock/fail`, {
    method: 'POST',
    body: JSON.stringify({ mode }),
  });
  expect(res.ok).toBe(true);
}

beforeAll(async () => {
  child = spawn(process.execPath, [SERVER], { env: { ...process.env, MOCK_PORT: '0' } });
  baseUrl = await new Promise<string>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('mock server không khởi động')), 5000);
    child.stdout!.on('data', (chunk: Buffer) => {
      const match = /listening on (http:\/\/[\d.]+:\d+)/.exec(chunk.toString());
      if (match) {
        clearTimeout(timer);
        resolve(match[1]!);
      }
    });
  });
});

afterAll(() => {
  child?.kill();
});

afterEach(async () => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  await setFail(null);
});

const homeWithHeroFromApi = () =>
  resolvePageContent(
    'home',
    { default: 'static', sections: { hero: 'api' } },
    { staticSource, apiSource },
  );

describe('apiSource + mock server', () => {
  it('home.hero lấy từ GET /public/v1/site của mock (giữ ảnh, chip tĩnh)', async () => {
    vi.stubEnv('API_BASE_URL', `${baseUrl}/public/v1`);
    const page = await homeWithHeroFromApi();
    expect(page.sections.hero.title).toBe('Máy hỏng,\nđã có LAPBEE.');
    expect(page.sections.hero.eyebrow).toEqual({ text: expect.stringContaining('Đang nhận máy') });
    expect(page.sections.hero.chip).toBeDefined();
    expect(page.sections.services.title).toBe('Dịch vụ'); // section khác vẫn static
  });

  it('ảnh từ mock là URL tuyệt đối tới mock (như backend local /media-files)', async () => {
    vi.stubEnv('API_BASE_URL', `${baseUrl}/public/v1`);
    const page = await resolvePageContent(
      'journey',
      { default: 'static', sections: { timeline: 'api' } },
      { staticSource, apiSource },
    );
    expect(page.sections.timeline.chapters[1]!.photos[0]!.image!.src).toMatch(
      /^http:\/\/127\.0\.0\.1:\d+\/images\/cover-placeholder\.webp$/,
    );
  });

  it('mock trả 500 → throw ApiHttpError', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubEnv('API_BASE_URL', `${baseUrl}/public/v1`);
    await setFail('500');
    await expect(homeWithHeroFromApi()).rejects.toBeInstanceOf(ApiHttpError);
  });

  it('mock trả sai schema → throw', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubEnv('API_BASE_URL', `${baseUrl}/public/v1`);
    await setFail('bad-schema');
    await expect(homeWithHeroFromApi()).rejects.toThrow(/sai schema/);
  });

  it('mock treo → ApiTimeoutError', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubEnv('API_BASE_URL', `${baseUrl}/public/v1`);
    vi.stubEnv('BACKEND_TIMEOUT_MS', '300');
    await setFail('timeout');
    await expect(homeWithHeroFromApi()).rejects.toBeInstanceOf(ApiTimeoutError);
  });

  it('backend chết (đóng kết nối) → ApiNetworkError', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubEnv('API_BASE_URL', `${baseUrl}/public/v1`);
    await setFail('down');
    await expect(homeWithHeroFromApi()).rejects.toBeInstanceOf(ApiNetworkError);
  });
});

describe('blog API (lib/api/posts) + mock server', () => {
  it('getPosts: perPage, cat, q không dấu; featured lên đầu; bỏ bài nháp', async () => {
    vi.stubEnv('API_BASE_URL', `${baseUrl}/public/v1`);
    const first = await getPosts(1, 6);
    expect(first).toMatchObject({ total: 18, page: 1, perPage: 6, totalPages: 3 });
    expect(first.items[0]!.featured).toBe(true);
    expect(first.items.some((p) => p.slug === 'ban-nhap-chua-dang')).toBe(false);
    expect(first.items[0]!.cover!.url).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/images\//);

    const tips = await getPosts(1, 6, 'meo-hay');
    expect(tips.items.every((p) => p.category.slug === 'meo-hay')).toBe(true);

    const search = await getPosts(1, 6, undefined, 'pin laptop');
    expect(search.items.map((p) => p.slug)).toContain('5-dau-hieu-pin-laptop-can-duoc-thay');
    expect((await getPosts(1, 6, undefined, 've sinh')).total).toBeGreaterThan(0);

    const empty = await getPosts(1, 6, 'khong-co-chuyen-muc');
    expect(empty).toMatchObject({ items: [], total: 0, totalPages: 0 });
  });

  it('cat sai mẫu slug → 400 VALIDATION_FAILED (ApiHttpError có code)', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubEnv('API_BASE_URL', `${baseUrl}/public/v1`);
    const error = await getPosts(1, 6, 'Sai_Mau').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiHttpError);
    expect((error as ApiHttpError).code).toBe('VALIDATION_FAILED');
  });

  it('getPost: khối nội dung; bài nháp / không tồn tại → 404', async () => {
    vi.stubEnv('API_BASE_URL', `${baseUrl}/public/v1`);
    const post = await getPost('chuan-bi-gi-truoc-khi-mang-may-di-sua');
    const evil = await getPost('mau-kiem-tra-sanitize-html');
    const types = new Set([...post.content.blocks, ...evil.content.blocks].map((b) => b.type));
    expect(types.size).toBe(10);
    await expect(getPost('ban-nhap-chua-dang')).rejects.toBeInstanceOf(ApiNotFoundError);
    await expect(getPost('khong-ton-tai')).rejects.toBeInstanceOf(ApiNotFoundError);
  });

  it('getPostSlugs có noindex; getCategories đếm đúng', async () => {
    vi.stubEnv('API_BASE_URL', `${baseUrl}/public/v1`);
    const slugs = await getPostSlugs();
    expect(slugs).toHaveLength(18);
    expect(slugs.filter((s) => s.noindex).map((s) => s.slug)).toEqual([
      'mau-kiem-tra-sanitize-html',
    ]);
    const cats = await getCategories();
    expect(cats.map((c) => c.slug)).toEqual(['huong-dan', 'meo-hay', 'tin-tuc', 'khuyen-mai']);
    expect(cats.reduce((n, c) => n + c.count, 0)).toBe(18);
  });

  it('mock trả sai schema → getPost throw', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubEnv('API_BASE_URL', `${baseUrl}/public/v1`);
    await setFail('bad-schema');
    await expect(getPost('5-dau-hieu-pin-laptop-can-duoc-thay')).rejects.toThrow(/sai schema/);
  });
});
