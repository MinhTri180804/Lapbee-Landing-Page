import { ICON_NAMES, type IconName } from '@/components/ui/icons';
import type { TPublicImage, TSiteResponse } from '@/lib/api/schemas';

import type { PageSlug } from '../schemas/pages';
import type { TSeo } from '../schemas/seo';
import type { TSiteSettings } from '../schemas/site';

/**
 * Ghép `GET /site` (backend) vào nội dung landing — hàm thuần, không gọi mạng.
 *
 * Backend chỉ sở hữu CHỮ (và ảnh) của section: nhãn, tiêu đề, đoạn dẫn, nhãn nút, danh sách mục.
 * Field backend không có (chip hero, link/biến thể/icon nút, anchor…) giữ từ nội dung tĩnh.
 * Field trống → giữ bản tĩnh; icon không có trong registry → FALLBACK_ICON.
 * Vì vậy mỗi section là một hàm `override(localSection) → section`; content layer validate lại
 * toàn trang sau khi ghép (content/resolve.ts).
 */

/** Nhận section tĩnh (đã validate), trả section mới — kết quả được validate lại bằng schema đầy đủ. */
// Kiểu tham số để mở: mỗi section một hình dạng; an toàn kiểu được bảo đảm bằng lần validate cuối.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type SectionOverride = (local: any) => unknown;

export type PageOverrides = {
  seo?: Partial<Pick<TSeo, 'title' | 'description'>>;
  sections: Record<string, SectionOverride>;
};

const ICONS = new Set<string>(ICON_NAMES);
/** Icon backend không có trong registry (admin thêm icon mới trước landing) → icon chung. */
const FALLBACK_ICON: IconName = 'wrench';

const nonEmpty = (v: string) => (v.trim() ? v.trim() : undefined);

/** Chữ admin nhập, trống → giá trị tĩnh. */
const text = (v: string, local: string) => nonEmpty(v) ?? local;

/** Backend chỉ có NHÃN nút: giữ link/biến thể/icon của nút tĩnh; nhãn trống → giữ nguyên nút tĩnh. */
const ctaLabel = <T extends { label: string }>(local: T, label: string): T => ({
  ...local,
  label: text(label, local.label),
});

const icon = (name: string): IconName => (ICONS.has(name) ? (name as IconName) : FALLBACK_ICON);

const toImage = (img: TPublicImage, fallbackAlt: string) => ({
  src: img.url,
  width: img.width,
  height: img.height,
  alt: img.alt || fallbackAlt,
});

/**
 * Tiêu đề hero giống preview của admin: `h1a` ⏎ `h1b` `h1hl`. (dấu chấm cuối).
 * Trả undefined khi admin để trống cả ba (giữ tiêu đề tĩnh).
 */
export function heroTitle(s: TSiteResponse['settings']): string | undefined {
  const line1 = s.h1a.trim();
  const line2 = [s.h1b.trim(), s.h1hl.trim()].filter(Boolean).join(' ');
  if (!line1 && !line2) return undefined;
  return [line1, line2 && `${line2}.`].filter(Boolean).join('\n');
}

/**
 * Eyebrow hero: `showEyebrow` tắt → null (ẩn). Bật → chữ `eyebrow` + `withHours` (kèm giờ khi
 * `eyebrowShowHours` bật và `hours` khác rỗng); cả hai trống → null.
 * Cách hiện giờ do HeroSection quyết: có `openingHours` → một dòng theo hôm nay
 * ("Đang nhận máy · 08:00 – 20:00" + icon chi tiết 7 ngày); không có → `${eyebrow} · ${hours}`.
 */
export function heroEyebrow(
  s: TSiteResponse['settings'],
): { text: string; withHours: boolean } | null {
  if (!s.showEyebrow) return null;
  const text = s.eyebrow.trim();
  const withHours = s.eyebrowShowHours && !!s.hours.trim();
  return text || withHours ? { text, withHours } : null;
}

