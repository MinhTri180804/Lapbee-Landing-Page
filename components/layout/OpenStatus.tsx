'use client';

import { useEffect, useState } from 'react';

import { cx } from '@/components/ui/cx';
import { isOpenAt, type OpeningHours } from '@/lib/opening-hours';

import styles from './OpenStatus.module.css';

type OpenStatusProps = {
  hours: OpeningHours;
  /** Chuỗi giờ để hiện, vd. "08:00 – 20:00, Thứ 2 – Chủ nhật". */
  hoursLabel: string;
  className?: string;
};

type Status = 'unknown' | 'open' | 'closed';

/**
 * "Đang nhận máy · 08:00 – 20:00, …" theo `hours.timezone` (giờ Việt Nam), giờ riêng từng ngày.
 * HTML tĩnh hiển thị "Giờ mở cửa" (đúng mọi lúc); trình duyệt cập nhật trạng thái thật sau khi tải
 * và mỗi phút — trang vẫn là SSG, không phụ thuộc giờ lúc build.
 */
export function OpenStatus({ hours, hoursLabel, className }: OpenStatusProps) {
  const [status, setStatus] = useState<Status>('unknown');

  useEffect(() => {
    const update = () => setStatus(isOpenAt(hours) ? 'open' : 'closed');
    update();
    const timer = window.setInterval(update, 60_000);
    return () => window.clearInterval(timer);
  }, [hours]);

  const label =
    status === 'open' ? 'Đang nhận máy' : status === 'closed' ? 'Đã đóng cửa' : 'Giờ mở cửa';
  return (
    <p className={cx('lb-label', styles.status, className)}>
      <span className={cx(styles.dot, status === 'open' && styles.live)} aria-hidden="true" />
      <span>{[label, hoursLabel.trim()].filter(Boolean).join(' · ')}</span>
    </p>
  );
}
