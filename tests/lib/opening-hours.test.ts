import { afterEach, describe, expect, it } from 'vitest';

import { SiteSettings } from '@/content/schemas/site';
import { SiteResponse } from '@/lib/api/schemas';
import {
  isOpenAt,
  localNow,
  openingRows,
  statusLine,
  todayStatus,
  type OpeningDay,
  type OpeningHours,
} from '@/lib/opening-hours';
import siteJson from '@/mocks/data/site.json';

/** Ví dụ trong tài liệu bàn giao 1.9.0: T2–T6 08–20, T7 08–12, CN nghỉ. */
const open = (day: OpeningDay['day'], o: string, c: string): OpeningDay => ({
  day,
  isOpen: true,
  open: o,
  close: c,
  closedReason: '',
});
const HOURS: OpeningHours = {
  timezone: 'Asia/Ho_Chi_Minh',
  days: [
    open('mon', '08:00', '20:00'),
    open('tue', '08:00', '20:00'),
    open('wed', '08:00', '20:00'),
    open('thu', '08:00', '20:00'),
    open('fri', '08:00', '20:00'),
    open('sat', '08:00', '12:00'),
    { day: 'sun', isOpen: false, open: null, close: null, closedReason: 'Nghỉ cuối tuần' },
  ],
};

describe('schema GET /site (1.9.x)', () => {
  const settings = SiteResponse.parse(siteJson).settings;
  const withSettings = (patch: Record<string, unknown>) => ({
    ...siteJson,
    settings: { ...siteJson.settings, ...patch },
  });

  it('mock site.json có openingHours 7 ngày và eyebrowShowHours', () => {
    expect(settings.openingHours?.days.map((d) => d.day)).toEqual([
      'mon',
      'tue',
      'wed',
      'thu',
      'fri',
      'sat',
      'sun',
    ]);
    expect(settings.eyebrowShowHours).toBe(true);
  });

  it('nhận ví dụ bàn giao, openingHours null và phút bất kỳ (1.9.1)', () => {
    expect(SiteResponse.safeParse(withSettings({ openingHours: HOURS })).success).toBe(true);
    expect(SiteResponse.safeParse(withSettings({ openingHours: null })).success).toBe(true);
    const odd = { ...HOURS, days: [open('mon', '08:07', '19:53'), ...HOURS.days.slice(1)] };
    expect(SiteResponse.safeParse(withSettings({ openingHours: odd })).success).toBe(true);
  });

  it('thiếu field mới hoặc days khác 7 mục → lỗi', () => {
    const { eyebrowShowHours: _e, ...noFlag } = siteJson.settings;
    const { openingHours: _o, ...noHours } = siteJson.settings;
    expect(SiteResponse.safeParse({ ...siteJson, settings: noFlag }).success).toBe(false);
    expect(SiteResponse.safeParse({ ...siteJson, settings: noHours }).success).toBe(false);
    const six = { ...HOURS, days: HOURS.days.slice(0, 6) };
    expect(SiteResponse.safeParse(withSettings({ openingHours: six })).success).toBe(false);
    const badDay = {
      ...HOURS,
      days: [{ ...HOURS.days[0], day: 'monday' }, ...HOURS.days.slice(1)],
    };
    expect(SiteResponse.safeParse(withSettings({ openingHours: badDay })).success).toBe(false);
  });
});

describe('schema content SiteSettings.openingHours', () => {
  const OH = SiteSettings.shape.openingHours;

  it('nhận ví dụ bàn giao và null', () => {
    expect(OH.safeParse(HOURS).success).toBe(true);
    expect(OH.safeParse(null).success).toBe(true);
  });

  it('open ≥ close, ngày nghỉ còn giờ, sai thứ tự ngày, giờ sai dạng → lỗi', () => {
    const swap = (i: number, d: OpeningDay) => ({
      ...HOURS,
      days: HOURS.days.map((x, j) => (j === i ? d : x)),
    });
    expect(OH.safeParse(swap(0, open('mon', '20:00', '08:00'))).success).toBe(false);
    expect(OH.safeParse(swap(0, open('mon', '8:00', '20:00'))).success).toBe(false);
    expect(OH.safeParse(swap(0, open('mon', '08:00', '24:00'))).success).toBe(false);
    expect(
      OH.safeParse(swap(6, { ...HOURS.days[6]!, open: '08:00', close: '12:00' })).success,
    ).toBe(false);
    expect(OH.safeParse({ ...HOURS, days: [...HOURS.days].reverse() }).success).toBe(false);
  });
});

describe('bảng 7 ngày (openingRows)', () => {
  it('null → null (không hiện bảng)', () => {
    expect(openingRows(null)).toBeNull();
    expect(openingRows(undefined)).toBeNull();
  });

  it('nhãn tiếng Việt, khung giờ, ngày nghỉ kèm lý do', () => {
    const rows = openingRows(HOURS)!;
    expect(rows.map((r) => r.label)).toEqual([
      'Thứ 2',
      'Thứ 3',
      'Thứ 4',
      'Thứ 5',
      'Thứ 6',
      'Thứ 7',
      'Chủ nhật',
    ]);
    expect(rows[5]).toMatchObject({ time: '08:00 – 12:00', closedReason: '' });
    expect(rows[6]).toEqual({
      day: 'sun',
      label: 'Chủ nhật',
      time: null,
      closedReason: 'Nghỉ cuối tuần',
    });
  });
});

