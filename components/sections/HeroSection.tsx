import type { CSSProperties } from 'react';

import type { SectionData } from '@/content';
import { OpenStatus } from '@/components/layout/OpenStatus';
import { StatusText } from '@/components/layout/StatusText';
import { CtaButton } from '@/components/ui/CtaButton';
import { MultilineText } from '@/components/ui/MultilineText';
import { PhotoFrame } from '@/components/ui/PhotoFrame';
import type { OpeningHours } from '@/lib/opening-hours';

import styles from './HeroSection.module.css';

type HeroSectionProps = {
  data: SectionData<'home', 'hero'>;
  /** Giờ từng ngày của site (null = chưa cấu hình) → dòng trạng thái theo hôm nay. */
  openingHours: OpeningHours | null;
  /** Chuỗi giờ của site, vd. "08:00 – 20:00, Thứ 2 – Chủ nhật" — khi không có `openingHours`. */
  hoursLabel: string;
};

const delay = (d: number) => ({ '--d': d }) as CSSProperties;

/**
 * Eyebrow: không khai báo → trạng thái mở cửa tự động; `null` → ẩn; `{ text, withHours }`:
 * kèm giờ + có `openingHours` → dòng trạng thái theo hôm nay (`text` là nhãn khi đang mở);
 * kèm giờ nhưng không có `openingHours` → `${text} · ${hoursLabel}`; không kèm giờ → `text`.
 */
function heroEyebrow(
  eyebrow: HeroSectionProps['data']['eyebrow'],
  openingHours: OpeningHours | null,
  hoursLabel: string,
) {
  if (eyebrow === null) return null;
  if (eyebrow === undefined || eyebrow.withHours) {
    if (openingHours) return <OpenStatus hours={openingHours} openLabel={eyebrow?.text} />;
    const text = [eyebrow?.text, hoursLabel.trim()].filter(Boolean).join(' · ');
    return text ? <StatusText text={text} /> : null;
  }
  return <StatusText text={eyebrow.text} />;
}

/** Hero trang chủ — chứa h1 của trang. */
export function HeroSection({ data, openingHours, hoursLabel }: HeroSectionProps) {
  const eyebrow = heroEyebrow(data.eyebrow, openingHours, hoursLabel);
  return (
    <section className={`lb-container ${styles.hero}`} aria-labelledby="hero-title">
      <div className="lb-enter">
        {eyebrow && (
          <div className={styles.eyebrow} style={delay(0)}>
            {eyebrow}
          </div>
        )}
        <h1 id="hero-title" className={styles.title} style={delay(1)}>
          <MultilineText
            text={data.title}
            highlight={data.highlight}
            highlightClassName={styles.highlight}
          />
        </h1>
        <p className={styles.lead} style={delay(2)}>
          {data.lead}
        </p>
        <div className={styles.ctas} style={delay(3)}>
          {data.ctas.map((cta, i) => (
            <CtaButton
              key={cta.href + cta.label}
              cta={cta}
              size="lg"
              fallbackVariant={i === 0 ? 'primary' : 'outline'}
            />
          ))}
        </div>
      </div>

      <div className={styles.media} data-parallax>
        <PhotoFrame
          image={data.photo.image}
          label={data.photo.label}
          ratio="4/5"
          sizes="(max-width: 820px) 100vw, 42vw"
          priority
          className={styles.photo}
        />
        {data.chip && (
          <p className={styles.chip}>
            <span className={styles.chipValue}>{data.chip.value}</span>
            <span className={styles.chipText}>
              <MultilineText text={data.chip.text} />
            </span>
          </p>
        )}
      </div>
    </section>
  );
}
