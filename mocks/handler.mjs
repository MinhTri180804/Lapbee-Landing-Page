/**
 * Logic route JSON của mock backend, mô phỏng `/public/v1` (lapbee-backend OpenAPI 1.9.1).
 * Dùng chung cho:
 *   - mocks/server.mjs (HTTP server cổng 4010, đọc dữ liệu từ đĩa mỗi request)
 *   - lib/api/inline-mock.ts (MOCK_API_INLINE=true: dữ liệu đóng gói sẵn, không cần mạng —
 *     dùng cho bản preview/demo như Vercel khi chưa có backend thật)
 *
 * Hàm thuần: nhận đường dẫn (KHÔNG có tiền tố /public/v1) + dữ liệu, trả `{ status, body }`.
 * Lỗi theo RFC 9457 như backend: `{ type, title, status, code, detail }`.
 * Kiểu khai báo: mocks/handler.d.mts.
 */

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const ok = (body) => ({ status: 200, body });
const problem = (status, code, detail) => ({
  status,
  body: { type: 'about:blank', title: code, status, code, detail },
});
const notFound = () => problem(404, 'NOT_FOUND', 'Không tìm thấy.');

const normalize = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase();

/** Đổi mọi `{ url: "/…" }` trong dữ liệu (ảnh) thành URL trả cho client. */
function withImageUrls(value, imageUrl) {
  if (Array.isArray(value)) return value.map((v) => withImageUrls(v, imageUrl));
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] =
        k === 'url' && typeof v === 'string' && v.startsWith('/')
          ? imageUrl(v)
          : withImageUrls(v, imageUrl);
    }
    return out;
  }
  return value;
}

function intParam(searchParams, name, { fallback, min, max }) {
  const raw = searchParams.get(name);
  if (raw === null) return fallback;
  const n = Number(raw);
  return Number.isInteger(n) && n >= min && n <= max ? n : undefined;
}

/**
 * @param {object} options
 * @param {(relativePath: string) => Promise<unknown | undefined>} options.load
 *   Đọc file trong mocks/data ("posts.json", "site.json"); không có → undefined.
 */
export function createMockHandler({ load }) {
  /** Chỉ các field của PostSummary (danh sách không trả nội dung bài). */
  const toSummary = (p) => ({
    slug: p.slug,
    title: p.title,
    excerpt: p.excerpt,
    date: p.date,
    featured: p.featured,
    kw: p.kw,
    category: p.category,
    cover: p.cover,
    readingMinutes: p.readingMinutes,
    publishedAt: p.publishedAt,
    updatedAt: p.updatedAt,
  });
  const toPost = (p) => ({ ...toSummary(p), content: p.content, seo: p.seo });

  const data = async () => (await load('posts.json')) ?? { categories: [], items: [] };

  /** Bài đã xuất bản (backend không bao giờ trả bài nháp/đã gỡ). */
  const published = async () => (await data()).items.filter((p) => p.status === 'published');

  /** `featured` lên đầu, rồi `publishedAt` giảm dần — như backend. */
  const byFeaturedThenNewest = (a, b) =>
    Number(b.featured) - Number(a.featured) || b.publishedAt.localeCompare(a.publishedAt);

  async function listPosts(searchParams) {
    const page = intParam(searchParams, 'page', { fallback: 1, min: 1, max: 100000 });
    const perPage = intParam(searchParams, 'perPage', { fallback: 8, min: 1, max: 50 });
    const cat = searchParams.get('cat');
    const q = searchParams.get('q');
    if (page === undefined || perPage === undefined || (cat !== null && !SLUG.test(cat))) {
      return problem(400, 'VALIDATION_FAILED', 'Tham số không hợp lệ.');
    }
    const filtered = (await published())
      .filter((p) => !cat || p.category.slug === cat)
      .filter((p) => !q || normalize(`${p.title} ${p.excerpt}`).includes(normalize(q)))
      .sort(byFeaturedThenNewest);
    const total = filtered.length;
    const slice = filtered.slice((page - 1) * perPage, page * perPage);
    return ok({
      items: slice.map(toSummary),
      total,
      page,
      perPage,
      totalPages: Math.ceil(total / perPage),
    });
  }

  async function listCategories() {
    const { categories } = await data();
    const posts = await published();
    return ok({
      items: categories.map((c) => ({
        ...c,
        count: posts.filter((p) => p.category.slug === c.slug).length,
      })),
    });
  }

  /**
   * GET một đường dẫn JSON của mock.
   * @param {URL} url  chỉ dùng pathname + searchParams
   * @param {(path: string) => string} imageUrl  URL ảnh trả về cho client
   * @returns {Promise<{ status: number, body: unknown }>}
   */
  return async function handle(url, imageUrl) {
    const { pathname, searchParams } = url;
    const result = await route(pathname, searchParams);
    return result.status === 200
      ? { ...result, body: withImageUrls(result.body, imageUrl) }
      : result;
  };

  async function route(pathname, searchParams) {
    if (pathname === '/site') {
      const site = await load('site.json');
      return site ? ok(site) : problem(404, 'NOT_FOUND', 'Site chưa được xuất bản.');
    }
    if (pathname === '/categories') return listCategories();
    if (pathname === '/posts') return listPosts(searchParams);
    if (pathname === '/posts/slugs') {
      const items = (await published())
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        .map((p) => ({ slug: p.slug, updatedAt: p.updatedAt, noindex: p.seo.noindex }));
      return ok({ items });
    }
    const post = pathname.match(/^\/posts\/([^/]+)$/);
    if (post) {
      const slug = decodeURIComponent(post[1]);
      const found = SLUG.test(slug) ? (await published()).find((p) => p.slug === slug) : undefined;
      return found ? ok(toPost(found)) : notFound();
    }
    return notFound();
  }
}
