import type { CSSProperties } from 'react';

import type { TListItem } from '@/lib/api/schemas';
import { Icon } from '@/components/ui/Icon';

import styles from './Blocks.module.css';
import { InlineHtml } from './InlineHtml';

type ListBlockProps = {
  style: 'ordered' | 'unordered' | 'checklist';
  start?: number;
  counterType?: string;
  items: TListItem[];
  siteOrigin: string;
  doneLabel: string;
  todoLabel: string;
};

/** `counterType` của backend → `list-style-type` CSS. */
const COUNTER: Record<string, CSSProperties['listStyleType']> = {
  numeric: 'decimal',
  'lower-roman': 'lower-roman',
  'upper-roman': 'upper-roman',
  'lower-alpha': 'lower-alpha',
  'upper-alpha': 'upper-alpha',
};

/** Danh sách có thứ tự / không thứ tự / checklist, lồng tối đa 3 cấp (đệ quy). */
export function ListBlock(props: ListBlockProps) {
  const { style, start, counterType, items, siteOrigin, doneLabel, todoLabel } = props;
  const children = (sub: TListItem[]) =>
    sub.length > 0 && <ListBlock {...props} start={undefined} items={sub} />;

  if (style === 'checklist') {
    return (
      <ul className={styles.checklist}>
        {items.map((item, i) => (
          <li key={i} className={item.checked ? styles.checked : undefined}>
            <span className={styles.checkbox} aria-hidden="true">
              {item.checked && <Icon name="check" size={14} />}
            </span>
            <span className="lb-sr-only">{item.checked ? doneLabel : todoLabel}: </span>
            <InlineHtml html={item.html} siteOrigin={siteOrigin} />
            {children(item.items)}
          </li>
        ))}
      </ul>
    );
  }

  const content = items.map((item, i) => (
    <li key={i}>
      <InlineHtml html={item.html} siteOrigin={siteOrigin} />
      {children(item.items)}
    </li>
  ));
  return style === 'ordered' ? (
    <ol
      start={start}
      style={counterType ? { listStyleType: COUNTER[counterType] ?? 'decimal' } : undefined}
    >
      {content}
    </ol>
  ) : (
    <ul>{content}</ul>
  );
}
