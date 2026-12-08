import { revalidateTag } from 'next/cache';
import { z } from 'zod';

import { getServerEnv } from '@/lib/env';
import { RecentIds } from '@/lib/revalidate/dedupe';
import { verifySignature } from '@/lib/revalidate/signature';

/**
 * POST /api/revalidate — webhook backend gọi khi nội dung công khai đổi (docs/WEBHOOK.md).
 *
 * Thứ tự: đọc raw body → kiểm chữ ký HMAC + thời gian (±300 giây) → validate body → bỏ qua `id`
 * đã xử lý → `revalidateTag(tag, 'max')` cho từng tag → 200.
 * Mã trả về: chữ ký sai/thiếu/quá hạn 401, body sai 400, quá lớn 413; KHÔNG trả 5xx cho lỗi do request
 * (backend sẽ thử lại tới 10 lần). Thiếu REVALIDATE_SECRET (cấu hình server) → 503.
 * Chỉ nhận POST: method khác Next tự trả 405. Không log secret hay chữ ký.
 *
 * `revalidateTag(tag, 'max')` (Next 16): đánh dấu cũ; request kế tiếp nhận bản cũ trong lúc dựng bản
 * mới ở nền. Bản mới chỉ thay khi dựng thành công → backend lỗi đúng lúc đó vẫn giữ trang cũ.
 */
export const dynamic = 'force-dynamic';

/** Body tối đa ~ 50 tag × 256 ký tự + phần còn lại. */
const MAX_BODY_BYTES = 32 * 1024;

const Tag = z.string().regex(/^[a-z0-9][a-z0-9:_-]{0,255}$/, 'tag không hợp lệ');
const WebhookBody = z.object({
  id: z.string().min(1).max(100),
  occurredAt: z.iso.datetime({ offset: true }),
  tags: z.array(Tag).min(1).max(50),
});

const processed = new RecentIds();

const json = (status: number, body: Record<string, unknown>) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(request: Request): Promise<Response> {
  const { revalidateSecret } = getServerEnv();
  if (!revalidateSecret) {
    console.error('[revalidate] thiếu REVALIDATE_SECRET — từ chối webhook');
    return json(503, { error: 'not_configured' });
  }

  const length = Number(request.headers.get('content-length') ?? 0);
  if (length > MAX_BODY_BYTES) return json(413, { error: 'payload_too_large' });
  const rawBody = await request.text();
  if (Buffer.byteLength(rawBody) > MAX_BODY_BYTES) return json(413, { error: 'payload_too_large' });

  const check = verifySignature({
    secret: revalidateSecret,
    rawBody,
    timestampHeader: request.headers.get('x-lapbee-timestamp'),
    signatureHeader: request.headers.get('x-lapbee-signature'),
    nowSeconds: Math.floor(Date.now() / 1000),
  });
  if (check !== 'ok') {
    console.warn(`[revalidate] từ chối: chữ ký ${check}`);
    return json(401, { error: `signature_${check}` });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return json(400, { error: 'invalid_json' });
  }
  const body = WebhookBody.safeParse(payload);
  if (!body.success) {
    return json(400, { error: 'invalid_body', issues: z.flattenError(body.error).fieldErrors });
  }

  const { id, tags } = body.data;
  if (processed.has(id)) {
    return json(200, { revalidated: false, duplicate: true, id });
  }
  const unique = [...new Set(tags)];
  for (const tag of unique) revalidateTag(tag, 'max');
  processed.add(id);

  console.log(`[revalidate] ${id}: ${unique.join(', ')}`);
  return json(200, { revalidated: true, id, tags: unique, now: Date.now() });
}
