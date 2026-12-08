import type { ApiSource, StaticSource } from './adapters/types';
import { PageSchemas, type PageContent, type PageSlug, type SectionKey } from './schemas/pages';
import { SiteSettings, type TSiteSettings } from './schemas/site';
import type { ContentSource, PageSourceConfig } from './sources.config';

/** Cấu hình nguồn sai với dữ liệu thực tế (vd. section 'api' nhưng backend không có dữ liệu). */
export class ContentSourceError extends Error {
  override name = 'ContentSourceError';
}

/** Trang có dùng API ở bất kỳ phần nào không. */
export function usesApi<S extends PageSlug>(config: PageSourceConfig<S>): boolean {
  if (config.default === 'api' || config.seo === 'api') return true;
  return Object.values(config.sections ?? {}).some((source) => source === 'api');
}

function sourceOf<S extends PageSlug>(
  config: PageSourceConfig<S>,
  key: SectionKey<S>,
): ContentSource {
  return config.sections?.[key] ?? config.default;
}

type Sources = { staticSource: StaticSource; apiSource: ApiSource };

/**
 * Lõi của content layer (thuần, nhận nguồn qua tham số để test được).
 *
 * 1. Luôn đọc + validate nội dung tĩnh (sai cấu trúc → lỗi zod có đường dẫn field).
 * 2. Nếu không phần nào dùng 'api' → trả nội dung tĩnh, KHÔNG gọi mạng (trang là SSG thuần).
 * 3. Ngược lại lấy phần ghi đè từ backend (`GET /site`, content/adapters/api.ts):
 *    - `null` (site chưa xuất bản) → nội dung tĩnh;
 *    - section 'api' → `override(sectionTĩnh)` (backend chỉ thay field nó sở hữu);
 *      section 'api' mà backend không có dữ liệu → throw (cấu hình sai).
 * 4. Validate lại toàn trang (dữ liệu backend sai ràng buộc → throw, giữ cache cũ).
 */
export async function resolvePageContent<S extends PageSlug>(
  slug: S,
  config: PageSourceConfig<S>,
  { staticSource, apiSource }: Sources,
): Promise<PageContent<S>> {
  const schema = PageSchemas[slug];
  const localResult = schema.safeParse(await staticSource.getPage(slug));
  if (!localResult.success) {
    throw new ContentSourceError(
      `Nội dung tĩnh content/pages/${slug}.ts sai cấu trúc:\n${formatIssues(localResult.error.issues)}`,
    );
  }
  const local = localResult.data as PageContent<S>;
  if (!usesApi(config)) return local;

  const overrides = await apiSource.getPageOverrides(slug);
  if (overrides === null) return local;

  // Duyệt section theo key dạng bản ghi chung; kết quả cuối được validate lại bằng schema đầy đủ.
  const localSections = local.sections as Record<string, unknown>;
  const sections: Record<string, unknown> = { ...localSections };
  for (const key of Object.keys(localSections) as Array<SectionKey<S>>) {
    if (sourceOf(config, key) !== 'api') continue;
    const override = overrides.sections[key];
    if (!override) {
      throw new ContentSourceError(
        `Section "${slug}.${key}" cấu hình nguồn 'api' nhưng GET /site không có dữ liệu cho section này ` +
          '(xem content/adapters/site-overrides.ts)',
      );
    }
    sections[key] = override(localSections[key]);
  }

  const seo =
    (config.seo ?? config.default) === 'api'
      ?{ ...local.seo, ...stripUndefined(overrides.seo ?? {}) }
      : local.seo;

  const merged = schema.safeParse({ seo, sections });
  if (!merged.success) {
    throw new ContentSourceError(
      `Dữ liệu GET /site không hợp lệ cho trang "${slug}":\n${formatIssues(merged.error.issues)}`,
    );
  }
  return merged.data as PageContent<S>;
}

/** Thông tin chung của site: nội dung tĩnh, ghi đè field backend có khi nguồn là 'api'. */
export async function resolveSiteSettings(
  source: ContentSource,
  sources: Sources,
): Promise<TSiteSettings> {
  const local = SiteSettings.safeParse(await sources.staticSource.getSite());
  if (!local.success) {
    throw new ContentSourceError(
      `content/site.ts sai cấu trúc:\n${formatIssues(local.error.issues)}`,
    );
  }
  if (source !== 'api') return local.data;

  const overrides = await sources.apiSource.getSiteOverrides();
  if (overrides === null) return local.data;
  const merged = SiteSettings.safeParse({ ...local.data, ...overrides });
  if (!merged.success) {
    throw new ContentSourceError(`GET /site sai ràng buộc:\n${formatIssues(merged.error.issues)}`);
  }
  return merged.data;
}

function stripUndefined<T extends object>(value: T): Partial<T> {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as Partial<T>;
}

function formatIssues(issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>): string {
  return issues
    .map((issue) => `  • ${issue.path.map(String).join('.') || '(gốc)'}: ${issue.message}`)
    .join('\n');
}
