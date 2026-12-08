import { cx } from '@/components/ui/cx';

import styles from './OpenStatus.module.css';

/** Dòng chữ cố định cùng kiểu với OpenStatus (chấm vàng + nhãn mono) — vd. eyebrow do admin nhập. */
export function StatusText({ text, className }: { text: string; className?: string }) {
  return (
    <p className={cx('lb-label', styles.status, className)}>
      <span className={styles.dot} aria-hidden="true" />
      <span>{text}</span>
    </p>
  );
}
