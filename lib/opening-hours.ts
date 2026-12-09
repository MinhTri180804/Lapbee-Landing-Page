/**
 * Giờ hoạt động theo từng ngày (`settings.openingHours` của `GET /site`, contract 1.9.x).
 * Hàm thuần, chạy được cả server và client.
 *
 * Trạng thái mở/đóng tính theo `timezone` của dữ liệu (luôn Asia/Ho_Chi_Minh), KHÔNG theo giờ máy
 * người xem — người xem có thể ở múi giờ khác.
 */

/** Thứ tự cố định Thứ 2 → Chủ nhật, khớp enum `day` của backend. */
export const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export type DayKey = (typeof DAYS)[number];

/** Nhãn tiếng Việt, giống backend dùng trong chuỗi `hours` tự sinh. */
export const DAY_LABELS: Record<DayKey, string> = {
  mon: 'Thứ 2',
  tue: 'Thứ 3',
  wed: 'Thứ 4',
  thu: 'Thứ 5',
  fri: 'Thứ 6',
  sat: 'Thứ 7',
  sun: 'Chủ nhật',
};

export type OpeningDay = {
  day: DayKey;
  isOpen: boolean;
  /** "HH:MM"; null khi nghỉ. */
  open: string | null;
  close: string | null;
  /** Lý do nghỉ; rỗng khi mở cửa hoặc không ghi. */
  closedReason: string;
};

export type OpeningHours = {
  timezone: string;
  /** Đúng 7 ngày, Thứ 2 → Chủ nhật. */
  days: readonly OpeningDay[];
};

const isDayKey = (v: string): v is DayKey => (DAYS as readonly string[]).includes(v);

/** Thứ (`mon`…`sun`) và giờ "HH:MM" tại `timezone` ở thời điểm `date`. */
export function localNow(timezone: string, date = new Date()): { day: DayKey; time: string } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  const day = get('weekday').slice(0, 3).toLowerCase();
  if (!isDayKey(day)) throw new Error(`Không đọc được thứ trong tuần: "${get('weekday')}"`);
  return { day, time: `${get('hour')}:${get('minute')}` };
}

/** Đang mở cửa: ngày đó mở và `open ≤ bây giờ < close` (không có ca qua nửa đêm). */
export function isOpenAt(hours: OpeningHours, date = new Date()): boolean {
  const { day, time } = localNow(hours.timezone, date);
  const today = hours.days.find((d) => d.day === day);
  if (!today?.isOpen || !today.open || !today.close) return false;
  return today.open <= time && time < today.close;
}

export type OpeningRow = {
  day: DayKey;
  label: string;
  /** "08:00 – 20:00"; null khi nghỉ. */
  time: string | null;
  /** Lý do nghỉ (đã trim); rỗng khi mở cửa hoặc không ghi. */
  closedReason: string;
};

/** Dòng bảng 7 ngày; `null` (admin chưa cấu hình) → null = không hiện bảng. */
export function openingRows(hours: OpeningHours | null | undefined): OpeningRow[] | null {
  if (!hours) return null;
  return hours.days.map((d) => ({
    day: d.day,
    label: DAY_LABELS[d.day],
    time: d.isOpen && d.open && d.close ? `${d.open} – ${d.close}` : null,
    closedReason: d.isOpen ? '' : d.closedReason.trim(),
  }));
}

export type TodayStatus = {
  day: DayKey;
  /** Đang trong giờ mở cửa. */
  open: boolean;
  /** Khung giờ hôm nay "08:00 – 20:00"; null khi hôm nay nghỉ. */
  range: string | null;
  /** Lý do nghỉ hôm nay (đã trim); rỗng khi mở cửa hoặc không ghi. */
  closedReason: string;
};

/** Trạng thái hôm nay theo `hours.timezone`: mở/đóng + khung giờ của chính hôm nay. */
export function todayStatus(hours: OpeningHours, date = new Date()): TodayStatus {
  const { day } = localNow(hours.timezone, date);
  const row = openingRows(hours)?.find((r) => r.day === day);
  return {
    day,
    open: isOpenAt(hours, date),
    range: row?.time ?? null,
    closedReason: row?.closedReason ?? '',
  };
}

/**
 * Một dòng trạng thái theo hôm nay:
 * - chưa biết (HTML tĩnh, trước khi trình duyệt tính) → "Giờ mở cửa";
 * - đang mở → "`openLabel` · 08:00 – 20:00";
 * - ngoài giờ → "Đã đóng cửa · 08:00 – 20:00";
 * - hôm nay nghỉ → "Đã đóng cửa · Hôm nay nghỉ".
 */
export function statusLine(status: TodayStatus | null, openLabel = 'Đang nhận máy'): string {
  if (!status) return 'Giờ mở cửa';
  if (status.open) return `${openLabel} · ${status.range}`;
  return `Đã đóng cửa · ${status.range ?? 'Hôm nay nghỉ'}`;
}
