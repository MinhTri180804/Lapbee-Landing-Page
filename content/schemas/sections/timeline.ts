import { z } from 'zod';

import { Heading, Photo, Text } from '../common';

/** Dòng thời gian Hành trình: mỗi chương một năm, 0–n ảnh hoặc một trích dẫn. */
export const TimelineSection = z.object({
  /** Tiêu đề h2 ẩn cho cả dòng thời gian. */
  heading: Heading,
  chapters: z
    .array(
      z.object({
        year: z.string().regex(/^\d{4}$/, 'year dạng YYYY'),
        title: Text,
        /** Admin không bắt buộc đoạn mô tả. */
        body: Text.optional(),
        photos: z.array(Photo).max(12).default([]),
        /** Admin chỉ bắt buộc nội dung trích dẫn; người nói / vai trò có thể trống. */
        quote: z.object({ text: Text, author: Text.optional(), role: Text.optional() }).optional(),
      }),
    )
    // Rỗng được (admin chưa có mốc nào) → không render dòng thời gian.
    .max(50),
});
