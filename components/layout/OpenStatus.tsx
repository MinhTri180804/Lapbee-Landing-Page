'use client';

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';

import { Icon } from '@/components/ui/Icon';
import { cx } from '@/components/ui/cx';
import {
  openingRows,
  statusLine,
  todayStatus,
  type OpeningHours,
  type TodayStatus,
} from '@/lib/opening-hours';

import styles from './OpenStatus.module.css';

type OpenStatusProps = {
  hours: OpeningHours;
  /** Nhãn khi đang mở (vd. eyebrow admin nhập); mặc định "Đang nhận máy". */
  openLabel?: string;
  /** Bảng chi tiết mở xuống dưới (mặc định) hay lên trên (vd. cuối menu mobile, footer). */
  placement?: 'bottom' | 'top';
  /** Canh bảng theo mép trái (mặc định) hay mép phải của dòng (cột sát phải, như footer). */
  align?: 'start' | 'end';
  className?: string;
};

/** Trễ khi rời chuột để kịp di từ icon sang bảng chi tiết. */
const CLOSE_DELAY = 150;

/**
 * Một dòng "Đang nhận máy · 08:00 – 20:00" theo khung giờ của HÔM NAY (giờ Việt Nam), kèm icon:
 * rê chuột vào dòng (hoặc focus icon) → bảng 7 ngày, ngày nghỉ và lý do nghỉ; bấm / chạm icon để
 * bật tắt.
 * HTML tĩnh hiển thị "Giờ mở cửa" (đúng mọi lúc); trình duyệt tính trạng thái thật sau khi tải
 * và mỗi phút — trang vẫn là SSG, không phụ thuộc giờ lúc build.
 */
export function OpenStatus({
  hours,
  openLabel,
  placement = 'bottom',
  align = 'start',
  className,
}: OpenStatusProps) {
  const [status, setStatus] = useState<TodayStatus | null>(null);
  const [hovered, setHovered] = useState(false);
  const [pinned, setPinned] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const panelId = useId();
  const open = hovered || pinned;

  useEffect(() => {
    const update = () => setStatus(todayStatus(hours));
    update();
    const id = window.setInterval(update, 60_000);
    return () => window.clearInterval(id);
  }, [hours]);

  const close = useCallback(() => {
    setHovered(false);
    setPinned(false);
  }, []);

  // Esc hoặc chạm ra ngoài → đóng.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) close();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [open, close]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const enter = () => {
    window.clearTimeout(timer.current);
    setHovered(true);
  };
  const leave = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setHovered(false), CLOSE_DELAY);
  };
  // Chỉ chuột thật mở/đóng theo hover; chạm (touch/pen) dùng nút icon, tránh vừa mở vừa đóng.
  const pointerEnter = (e: ReactPointerEvent) => e.pointerType === 'mouse' && enter();
  const pointerLeave = (e: ReactPointerEvent) => e.pointerType === 'mouse' && leave();
  // Bấm icon: đang mở (do hover hay đã ghim) → đóng; đang đóng → ghim mở.
  const toggle = () => (open ? close() : setPinned(true));

  const rows = openingRows(hours) ?? [];
  const label = statusLine(status, openLabel?.trim() || undefined);

  return (
    <div ref={rootRef} className={cx(styles.status, className)}>
      {/* Rê chuột vào cả dòng (chấm, chữ, icon) → hiện bảng chi tiết. */}
      <span className={styles.line} onPointerEnter={pointerEnter} onPointerLeave={pointerLeave}>
        <span className={cx(styles.dot, status?.open && styles.live)} aria-hidden="true" />
        <span className={cx('lb-label', styles.label)}>{label}</span>
        <button
          type="button"
          className={styles.trigger}
          aria-label="Giờ mở cửa từng ngày"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={toggle}
          onFocus={enter}
          onBlur={leave}
        >
          <Icon name="info" size={14} />
        </button>
      </span>
      <div
        id={panelId}
        role="region"
        aria-label="Giờ mở cửa từng ngày"
        className={cx(
          styles.panel,
          placement === 'top' && styles.top,
          align === 'end' && styles.end,
        )}
        hidden={!open}
        onPointerEnter={pointerEnter}
        onPointerLeave={pointerLeave}
      >
        <p className={cx('lb-label', styles.panelTitle)}>Giờ mở cửa</p>
        <ul className={styles.days}>
          {rows.map((row) => {
            const isToday = status?.day === row.day;
            return (
              <li
                key={row.day}
                className={cx(styles.day, isToday && styles.today)}
                aria-current={isToday ? 'date' : undefined}
              >
                <span className={styles.dayLabel}>
                  {row.label}
                  {isToday && <span className={styles.todayTag}>Hôm nay</span>}
                </span>
                <span className={cx(styles.dayTime, !row.time && styles.closed)}>
                  {row.time ?? 'Nghỉ'}
                </span>
                {row.closedReason && <span className={styles.reason}>{row.closedReason}</span>}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