describe('trạng thái mở/đóng theo giờ Việt Nam (UTC+7)', () => {
  const originalTz = process.env.TZ;
  afterEach(() => {
    process.env.TZ = originalTz;
  });

  // 2026-12-07 là Thứ 2. Giờ Việt Nam = UTC + 7.
  const at = (iso: string) => new Date(iso);

  it('localNow đọc thứ và giờ theo timezone, không theo giờ máy', () => {
    expect(localNow('Asia/Ho_Chi_Minh', at('2026-12-07T01:30:00Z'))).toEqual({
      day: 'mon',
      time: '08:30',
    });
    // 17:00Z thứ Hai = 00:00 thứ Ba ở Việt Nam.
    expect(localNow('Asia/Ho_Chi_Minh', at('2026-12-07T17:00:00Z'))).toEqual({
      day: 'tue',
      time: '00:00',
    });
  });

  it('biên mở cửa: 07:59 đóng, 08:00 mở; biên đóng: 19:59 mở, 20:00 đóng', () => {
    expect(isOpenAt(HOURS, at('2026-12-07T00:59:00Z'))).toBe(false);
    expect(isOpenAt(HOURS, at('2026-12-07T01:00:00Z'))).toBe(true);
    expect(isOpenAt(HOURS, at('2026-12-07T12:59:00Z'))).toBe(true);
    expect(isOpenAt(HOURS, at('2026-12-07T13:00:00Z'))).toBe(false);
  });

  it('giờ riêng từng ngày: Thứ 7 đóng lúc 12:00; Chủ nhật nghỉ cả ngày', () => {
    expect(isOpenAt(HOURS, at('2026-12-12T04:59:00Z'))).toBe(true); // T7 11:59
    expect(isOpenAt(HOURS, at('2026-12-12T05:00:00Z'))).toBe(false); // T7 12:00
    expect(isOpenAt(HOURS, at('2026-12-13T03:00:00Z'))).toBe(false); // CN 10:00
  });

  it('ngày theo Việt Nam, không theo UTC: 18:00Z thứ Bảy = 01:00 Chủ nhật → đóng', () => {
    // UTC vẫn là thứ Bảy (đang trong ngày mở), nhưng ở Việt Nam đã sang Chủ nhật.
    expect(isOpenAt(HOURS, at('2026-12-12T18:00:00Z'))).toBe(false);
    // 00:30Z thứ Hai (UTC) = 07:30 thứ Hai VN → chưa mở; 02:00Z = 09:00 → mở.
    expect(isOpenAt(HOURS, at('2026-12-07T00:30:00Z'))).toBe(false);
    expect(isOpenAt(HOURS, at('2026-12-07T02:00:00Z'))).toBe(true);
  });

  it('không phụ thuộc múi giờ máy người xem', () => {
    const instant = at('2026-12-07T01:00:00Z'); // 08:00 thứ Hai VN
    for (const tz of ['America/Los_Angeles', 'Europe/London', 'Pacific/Kiritimati', 'UTC']) {
      process.env.TZ = tz;
      expect(isOpenAt(HOURS, instant)).toBe(true);
      expect(localNow(HOURS.timezone, instant).day).toBe('mon');
    }
  });

  it('phút bất kỳ (1.9.1): mở 08:07', () => {
    const odd: OpeningHours = {
      ...HOURS,
      days: [open('mon', '08:07', '19:53'), ...HOURS.days.slice(1)],
    };
    expect(isOpenAt(odd, at('2026-12-07T01:06:00Z'))).toBe(false);
    expect(isOpenAt(odd, at('2026-12-07T01:07:00Z'))).toBe(true);
    expect(isOpenAt(odd, at('2026-12-07T12:53:00Z'))).toBe(false);
  });
});

describe('dòng trạng thái theo hôm nay (todayStatus + statusLine)', () => {
  const at = (iso: string) => new Date(iso);
  const line = (iso: string, openLabel?: string) =>
    statusLine(todayStatus(HOURS, at(iso)), openLabel);

  it('chưa biết (HTML tĩnh) → "Giờ mở cửa"', () => {
    expect(statusLine(null)).toBe('Giờ mở cửa');
  });

  it('đang mở → nhãn mở + khung giờ của chính hôm nay', () => {
    expect(line('2026-12-07T03:00:00Z')).toBe('Đang nhận máy · 08:00 – 20:00'); // T2 10:00
    expect(line('2026-12-12T03:00:00Z')).toBe('Đang nhận máy · 08:00 – 12:00'); // T7 10:00
    expect(line('2026-12-07T03:00:00Z', 'Mở cửa')).toBe('Mở cửa · 08:00 – 20:00');
  });

  it('ngoài giờ → "Đã đóng cửa" + khung giờ hôm nay', () => {
    expect(line('2026-12-12T06:00:00Z')).toBe('Đã đóng cửa · 08:00 – 12:00'); // T7 13:00
  });

  it('hôm nay nghỉ → "Đã đóng cửa · Hôm nay nghỉ" (lý do nằm ở bảng chi tiết)', () => {
    const st = todayStatus(HOURS, at('2026-12-13T03:00:00Z')); // CN 10:00
    expect(st).toEqual({ day: 'sun', open: false, range: null, closedReason: 'Nghỉ cuối tuần' });
    expect(statusLine(st)).toBe('Đã đóng cửa · Hôm nay nghỉ');
  });
});