export function pageOverridesFromSite(slug: PageSlug, site: TSiteResponse): PageOverrides {
  const s = site.settings;
  switch (slug) {
    case 'home':
      return {
        seo: { title: nonEmpty(s.seoTitle), description: nonEmpty(s.seoDesc) },
        sections: {
          hero: (local) => {
            const title = heroTitle(s);
            const labels = [s.cta1, s.cta2];
            // Backend chỉ có NHÃN nút: giữ link/biến thể/icon của CTA tĩnh tương ứng; nhãn trống → bỏ nút.
            const ctas = (local.ctas as Array<{ label: string }>)
              .map((cta, i) => ({ ...cta, label: nonEmpty(labels[i] ?? '') }))
              .filter((cta) => cta.label);
            return {
              ...local,
              ...(title ? { title, highlight: nonEmpty(s.h1hl) } : {}),
              lead: nonEmpty(s.lead) ?? local.lead,
              ctas: ctas.length ? ctas : local.ctas,
              // Ảnh do admin chọn (null = placeholder); chip "14+" cố định ở landing (giữ local.chip).
              photo: {
                image: s.heroImage
                  ? toImage(s.heroImage, text(s.heroImageLabel, local.photo.label))
                  : null,
                label: text(s.heroImageLabel, local.photo.label),
              },
              // null = ẩn eyebrow; { text, withHours } = chữ admin nhập (kèm giờ nếu bật).
              eyebrow: heroEyebrow(s),
            };
          },
          stats: (local) => {
            // Admin có thể để trống ô số liệu → bỏ mục thiếu; còn dưới 2 mục thì giữ bản tĩnh.
            const items = s.stats
              .filter((st) => st.v.trim() && st.l.trim())
              .map((st) => ({ value: st.v.trim(), label: st.l.trim() }));
            return items.length >= 2 ? { ...local, items } : local;
          },
          services: (local) => ({
            ...local,
            title: text(s.servicesTitle, local.title),
            intro: nonEmpty(s.servicesIntro) ?? local.intro,
            // Không có nút tĩnh thì không có link → bỏ qua nhãn backend.
            cta: local.cta && ctaLabel(local.cta, s.servicesCta),
            items: site.services.map((sv) => ({
              icon: icon(sv.icon),
              title: sv.title,
              description: nonEmpty(sv.desc),
              time: nonEmpty(sv.time),
            })),
          }),
          process: (local) => {
            const steps = s.processSteps
              .filter((st) => st.title.trim())
              .map((st) => ({
                icon: icon(st.icon),
                title: st.title.trim(),
                body: nonEmpty(st.desc),
                meta: nonEmpty(st.badge),
              }));
            return {
              ...local,
              label: text(s.processEyebrow, local.label),
              title: text(s.processTitle, local.title),
              intro: text(s.processLead, local.intro),
              cta: ctaLabel(local.cta, s.processCta),
              // Dưới 2 bước (schema .min(2)) → giữ các bước tĩnh.
              steps: steps.length >= 2 ? steps : local.steps,
            };
          },
          business: (local) => {
            const points = s.bizPoints.map((p) => p.trim()).filter(Boolean);
            return {
              ...local,
              label: text(s.bizEyebrow, local.label),
              title: text(s.bizTitle, local.title),
              lead: text(s.bizLead, local.lead),
              cta: ctaLabel(local.cta, s.bizCta),
              showPhone: s.showBizPhone,
              points: points.length ? points : local.points,
            };
          },
          latestPosts: (local) => ({
            ...local,
            title: text(s.postsTitle, local.title),
            cta: ctaLabel(local.cta, s.postsCta),
            count: s.postsCount,
          }),
        },
      };
    case 'team':
      return {
        seo: { title: nonEmpty(s.teamSeoTitle), description: nonEmpty(s.teamSeoDesc) },
        sections: {
          hero: (local) => ({
            ...local,
            eyebrow: text(s.teamEyebrow, local.eyebrow),
            title: text(s.teamTitle, local.title),
            lead: nonEmpty(s.teamLead) ?? local.lead,
          }),
          principles: (local) => {
            const items = s.principles
              .filter((p) => p.title.trim())
              .map((p) => ({
                icon: icon(p.icon),
                title: p.title.trim(),
                body: nonEmpty(p.desc),
                proof: nonEmpty(p.proof),
              }));
            return {
              ...local,
              label: text(s.principlesLabel, local.label),
              title: text(s.principlesTitle, local.title),
              intro: text(s.principlesIntro, local.intro),
              items: items.length ? items : local.items,
            };
          },
          members: (local) => ({
            ...local,
            members: site.team.map((m) => ({
              name: m.name,
              role: nonEmpty(m.role),
              since: m.since,
              bio: nonEmpty(m.bio),
              photo: m.photo ? toImage(m.photo, m.name) : null,
            })),
          }),
        },
      };
    case 'journey':
      return {
        seo: { title: nonEmpty(s.journeySeoTitle), description: nonEmpty(s.journeySeoDesc) },
        sections: {
          hero: (local) => ({
            ...local,
            eyebrow: text(s.journeyEyebrow, local.eyebrow),
            title: text(s.journeyTitle, local.title),
            lead: nonEmpty(s.journeyLead) ?? local.lead,
          }),
          ctaBanner: (local) => ({
            ...local,
            title: text(s.journeyCtaTitle, local.title),
            cta: ctaLabel(local.cta, s.journeyCta),
          }),
          timeline: (local) => ({
            ...local,
            chapters: site.timeline.map((c) => ({
              year: c.year,
              title: c.title,
              body: nonEmpty(c.body),
              photos:
                c.media === 'photos'
                  ? c.photos.map((p) => ({
                      label: p.label,
                      image: p.image ? toImage(p.image, p.label) : null,
                    }))
                  : [],
              ...(c.media === 'quote' && c.quote && nonEmpty(c.quote.text)
                ? {
                    quote: {
                      text: c.quote.text,
                      author: nonEmpty(c.quote.by),
                      role: nonEmpty(c.quote.role),
                    },
                  }
                : {}),
            })),
          }),
        },
      };
    default:
      return { sections: {} };
  }
}

/**
 * Thông tin chung lấy từ backend (chữ trống → giữ bản tĩnh).
 * `openingHours` lấy đúng giá trị backend, kể cả null (admin chưa cấu hình → không hiện bảng ngày
 * / trạng thái): không rơi về giờ tĩnh, tránh mâu thuẫn với chuỗi `hours` admin tự gõ.
 */
export function siteSettingsOverrides(site: TSiteResponse): Partial<TSiteSettings> {
  const s = site.settings;
  const entries = {
    name: nonEmpty(s.name),
    phone: nonEmpty(s.phone),
    email: nonEmpty(s.email),
    hours: nonEmpty(s.hours),
    address: nonEmpty(s.address),
  };
  return {
    ...Object.fromEntries(Object.entries(entries).filter(([, v]) => v !== undefined)),
    openingHours: s.openingHours,
  };
}
