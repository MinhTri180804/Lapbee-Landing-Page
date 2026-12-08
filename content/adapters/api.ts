import 'server-only';

import { isApiNotFound } from '@/lib/api/errors';
import { fetchSite } from '@/lib/api/site';
import type { TSiteResponse } from '@/lib/api/schemas';

import { pageOverridesFromSite, siteSettingsOverrides } from './site-overrides';
import type { ApiSource } from './types';

/**
 * Nội dung từ backend: mọi phần đều dựng từ `GET /site` (tag `site`, revalidate 3600s).
 * - Site chưa xuất bản (404) → `null`: content layer dùng nội dung tĩnh (không làm vỡ trang).
 * - Lỗi khác (mạng, 5xx, 401, sai schema) → throw: Next giữ bản cache tốt gần nhất.
 */
async function publishedSite(): Promise<TSiteResponse | null> {
  try {
    return await fetchSite();
  } catch (error) {
    if (isApiNotFound(error)) {
      console.warn('[content] GET /site 404 (site chưa xuất bản) → dùng nội dung tĩnh');
      return null;
    }
    throw error;
  }
}

export const apiSource: ApiSource = {
  getPageOverrides: async (slug) => {
    const site = await publishedSite();
    return site && pageOverridesFromSite(slug, site);
  },
  getSiteOverrides: async () => {
    const site = await publishedSite();
    return site && siteSettingsOverrides(site);
  },
};
