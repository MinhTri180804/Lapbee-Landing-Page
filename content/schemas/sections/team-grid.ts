import { z } from 'zod';

import { Heading, Image, Text } from '../common';

/** Lưới thành viên. */
export const TeamGridSection = z.object({
  /** Tiêu đề h2 (ẩn trực quan, giữ thứ bậc heading). */
  heading: Heading,
  members: z
    .array(
      z.object({
        name: Text,
        /** Admin không bắt buộc vai trò. */
        role: Text.optional(),
        /** Năm gia nhập (ràng buộc như backend: 1900–2100). */
        since: z.number().int().min(1900).max(2100),
        /** Giới thiệu ngắn (≤ 160 ký tự theo admin), hiện dưới vai trò. */
        bio: Text.optional(),
        /** null → placeholder "CHÂN DUNG". */
        photo: Image.nullable(),
      }),
    )
    // Rỗng được (admin ẩn hết) → không render lưới.
    .max(60),
});
