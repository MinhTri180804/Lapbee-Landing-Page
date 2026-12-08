import { highlightCode, languageLabel } from '@/lib/html/highlight';

import styles from './Blocks.module.css';

/**
 * Khối code: `code` là CHỮ THUẦN — Shiki escape toàn bộ và tô màu trên server (không JS ở client).
 * Kết quả của Shiki là HTML do thư viện tự dựng (không chứa HTML từ backend) nên render trực tiếp.
 */
export async function CodeBlock({ code, language }: { code: string; language: string }) {
  const html = await highlightCode(code, language);
  return (
    <figure className={styles.code}>
      <figcaption className={`lb-label ${styles.codeLang}`}>{languageLabel(language)}</figcaption>
      <div className={styles.codeBody} dangerouslySetInnerHTML={{ __html: html }} />
    </figure>
  );
}
