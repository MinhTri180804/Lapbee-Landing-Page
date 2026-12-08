import 'server-only';

import { cache } from 'react';

import { apiGet } from './client';
import { SiteResponse, type TSiteResponse } from './schemas';
import { cacheTags } from './tags';

/**
 * `GET /site` — nội dung website của bản xuất bản mới nhất (settings, dịch vụ, đội ngũ, mốc).
 * Tag `site`, revalidate 3600s. Site chưa xuất bản → 404 (`ApiNotFoundError`): content layer
 * dùng nội dung tĩnh dự phòng. Chỉ content layer (`content/adapters/api.ts`) gọi hàm này.
 */
export const fetchSite = cache(async (): Promise<TSiteResponse> =>
  apiGet('/site', { schema: SiteResponse, tags: [cacheTags.site] }),
);
