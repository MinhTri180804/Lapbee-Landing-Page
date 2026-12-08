#!/usr/bin/env node
/**
 * Gửi một webhook làm mới cache có ký HMAC — giả lập backend để thử `POST /api/revalidate`.
 *
 *   REVALIDATE_SECRET=… node scripts/send-webhook.mjs <url> <tag> [tag…]
 *   REVALIDATE_SECRET=… node scripts/send-webhook.mjs http://localhost:3001/api/revalidate posts post:mua-he
 *
 * Tuỳ chọn qua biến môi trường: WEBHOOK_ID (gửi lại cùng id để thử chống trùng),
 * WEBHOOK_SKEW (lệch timestamp, giây — vd. -400 để thử quá hạn).
 * Chữ ký: "sha256=" + hex(HMAC-SHA256(secret, timestamp + "." + rawBody)) — docs/WEBHOOK.md.
 */
import { createHmac, randomUUID } from 'node:crypto';

const [url, ...tags] = process.argv.slice(2);
const secret = process.env.REVALIDATE_SECRET ?? '';
if (!url || tags.length === 0 || secret.length < 32) {
  console.error(
    'Cách dùng: REVALIDATE_SECRET=<≥32 ký tự> node scripts/send-webhook.mjs <url> <tag> [tag…]',
  );
  process.exit(2);
}

const body = JSON.stringify({
  id: process.env.WEBHOOK_ID || randomUUID(),
  occurredAt: new Date().toISOString(),
  tags,
});
const timestamp = Math.floor(Date.now() / 1000) + Number(process.env.WEBHOOK_SKEW ?? 0);
const signature = `sha256=${createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex')}`;

const res = await fetch(url, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-Lapbee-Timestamp': String(timestamp),
    'X-Lapbee-Signature': signature,
  },
  body,
});
console.log(res.status, await res.text());
process.exit(res.ok ? 0 : 1);
