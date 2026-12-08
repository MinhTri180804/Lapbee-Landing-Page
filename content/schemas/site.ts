import { z } from 'zod';

import { DAYS } from '@/lib/opening-hours';

import { Href, Text } from './common';

const Time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Giờ dạng HH:mm');

const OpeningDay = z
  .object({
    day: z.enum(DAYS),
    isOpen: z.boolean(),
    open: Time.nullable(),
    close: Time.nullable(),
    closedReason: z.string(),
  })
  .refine((d) => (d.isOpen ? !!d.open && !!d.close && d.open < d.close : !d.open && !d.close), {
    message: 'Ngày mở cửa cần open < close; ngày nghỉ có open/close là null',
  });

/** Giờ hoạt động từng ngày (cùng hình dạng `openingHours` của backend). */
export const OpeningHours = z.object({
  timezone: z.string().min(1),
  days: z
    .array(OpeningDay)
    .length(7)
    .refine((days) => days.every((d, i) => d.day === DAYS[i]), {
      message: 'Đúng 7 ngày theo thứ tự Thứ 2 → Chủ nhật',
    }),
});

export const NavItem = z.object({
  href: Href,
  label: Text,
  /** Dòng phụ trong menu mobile. */
  description: Text.optional(),
});

/** Thông tin chung của site: header, footer, menu, liên hệ. Nguồn cấu hình qua `sources.site`. */
export const SiteSettings = z.object({
  /** Tên thương hiệu, vd. "LAPBEE". */
  name: Text,
  /** Tên pháp lý, vd. "Công ty TNHH LAPBEE". */
  legalName: Text,
  /** Năm thành lập (dùng cho JSON-LD, nhãn "since"). */
  foundingYear: z.number().int().min(1990).max(2100),
  /** Đoạn giới thiệu ngắn ở footer. */
  about: Text,
  phone: Text,
  email: z.email().optional(),
  address: Text,
  mapUrl: Href,
  /** Hiển thị, vd. "08:00 – 20:00, Thứ 2 – Chủ nhật". */
  hours: Text,
  /**
   * Giờ từng ngày → trạng thái "Đang nhận máy" (client) và bảng 7 ngày. null = không có dữ liệu
   * có cấu trúc (admin chưa cấu hình) → chỉ hiện `hours`.
   */
  openingHours: OpeningHours.nullable(),
  nav: z.array(NavItem).min(1).max(8),
  /** CTA chính ở header/menu, vd. "Đặt lịch sửa". */
  cta: z.object({ label: Text, href: Href }),
  footer: z.object({
    copyright: Text,
    /** Nhãn mono bên phải, vd. "2012 → 2026". */
    since: Text.optional(),
  }),
  /** Link mạng xã hội (Facebook, Zalo OA…) — dùng cho JSON-LD sameAs. */
  social: z.array(z.url({ protocol: /^https$/ })).default([]),
});

export type TSiteSettings = z.infer<typeof SiteSettings>;
export type TNavItem = z.infer<typeof NavItem>;
