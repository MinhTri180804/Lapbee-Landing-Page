/**
 * Nhớ `id` webhook đã xử lý (backend có thể gửi trùng khi thử lại).
 *
 * Trong bộ nhớ của từng instance, giới hạn số lượng và thời gian. Passenger chạy nhiều instance
 * nên một `id` trùng có thể tới instance khác — chấp nhận được vì gọi `revalidateTag` hai lần
 * không gây hại (chỉ làm mới thêm một lần). Mục đích là bớt việc thừa, không phải bảo đảm tuyệt đối.
 */
export class RecentIds {
  private readonly seen = new Map<string, number>();

  constructor(
    private readonly maxSize = 1000,
    private readonly ttlMs = 24 * 60 * 60 * 1000,
  ) {}

  has(id: string, now = Date.now()): boolean {
    const at = this.seen.get(id);
    if (at === undefined) return false;
    if (now - at > this.ttlMs) {
      this.seen.delete(id);
      return false;
    }
    return true;
  }

  add(id: string, now = Date.now()): void {
    this.seen.delete(id);
    this.seen.set(id, now);
    // Map giữ thứ tự thêm vào → phần tử đầu là cũ nhất.
    while (this.seen.size > this.maxSize) {
      const oldest = this.seen.keys().next().value;
      if (oldest === undefined) break;
      this.seen.delete(oldest);
    }
  }
}
