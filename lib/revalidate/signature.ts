import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Kiểm chữ ký webhook của backend (README backend, mục "Hợp đồng webhook"):
 *   X-Lapbee-Timestamp: unix giây lúc gửi
 *   X-Lapbee-Signature: "sha256=" + hex(HMAC-SHA256(REVALIDATE_SECRET, timestamp + "." + rawBody))
 * Tính trên RAW BODY đúng như nhận được (chưa parse JSON). So sánh thời gian không đổi.
 */

/** Lệch giờ tối đa giữa backend và landing (giây) — chống gửi lại request cũ. */
export const MAX_SKEW_SECONDS = 300;

export type SignatureCheck = 'ok' | 'missing' | 'expired' | 'invalid';

export function signPayload(secret: string, timestamp: number, rawBody: string): string {
  return `sha256=${createHmac('sha256', secret).update(`${timestamp}.${rawBody}`).digest('hex')}`;
}

export function verifySignature(input: {
  secret: string;
  rawBody: string;
  timestampHeader: string | null;
  signatureHeader: string | null;
  nowSeconds: number;
}): SignatureCheck {
  const { secret, rawBody, timestampHeader, signatureHeader, nowSeconds } = input;
  if (!timestampHeader || !signatureHeader) return 'missing';
  if (!/^\d{1,12}$/.test(timestampHeader)) return 'invalid';
  const timestamp = Number(timestampHeader);
  if (Math.abs(nowSeconds - timestamp) > MAX_SKEW_SECONDS) return 'expired';

  const expected = Buffer.from(signPayload(secret, timestamp, rawBody));
  const received = Buffer.from(signatureHeader);
  return expected.length === received.length && timingSafeEqual(expected, received)
    ? 'ok'
    : 'invalid';
}
