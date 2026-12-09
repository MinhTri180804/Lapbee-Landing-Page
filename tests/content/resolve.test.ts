import { describe, expect, it, vi } from 'vitest';

import { staticSource } from '@/content/adapters/static';
import type { PageOverrides } from '@/content/adapters/site-overrides';
import type { ApiSource, StaticSource } from '@/content/adapters/types';
import { home } from '@/content/pages/home';
import {
  ContentSourceError,
  resolvePageContent,
  resolveSiteSettings,
  usesApi,
} from '@/content/resolve';

function fakeApi(
  overrides: PageOverrides | null,
  site: ApiSource['getSiteOverrides'] = async () => null,
) {
  return {
    getPageOverrides: vi.fn(async () => overrides),
    getSiteOverrides: vi.fn(site),
  } satisfies ApiSource;
}

const heroLead: PageOverrides = {
  sections: { hero: (local) => ({ ...local, lead: 'Hero từ API' }) },
};

describe('usesApi', () => {
  it('nhận biết cấu hình có dùng API', () => {
    expect(usesApi({ default: 'static' })).toBe(false);
    expect(usesApi({ default: 'static', sections: { hero: 'static' } })).toBe(false);
    expect(usesApi({ default: 'static', sections: { hero: 'api' } })).toBe(true);
    expect(usesApi({ default: 'static', seo: 'api' })).toBe(true);
    expect(usesApi({ default: 'api' })).toBe(true);
  });
});

describe('resolvePageContent', () => {
  it('toàn static: không gọi API', async () => {
    const api = fakeApi(heroLead);
    const page = await resolvePageContent(
      'home',
      { default: 'static' },
      { staticSource, apiSource: api },
    );
    expect(api.getPageOverrides).not.toHaveBeenCalled();
    expect(page.sections.hero.lead).toBe(home.sections.hero.lead);
  });

  it('section api: ghi đè field backend có, giữ field tĩnh còn lại; section khác giữ static', async () => {
    const api = fakeApi({
      sections: {
        ...heroLead.sections,
        stats: (local) => ({ ...local, heading: 'Không được dùng' }),
      },
    });
    const page = await resolvePageContent(
      'home',
      { default: 'static', sections: { hero: 'api' } },
      { staticSource, apiSource: api },
    );
    expect(api.getPageOverrides).toHaveBeenCalledWith('home');
    expect(page.sections.hero.lead).toBe('Hero từ API');
    expect(page.sections.hero.photo).toEqual(home.sections.hero.photo); // field backend không có
    expect(page.sections.stats.heading).toBe(home.sections.stats.heading); // stats là static
    expect(page.seo).toEqual(home.seo);
  });

  it('seo api: ghi đè title/description, field trống giữ bản tĩnh', async () => {
    const page = await resolvePageContent(
      'home',
      { default: 'static', seo: 'api' },
      {
        staticSource,
        apiSource: fakeApi({ seo: { title: 'SEO từ API', description: undefined }, sections: {} }),
      },
    );
    expect(page.seo.title).toBe('SEO từ API');
    expect(page.seo.description).toBe(home.seo.description);
  });

  it('backend chưa có nội dung (site chưa xuất bản) → nội dung tĩnh', async () => {
    const page = await resolvePageContent(
      'home',
      { default: 'static', sections: { hero: 'api' } },
      { staticSource, apiSource: fakeApi(null) },
    );
    expect(page.sections.hero.lead).toBe(home.sections.hero.lead);
  });

  it('section api nhưng backend không có dữ liệu cho section đó → throw', async () => {
    await expect(
      resolvePageContent(
        'home',
        { default: 'static', sections: { process: 'api' } },
        { staticSource, apiSource: fakeApi({ sections: {} }) },
      ),
    ).rejects.toThrow(/home\.process/);
  });

  it('dữ liệu backend sai ràng buộc → throw kèm đường dẫn field (không render nửa vời)', async () => {
    const error = await resolvePageContent(
      'home',
      { default: 'static', sections: { hero: 'api' } },
      { staticSource, apiSource: fakeApi({ sections: { hero: (l) => ({ ...l, ctas: [] }) } }) },
    ).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ContentSourceError);
    expect(String(error)).toContain('sections.hero.ctas');
  });

  it('API lỗi → lỗi được ném tiếp (Next giữ bản cache cũ)', async () => {
    const failing: ApiSource = {
      getPageOverrides: () => Promise.reject(new Error('HTTP 500')),
      getSiteOverrides: () => Promise.reject(new Error('HTTP 500')),
    };
    await expect(
      resolvePageContent('home', { default: 'api' }, { staticSource, apiSource: failing }),
    ).rejects.toThrow('HTTP 500');
  });

  it('nội dung tĩnh sai cấu trúc → lỗi chỉ rõ field', async () => {
    const broken: StaticSource = {
      ...staticSource,
      getPage: async () => ({
        ...home,
        sections: { ...home.sections, stats: { heading: 'x', items: [] } },
      }),
    };
    await expect(
      resolvePageContent(
        'home',
        { default: 'static' },
        { staticSource: broken, apiSource: fakeApi(null) },
      ),
    ).rejects.toThrow(/content\/pages\/home\.ts[\s\S]*sections\.stats\.items/);
  });
});

describe('resolveSiteSettings', () => {
  it('api: ghi đè field backend có, giữ phần còn lại (menu, giờ mở cửa dạng cấu trúc)', async () => {
    const site = await resolveSiteSettings('api', {
      staticSource,
      apiSource: fakeApi(null, async () => ({ phone: '0909 000 000' })),
    });
    expect(site.phone).toBe('0909 000 000');
    expect(site.nav.length).toBeGreaterThan(0);
    expect(site.openingHours?.days[0]).toMatchObject({ day: 'mon', open: '08:00', close: '20:00' });
  });

  it('api nhưng site chưa xuất bản → nội dung tĩnh', async () => {
    const site = await resolveSiteSettings('api', { staticSource, apiSource: fakeApi(null) });
    expect(site.phone).toBe('1900 0000');
  });
});
