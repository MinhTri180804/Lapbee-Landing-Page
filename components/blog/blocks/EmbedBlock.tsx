import styles from './Blocks.module.css';
import { InlineHtml } from './InlineHtml';

/**
 * Host được phép nhúng theo dịch vụ (backend dựng `embedUrl` từ service + id; landing kiểm lại).
 * URL không khớp → không render gì (lớp bảo vệ thứ hai).
 */
const EMBED_HOSTS: Record<string, string> = {
  youtube: 'www.youtube.com',
  vimeo: 'player.vimeo.com',
  codepen: 'codepen.io',
  codesandbox: 'codesandbox.io',
};

export function isAllowedEmbed(service: string, embedUrl: string): boolean {
  try {
    const url = new URL(embedUrl);
    return url.protocol === 'https:' && url.hostname === EMBED_HOSTS[service];
  } catch {
    return false;
  }
}

type EmbedBlockProps = {
  service: string;
  embedUrl: string;
  width: number;
  height: number;
  captionHtml?: string;
  title: string;
  siteOrigin: string;
};

export function EmbedBlock({
  service,
  embedUrl,
  width,
  height,
  captionHtml,
  title,
  siteOrigin,
}: EmbedBlockProps) {
  if (!isAllowedEmbed(service, embedUrl)) return null;
  return (
    <figure className={styles.embed}>
      <div className={styles.embedFrame} style={{ aspectRatio: `${width} / ${height}` }}>
        <iframe
          src={embedUrl}
          title={title}
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          // Trình phát cần script + same-origin của chính nó; không cho điều hướng trang cha.
          sandbox="allow-scripts allow-same-origin allow-presentation allow-popups allow-forms"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowFullScreen
        />
      </div>
      {captionHtml && <InlineHtml as="figcaption" html={captionHtml} siteOrigin={siteOrigin} />}
    </figure>
  );
}
