import { randomUUID } from 'node:crypto';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { POST } from '@/app/api/revalidate/route';
import { RecentIds } from '@/lib/revalidate/dedupe';
import { MAX_SKEW_SECONDS, signPayload, verifySignature } from '@/lib/revalidate/signature';

const revalidateTag = vi.hoisted(() => vi.fn());
vi.mock('next/cache', () => ({ revalidateTag }));

const SECRET = 's'.repeat(40);
const now = () => Math.floor(Date.now() / 1000);

function request(
  body: unknown,
  opts: { secret?: string; ts?: number; signature?: string; raw?: string } = {},
) {
  const raw = opts.raw ?? JSON.stringify(body);
  const ts = opts.ts ?? now();
  return new Request('http://localhost/api/revalidate', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-lapbee-timestamp': String(ts),
      'x-lapbee-signature': opts.signature ?? signPayload(opts.secret ?? SECRET, ts, raw),
    },
    body: raw,
  });
}

const event = (tags: string[] = ['posts', 'post:mua-he', 'categories']) => ({
  id: randomUUID(),
  occurredAt: new Date().toISOString(),
  tags,
});

beforeEach(() => {
  vi.stubEnv('REVALIDATE_SECRET', SECRET);
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  revalidateTag.mockReset();
});

describe('verifySignature', () => {
  const base = { secret: SECRET, rawBody: '{"a":1}', nowSeconds: 1_700_000_000 };
  const sig = signPayload(SECRET, 1_700_000_000, '{"a":1}');

  it('đúng định dạng README backend: sha256=<hex của HMAC(ts + "." + body)>', () => {
    expect(sig).toMatch(/^sha256=[0-9a-f]{64}$/);
    expect(verifySignature({ ...base, timestampHeader: '1700000000', signatureHeader: sig })).toBe(
      'ok',
    );
  });

  it('thiếu header / timestamp sai dạng / lệch quá 300 giây / body bị sửa', () => {
    expect(verifySignature({ ...base, timestampHeader: null, signatureHeader: sig })).toBe(
      'missing',
    );
    expect(verifySignature({ ...base, timestampHeader: '17e8', signatureHeader: sig })).toBe(
      'invalid',
    );
    expect(
      verifySignature({
        ...base,
        nowSeconds: base.nowSeconds + MAX_SKEW_SECONDS + 1,
        timestampHeader: '1700000000',
        signatureHeader: sig,
      }),
    ).toBe('expired');
    expect(
      verifySignature({
        ...base,
        rawBody: '{"a":2}',
        timestampHeader: '1700000000',
        signatureHeader: sig,
      }),
    ).toBe('invalid');
    expect(
      verifySignature({ ...base, timestampHeader: '1700000000', signatureHeader: 'sha256=abc' }),
    ).toBe('invalid');
  });
});

describe('POST /api/revalidate', () => {
  it('chữ ký đúng → 200, revalidateTag từng tag (profile max)', async () => {
    const body = event(['posts', 'post:mua-he', 'posts']);
    const res = await POST(request(body));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      revalidated: true,
      id: body.id,
      tags: ['posts', 'post:mua-he'],
    });
    expect(revalidateTag.mock.calls).toEqual([
      ['posts', 'max'],
      ['post:mua-he', 'max'],
    ]);
  });

  it('chữ ký sai (khác secret) → 401, không revalidate', async () => {
    const res = await POST(request(event(), { secret: 'x'.repeat(40) }));
    expect(res.status).toBe(401);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it('timestamp quá hạn (> 5 phút) → 401', async () => {
    const res = await POST(request(event(), { ts: now() - 301 }));
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'signature_expired' });
  });

  it('trùng id → 200 duplicate, không revalidate lần hai', async () => {
    const body = event(['site']);
    expect((await POST(request(body))).status).toBe(200);
    const again = await POST(request(body));
    expect(again.status).toBe(200);
    expect(await again.json()).toMatchObject({ revalidated: false, duplicate: true });
    expect(revalidateTag).toHaveBeenCalledTimes(1);
  });

  it('body sai (JSON hỏng, thiếu tags, > 50 tag, tag lạ) → 400', async () => {
    expect((await POST(request(null, { raw: '{not json' }))).status).toBe(400);
    expect((await POST(request({ id: 'x', occurredAt: new Date().toISOString() }))).status).toBe(
      400,
    );
    expect(
      (await POST(request(event(Array.from({ length: 51 }, (_, i) => `post:a-${i}`))))).status,
    ).toBe(400);
    expect((await POST(request(event(['<script>'])))).status).toBe(400);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it('thiếu REVALIDATE_SECRET → 503 (cấu hình server, backend thử lại)', async () => {
    vi.stubEnv('REVALIDATE_SECRET', '');
    expect((await POST(request(event()))).status).toBe(503);
  });
});

describe('RecentIds', () => {
  it('giới hạn số lượng và thời gian', () => {
    const ids = new RecentIds(2, 1000);
    ids.add('a', 0);
    ids.add('b', 0);
    ids.add('c', 0);
    expect(ids.has('a', 0)).toBe(false);
    expect(ids.has('c', 999)).toBe(true);
    expect(ids.has('c', 1001)).toBe(false);
  });
});
