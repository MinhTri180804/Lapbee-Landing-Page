import { cx } from '@/components/ui/cx';
import { Icon } from '@/components/ui/Icon';
import type { IconName } from '@/components/ui/icons';

import styles from './Blocks.module.css';
import { InlineHtml } from './InlineHtml';

const VARIANTS: Record<string, { icon: IconName; className: string | undefined }> = {
  info: { icon: 'info', className: styles.info },
  tip: { icon: 'lightbulb', className: styles.tip },
  warning: { icon: 'triangle-alert', className: styles.warning },
  danger: { icon: 'octagon-alert', className: styles.danger },
};

type CalloutBlockProps = { variant: string; title: string; html: string; siteOrigin: string };

/** Hộp chú thích. `title` là CHỮ THUẦN (React tự escape); `variant` lạ → info. */
export function CalloutBlock({ variant, title, html, siteOrigin }: CalloutBlockProps) {
  const v = VARIANTS[variant] ?? VARIANTS.info!;
  return (
    <aside className={cx(styles.callout, v.className)}>
      <Icon name={v.icon} size={20} />
      <div>
        {title && <p className={styles.calloutTitle}>{title}</p>}
        <InlineHtml as="p" html={html} siteOrigin={siteOrigin} />
      </div>
    </aside>
  );
}
