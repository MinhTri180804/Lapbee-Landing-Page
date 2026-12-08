import { z } from 'zod';

import { Heading, IconName, Text } from '../common';

/** Band tối "Cách chúng tôi làm việc": các cam kết. */
export const PrinciplesSection = z.object({
  label: Text,
  title: Heading,
  intro: Text,
  items: z
    .array(
      z.object({
        icon: IconName,
        title: Text,
        /** Admin có thể để trống → không render. */
        body: Text.optional(),
        /** Dòng "bằng chứng" có dấu check, vd. "Phiếu báo giá có chữ ký". Trống → không render. */
        proof: Text.optional(),
      }),
    )
    // Không giới hạn trên (backend không giới hạn).
    .min(1),
});
