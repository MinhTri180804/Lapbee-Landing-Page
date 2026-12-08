'use client';

import { useEffect, useState } from 'react';

import { cx } from '@/components/ui/cx';
import {
  isOpenAt,
  localNow,
  openingRows,
  type DayKey,
  type OpeningHours,
} from '@/lib/opening-hours';

import styles from './OpeningHoursTable.module.css';

type OpeningHoursTableProps = {
  /** null (admin chưa cấu hình) → không render gì. */
  hours: OpeningHours | null;
  className?: string;
};

type Today = { day: DayKey; open: boolean };

/**
 * Bảng giờ 7 ngày (Thứ 2 → Chủ nhật). HTML tĩnh chỉ có bảng; trình duyệt đánh dấu hôm nay và
 * trạng thái "Đang mở / Đã đóng" theo `hours.timezone` sau khi tải và mỗi phút (trang vẫn SSG).
 */
export function OpeningHoursTable({ hours, className }: OpeningHoursTableProps) {
  const [today, setToday] = useState<Today | null>(null);

  useEffect(() => {
    if (!hours) return;
    const update = () => setToday({ day: localNow(hours.timezone).day, open: isOpenAt(hours) });
    update();
    const timer = window.setInterval(update, 60_000);
    return () => window.clearInterval(timer);
  }, [hours]);

  const rows = openingRows(hours);
  if (!rows) return null;

  return (
    <ul className={cx(styles.table, className)} aria-label="Giờ mở cửa từng ngày">
      {rows.map((row) => {
        const isToday = today?.day === row.day;
        return (
          <li
            key={row.day}
            className={cx(styles.row, isToday && styles.today)}
            aria-current={isToday ? 'date' : undefined}
          >
            <span className={styles.day}>{row.label}</span>
            <span className={cx(styles.time, !row.time && styles.closed)}>
              {row.time ?? (row.closedReason ? `Nghỉ · ${row.closedReason}` : 'Nghỉ')}
            </span>
            {isToday && (
              <span className={cx(styles.badge, today.open && styles.open)}>
                {today.open ? 'Đang mở' : 'Đã đóng'}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
