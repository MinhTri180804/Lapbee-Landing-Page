import type { PageSlug } from '../schemas/pages';
import type { TSiteSettings } from '../schemas/site';

import type { PageOverrides } from './site-overrides';

/** Nguồn nội dung tĩnh (trong repo). Dữ liệu CHƯA được tin cậy — content layer validate bằng zod. */
export interface StaticSource {
  getPage(slug: PageSlug): Promise<unknown>;
  getSite(): Promise<unknown>;
}

/**
 * Nguồn backend: trả phần GHI ĐÈ lên nội dung tĩnh (backend chỉ có một phần field).
 * `null` = backend chưa có nội dung (site chưa xuất bản) → dùng nội dung tĩnh.
 */
export interface ApiSource {
  getPageOverrides(slug: PageSlug): Promise<PageOverrides | null>;
  getSiteOverrides(): Promise<Partial<TSiteSettings> | null>;
}
