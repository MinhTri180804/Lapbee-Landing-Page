import { z } from 'zod';

import { Cta, Heading, IconName, Text } from '../common';

/** Quy trình các bước (cột trái dính khi cuộn, danh sách bước bên phải). */
export const ProcessSection = z.object({
  label: Text,
  title: Heading,
  intro: Text,
  cta: Cta,
  steps: z
    .array(
      z.object({
        icon: IconName,
        title: Text,
        /** Admin có thể để trống → không render. */
        body: Text.optional(),
        /** Nhãn mono góc phải, vd. "0đ · miễn phí". Trống → không render. */
        meta: Text.optional(),
      }),
    )
    // Không giới hạn trên (backend không giới hạn); dưới 2 bước thì override giữ bản tĩnh.
    .min(2),
});
