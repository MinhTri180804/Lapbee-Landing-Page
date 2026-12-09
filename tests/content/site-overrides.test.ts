import { describe, expect, it } from 'vitest';

import { staticSource } from '@/content/adapters/static';
import {
  heroEyebrow,
  heroTitle,
  pageOverridesFromSite,
  siteSettingsOverrides,
} from '@/content/adapters/site-overrides';
import type { ApiSource } from '@/content/adapters/types';
import { resolvePageContent } from '@/content/resolve';
import { SiteResponse, type TSiteResponse } from '@/lib/api/schemas';
import siteJson from '@/mocks/data/site.json';

const site: TSiteResponse = SiteResponse.parse(siteJson);
const apiFrom = (s: TSiteResponse): ApiSource => ({
  getPageOverrides: async (slug) => pageOverridesFromSite(slug, s),
  getSiteOverrides: async () => siteSettingsOverrides(s),
});
const withSettings = (patch: Partial<TSiteResponse['settings']>): TSiteResponse => ({
  ...site,
  settings: { ...site.settings, ...patch },
});

describe('GET /site → section landing', () => {
  it('tiêu đề hero giống preview admin: h1a ⏎ h1b h1hl.', () => {
    expect(heroTitle(site.settings)).toBe('Máy hỏng,\nđã có LAPBEE.');
    expect(heroTitle(withSettings({ h1b: '' }).settings)).toBe('Máy hỏng,\nLAPBEE.');
    expect(heroTitle(withSettings({ h1a: '', h1b: '', h1hl: '' }).settings)).toBeUndefined();
  });

  describe('eyebrow hero + giờ (eyebrowShowHours)', () => {
    const hours = '08:00 – 20:00, Thứ 2 – Chủ nhật';
    const eb = (patch: Partial<TSiteResponse['settings']>) =>
      heroEyebrow(
        withSettings({ showEyebrow: true, eyebrow: 'Đang nhận máy', hours, ...patch }).settings,
      );

    it('bật + hours có → kèm giờ (withHours)', () => {
      expect(eb({ eyebrowShowHours: true })).toEqual({ text: 'Đang nhận máy', withHours: true });
    });
    it('tắt → chỉ chữ', () => {
      expect(eb({ eyebrowShowHours: false })).toEqual({ text: 'Đang nhận máy', withHours: false });
    });
    it('hours rỗng → không kèm giờ', () => {
      expect(eb({ eyebrowShowHours: true, hours: '  ' })).toEqual({
        text: 'Đang nhận máy',
        withHours: false,
      });
    });
    it('eyebrow rỗng → chỉ giờ; cả hai trống → null', () => {
      expect(eb({ eyebrowShowHours: true, eyebrow: '' })).toEqual({ text: '', withHours: true });
      expect(eb({ eyebrowShowHours: true, eyebrow: '', hours: '' })).toBeNull();
      expect(eb({ eyebrowShowHours: false, eyebrow: '' })).toBeNull();
    });
    it('showEyebrow=false → null dù eyebrowShowHours bật', () => {
      expect(eb({ showEyebrow: false, eyebrowShowHours: true })).toBeNull();
    });
  });

  describe('siteSettingsOverrides: openingHours', () => {
    it('lấy đúng giá trị backend', () => {
      const oh = siteSettingsOverrides(site).openingHours;
      expect(oh?.timezone).toBe('Asia/Ho_Chi_Minh');
      expect(oh?.days).toHaveLength(7);
    });
    it('null (chưa cấu hình) → null, không rơi về giờ tĩnh; hours vẫn giữ', () => {
      const o = siteSettingsOverrides(withSettings({ openingHours: null, hours: 'Gọi trước' }));
      expect(o).toHaveProperty('openingHours', null);
      expect(o.hours).toBe('Gọi trước');
    });
  });

  it('home: hero (nhãn CTA, giữ link tĩnh), eyebrow, số liệu, dịch vụ, SEO', async () => {
    const custom = withSettings({
      cta1: 'Gọi ngay',
      cta2: '',
      lead: 'Lead từ admin',
      seoTitle: 'SEO admin',
    });
    const page = await resolvePageContent(
      'home',
      { default: 'static', seo: 'api', sections: { hero: 'api', stats: 'api', services: 'api' } },
      { staticSource, apiSource: apiFrom(custom) },
    );
    const { hero, stats, services } = page.sections;
    expect(hero.highlight).toBe('LAPBEE');
    expect(hero.lead).toBe('Lead từ admin');
    expect(hero.ctas).toEqual([expect.objectContaining({ label: 'Gọi ngay', href: '/dat-lich' })]);
    expect(hero.eyebrow).toEqual({ text: 'Đang nhận máy', withHours: true });
    expect(hero.chip).toBeDefined(); // backend không có chip → giữ tĩnh
    expect(stats.items).toHaveLength(4);
    expect(services.items[0]).toMatchObject({ icon: 'laptop', description: expect.any(String) });
    expect(page.seo.title).toBe('SEO admin');
  });

  it('showEyebrow=false → eyebrow null (ẩn); icon lạ → icon chung', async () => {
    const custom = {
      ...withSettings({ showEyebrow: false }),
      services: [{ icon: 'rocket-ship', title: 'Mới', desc: 'Mô tả', time: '1 giờ' }],
    };
    const page = await resolvePageContent(
      'home',
      { default: 'static', sections: { hero: 'api', services: 'api' } },
      { staticSource, apiSource: apiFrom(custom) },
    );
    expect(page.sections.hero.eyebrow).toBeNull();
    expect(page.sections.services.items).toEqual([expect.objectContaining({ icon: 'wrench' })]);
  });

  it('team: thành viên kèm bio (trống → không có), ảnh PublicImage → Image', async () => {
    const custom = {
      ...site,
      team: [
        {
          name: 'A',
          role: 'R',
          since: 2020,
          bio: '',
          photo: { url: 'https://res.cloudinary.com/x.webp', width: 800, height: 1000, alt: '' },
        },
      ],
    };
    const page = await resolvePageContent(
      'team',
      { default: 'static', sections: { members: 'api' } },
      { staticSource, apiSource: apiFrom(custom) },
    );
    expect(page.sections.members.members).toEqual([
      {
        name: 'A',
        role: 'R',
        since: 2020,
        photo: { src: 'https://res.cloudinary.com/x.webp', width: 800, height: 1000, alt: 'A' },
      },
    ]);
  });

  it('journey: media photos / quote / none', async () => {
    const page = await resolvePageContent(
      'journey',
      { default: 'static', sections: { timeline: 'api' } },
      { staticSource, apiSource: apiFrom(site) },
    );
    const [first, second, third, , , last] = page.sections.timeline.chapters;
    expect(first!.photos).toEqual([{ label: 'QUẦY SỬA ĐẦU TIÊN · 2012', image: null }]);
    expect(second!.photos[0]!.image).toMatchObject({ src: '/images/cover-placeholder.webp' });
    expect(third!.quote).toMatchObject({ author: 'Nguyễn Minh Khoa' });
    expect(third!.photos).toEqual([]);
    expect(last).toMatchObject({ year: '2026', photos: [] });
    expect(last!.quote).toBeUndefined();
  });

  it('field admin để trống (như backend thật cho phép) không làm vỡ trang', async () => {
    const custom: TSiteResponse = {
      ...withSettings({
        stats: [
          { v: '2012', l: 'Thành lập' },
          { v: '', l: 'Thiếu số' },
          { v: '14+', l: 'Năm' },
          { v: '0đ', l: '' },
        ],
      }),
      services: [{ icon: 'cpu', title: 'Chỉ có tên', desc: '', time: '' }],
      team: [{ name: 'Chỉ có tên', role: '', since: 1950, bio: '', photo: null }],
      timeline: [
        {
          year: '2012',
          title: 'Trích dẫn không người nói',
          body: '',
          media: 'quote',
          quote: { text: 'Một bàn, một mỏ hàn.', by: '', role: '' },
          photos: [],
        },
        {
          year: '2013',
          title: 'Ảnh không nhãn',
          body: '',
          media: 'photos',
          quote: null,
          photos: [{ label: '', image: null }],
        },
      ],
    };
    const api = apiFrom(custom);
    const home = await resolvePageContent(
      'home',
      { default: 'static', sections: { stats: 'api', services: 'api' } },
      { staticSource, apiSource: api },
    );
    expect(home.sections.stats.items.map((i) => i.value)).toEqual(['2012', '14+']);
    expect(home.sections.services.items).toEqual([{ icon: 'cpu', title: 'Chỉ có tên' }]);
    const team = await resolvePageContent(
      'team',
      { default: 'static', sections: { members: 'api' } },
      { staticSource, apiSource: api },
    );
    expect(team.sections.members.members[0]).toEqual({
      name: 'Chỉ có tên',
      since: 1950,
      photo: null,
    });
    const journey = await resolvePageContent(
      'journey',
      { default: 'static', sections: { timeline: 'api' } },
      { staticSource, apiSource: api },
    );
    expect(journey.sections.timeline.chapters[0]!.quote).toEqual({ text: 'Một bàn, một mỏ hàn.' });
    expect(journey.sections.timeline.chapters[1]!.photos).toEqual([{ label: '', image: null }]);
  });

  const HOME_API = {
    default: 'static',
    seo: 'api',
    sections: {
      hero: 'api',
      stats: 'api',
      services: 'api',
      process: 'api',
      business: 'api',
      latestPosts: 'api',
    },
  } as const;
  const TEAM_API = {
    default: 'static',
    seo: 'api',
    sections: { hero: 'api', members: 'api', principles: 'api' },
  } as const;
  const JOURNEY_API = {
    default: 'static',
    seo: 'api',
    sections: { hero: 'api', timeline: 'api', ctaBanner: 'api' },
  } as const;
  const resolve = <S extends 'home' | 'team' | 'journey'>(
    slug: S,
    config: Parameters<typeof resolvePageContent<S>>[1],
    s: TSiteResponse,
  ) => resolvePageContent(slug, config, { staticSource, apiSource: apiFrom(s) });
  const staticPage = <S extends 'home' | 'team' | 'journey'>(slug: S) =>
    resolvePageContent(slug, { default: 'static' }, { staticSource, apiSource: apiFrom(site) });

  /** Mọi field 1.8.0 để trống, như backend vừa deploy mà admin chưa nhập. */
  const blank = withSettings({
    heroImage: null,
    heroImageLabel: '',
    bizEyebrow: '',
    bizTitle: '',
    bizLead: '',
    bizCta: ' ',
    bizPoints: [],
    processEyebrow: '',
    processTitle: '',
    processLead: '',
    processCta: '',
    processSteps: [],
    servicesTitle: '',
    servicesIntro: '',
    servicesCta: '',
    postsTitle: '',
    postsCta: '',
    teamSeoTitle: '',
    teamSeoDesc: '',
    teamEyebrow: '',
    teamTitle: '',
    teamLead: '',
    principlesLabel: '',
    principlesTitle: '',
    principlesIntro: '',
    principles: [],
    journeySeoTitle: '',
    journeySeoDesc: '',
    journeyEyebrow: '',
    journeyTitle: '',
    journeyLead: '',
    journeyCtaTitle: '',
    journeyCta: '',
  });

  it('mock site.json (giống bản tĩnh) → trang giống hệt bản tĩnh, trừ ảnh hero', async () => {
    const home = await resolve('home', HOME_API, site);
    const local = await staticPage('home');
    const { hero, ...rest } = home.sections;
    const { hero: localHero, ...localRest } = local.sections;
    expect(rest).toEqual(localRest);
    expect(hero.photo).toEqual({
      image: {
        src: '/images/cover-placeholder.webp',
        width: 800,
        height: 1000,
        alt: 'ẢNH XƯỞNG SỬA CHỮA',
      },
      label: 'ẢNH XƯỞNG SỬA CHỮA',
    });
    expect(hero.chip).toEqual(localHero.chip);
    expect((await resolve('team', TEAM_API, site)).sections.principles).toEqual(
      (await staticPage('team')).sections.principles,
    );
    const journey = await resolve('journey', JOURNEY_API, site);
    const localJourney = await staticPage('journey');
    expect(journey.seo).toEqual(localJourney.seo);
    expect(journey.sections.hero).toEqual(localJourney.sections.hero);
    expect(journey.sections.ctaBanner).toEqual(localJourney.sections.ctaBanner);
  });

  it('field 1.8.0 để trống → giữ bản tĩnh (chữ, nút, danh sách, SEO)', async () => {
    const [home, localHome] = [await resolve('home', HOME_API, blank), await staticPage('home')];
    expect(home.sections.process).toEqual(localHome.sections.process);
    expect(home.sections.business).toEqual(localHome.sections.business);
    expect(home.sections.services.title).toBe(localHome.sections.services.title);
    expect(home.sections.services.intro).toBe(localHome.sections.services.intro);
    expect(home.sections.services.cta).toEqual(localHome.sections.services.cta);
    expect(home.sections.latestPosts).toEqual(localHome.sections.latestPosts);
    expect(home.sections.hero.photo).toEqual(localHome.sections.hero.photo);

    const [team, localTeam] = [await resolve('team', TEAM_API, blank), await staticPage('team')];
    expect(team.seo).toEqual(localTeam.seo);
    expect(team.sections.hero).toEqual(localTeam.sections.hero);
    expect(team.sections.principles).toEqual(localTeam.sections.principles);

    const [journey, localJourney] = [
      await resolve('journey', JOURNEY_API, blank),
      await staticPage('journey'),
    ];
    expect(journey.seo).toEqual(localJourney.seo);
    expect(journey.sections.hero).toEqual(localJourney.sections.hero);
    expect(journey.sections.ctaBanner).toEqual(localJourney.sections.ctaBanner);
  });

  it('home: chữ từ admin thay chữ, nút giữ link/biến thể/icon tĩnh', async () => {
    const custom = withSettings({
      heroImage: null,
      heroImageLabel: 'Ảnh mới',
      servicesTitle: 'Dịch vụ của chúng tôi',
      servicesIntro: 'Intro admin',
      servicesCta: 'Hỏi giá',
      processEyebrow: 'Các bước',
      processTitle: 'Ba bước,\ngọn gàng.',
      processLead: 'Lead quy trình',
      processCta: 'Bắt đầu',
      bizEyebrow: 'B2B',
      bizTitle: 'IT cho\nvăn phòng.',
      bizLead: 'Lead DN',
      bizCta: 'Gọi tư vấn',
      showBizPhone: false,
      bizPoints: [' Điểm A ', '', 'Điểm B'],
      postsTitle: 'Tin mới',
      postsCta: 'Xem hết',
      postsCount: 6,
    });
    const { sections } = await resolve('home', HOME_API, custom);
    expect(sections.hero.photo).toEqual({ image: null, label: 'Ảnh mới' });
    expect(sections.hero.chip).toEqual({ value: '14+', text: 'năm kinh nghiệm\ntừ LAPPY 2012' });
    expect(sections.services).toMatchObject({
      title: 'Dịch vụ của chúng tôi',
      intro: 'Intro admin',
      cta: { label: 'Hỏi giá', href: '/dat-lich', variant: 'ghost', iconRight: 'arrow-up-right' },
    });
    expect(sections.process).toMatchObject({
      label: 'Các bước',
      title: 'Ba bước,\ngọn gàng.',
      intro: 'Lead quy trình',
      cta: { label: 'Bắt đầu', href: '/dat-lich', iconRight: 'arrow-right' },
    });
    expect(sections.business).toEqual({
      label: 'B2B',
      title: 'IT cho\nvăn phòng.',
      lead: 'Lead DN',
      cta: { label: 'Gọi tư vấn', href: '/dat-lich' },
      showPhone: false,
      points: ['Điểm A', 'Điểm B'],
    });
    expect(sections.latestPosts).toEqual({
      title: 'Tin mới',
      cta: { label: 'Xem hết', href: '/bai-dang', variant: 'outline', iconRight: 'arrow-right' },
      count: 6,
    });
  });

  it('ảnh hero: alt trống → dùng heroImageLabel; showBizPhone bật', async () => {
    const custom = withSettings({
      heroImage: { url: 'https://res.cloudinary.com/h.webp', width: 800, height: 1000, alt: '' },
      heroImageLabel: 'Xưởng',
      showBizPhone: true,
    });
    const { sections } = await resolve('home', HOME_API, custom);
    expect(sections.hero.photo.image).toEqual({
      src: 'https://res.cloudinary.com/h.webp',
      width: 800,
      height: 1000,
      alt: 'Xưởng',
    });
    expect(sections.business.showPhone).toBe(true);
  });

  it('quy trình: >6 bước hợp lệ, chữ phụ trống bỏ qua, icon lạ → icon chung, <2 bước → tĩnh', async () => {
    const steps = Array.from({ length: 8 }, (_, i) => ({
      icon: i === 0 ? 'rocket-ship' : 'clock',
      title: `Bước ${i + 1}`,
      desc: i === 1 ? '' : 'Mô tả',
      badge: '',
    }));
    const { sections } = await resolve('home', HOME_API, withSettings({ processSteps: steps }));
    expect(sections.process.steps).toHaveLength(8);
    expect(sections.process.steps[0]).toEqual({ icon: 'wrench', title: 'Bước 1', body: 'Mô tả' });
    expect(sections.process.steps[1]).toEqual({ icon: 'clock', title: 'Bước 2' });

    const one = withSettings({
      processSteps: [
        { icon: 'clock', title: 'Một', desc: '', badge: '' },
        { icon: 'clock', title: '  ', desc: 'Không tên', badge: '' },
      ],
    });
    const local = await staticPage('home');
    expect((await resolve('home', HOME_API, one)).sections.process.steps).toEqual(
      local.sections.process.steps,
    );
  });

  it('team: SEO, hero, nguyên tắc (>6 mục, chữ phụ trống, icon lạ, trùng tên)', async () => {
    const custom = withSettings({
      teamSeoTitle: 'SEO đội ngũ',
      teamSeoDesc: '',
      teamEyebrow: 'Con người',
      teamTitle: 'Đội\nngũ.',
      teamLead: '',
      principlesLabel: 'Cam kết',
      principlesTitle: 'Cách\nlàm.',
      principlesIntro: 'Intro NT',
      principles: Array.from({ length: 7 }, (_, i) => ({
        icon: i === 0 ? 'unknown-icon' : 'check',
        title: i < 2 ? 'Trùng tên' : `Nguyên tắc ${i + 1}`,
        desc: i === 0 ? '' : 'Mô tả',
        proof: i === 0 ? '' : 'Bằng chứng',
      })),
    });
    const page = await resolve('team', TEAM_API, custom);
    const local = await staticPage('team');
    expect(page.seo.title).toBe('SEO đội ngũ');
    expect(page.seo.description).toBe(local.seo.description);
    expect(page.sections.hero).toEqual({
      eyebrow: 'Con người',
      title: 'Đội\nngũ.',
      lead: local.sections.hero.lead,
    });
    const { principles } = page.sections;
    expect(principles).toMatchObject({ label: 'Cam kết', title: 'Cách\nlàm.', intro: 'Intro NT' });
    expect(principles.items).toHaveLength(7);
    expect(principles.items[0]).toEqual({ icon: 'wrench', title: 'Trùng tên' });
    expect(principles.items[1]).toEqual({
      icon: 'check',
      title: 'Trùng tên',
      body: 'Mô tả',
      proof: 'Bằng chứng',
    });
  });

  it('journey: SEO, hero, thẻ CTA (giữ link/biến thể tĩnh)', async () => {
    const custom = withSettings({
      journeySeoTitle: 'SEO hành trình',
      journeySeoDesc: 'Mô tả SEO',
      journeyEyebrow: 'Từ 2012',
      journeyTitle: 'Hành\ntrình.',
      journeyLead: 'Lead HT',
      journeyCtaTitle: 'Đến lượt bạn.',
      journeyCta: 'Đặt ngay',
    });
    const page = await resolve('journey', JOURNEY_API, custom);
    expect(page.seo).toMatchObject({ title: 'SEO hành trình', description: 'Mô tả SEO' });
    expect(page.sections.hero).toEqual({
      eyebrow: 'Từ 2012',
      title: 'Hành\ntrình.',
      lead: 'Lead HT',
    });
    expect(page.sections.ctaBanner).toEqual({
      title: 'Đến lượt bạn.',
      cta: { label: 'Đặt ngay', href: '/dat-lich', variant: 'secondary', iconRight: 'arrow-right' },
    });
  });

  it("SEO cấu hình 'static' → không lấy SEO từ API dù backend có", async () => {
    const custom = withSettings({ teamSeoTitle: 'SEO đội ngũ' });
    const page = await resolve('team', { default: 'static', sections: { members: 'api' } }, custom);
    expect(page.seo).toEqual((await staticPage('team')).seo);
  });

  it('thông tin site: chỉ field chữ không trống (+ openingHours của backend)', () => {
    expect(siteSettingsOverrides(withSettings({ email: '', phone: '0909' }))).toEqual({
      name: 'LAPBEE',
      phone: '0909',
      hours: '08:00 – 20:00, Thứ 2 – Chủ nhật',
      address: '123 Đường Mẫu, Quận 1, TP. Hồ Chí Minh',
      openingHours: site.settings.openingHours,
    });
  });
});
