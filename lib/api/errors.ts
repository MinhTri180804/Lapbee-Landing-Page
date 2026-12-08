/**
 * Lỗi khi gọi backend. Mọi lỗi đều được THROW (không trả dữ liệu rỗng) để Next.js
 * giữ bản cache tốt gần nhất. Riêng `ApiNotFoundError` → trang gọi `notFound()`.
 * Không đưa token/secret vào message.
 *
 * `name` đặt cố định bằng chuỗi (không dùng tên class) vì bản build production rút gọn tên class.
 */
export class ApiError extends Error {
  override name = 'ApiError';
  readonly url: string;
  constructor(message: string, url: string, options?: { cause?: unknown }) {
    super(message, options);
    this.url = url;
  }
}

/** Backend trả 404. */
export class ApiNotFoundError extends ApiError {
  override name = 'ApiNotFoundError';
}

/** Backend trả status không phải 2xx (khác 404). */
export class ApiHttpError extends ApiError {
  override name = 'ApiHttpError';
  readonly status: number;
  /** `code` trong body `application/problem+json` (vd. UNAUTHENTICATED, RATE_LIMITED). */
  readonly code: string | undefined;
  constructor(status: number, url: string, details: { code?: string; retryAfter?: string } = {}) {
    const extra = [
      details.code && `code=${details.code}`,
      details.retryAfter && `retry-after=${details.retryAfter}`,
    ]
      .filter(Boolean)
      .join(' ');
    super(`Backend trả HTTP ${status}${extra ? ` (${extra})` : ''}: ${url}`, url);
    this.status = status;
    this.code = details.code;
  }
}

/** Quá thời gian chờ (mặc định 8 giây). */
export class ApiTimeoutError extends ApiError {
  override name = 'ApiTimeoutError';
}

/** Không kết nối được (DNS, từ chối kết nối, mạng). */
export class ApiNetworkError extends ApiError {
  override name = 'ApiNetworkError';
}

/** Response không phải JSON hoặc sai schema. */
export class ApiInvalidResponseError extends ApiError {
  override name = 'ApiInvalidResponseError';
}

export function isApiNotFound(error: unknown): error is ApiNotFoundError {
  return error instanceof ApiNotFoundError;
}
