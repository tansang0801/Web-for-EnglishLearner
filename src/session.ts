import type { NewCard } from './importList.ts'
import type { Progress } from './schedule.ts'

export type SessionCard = NewCard & { id: string; isSample: boolean; progress: Progress | null }

const REQUEUE_MS = 20 * 60_000

export function advance(queue: SessionCard[], progress: Progress | null, now: Date): SessionCard[] {
  const [current, ...rest] = queue
  return current && progress && progress.dueAt.getTime() - now.getTime() <= REQUEUE_MS ? [...rest, { ...current, progress }] : rest
}

export function localDay(now: Date): string {
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
}

// Bảy ngày của tuần có ngày này, từ thứ Hai. Tính theo UTC trên ngày đã chốt, nên không dính múi giờ.
export function weekOf(day: string): string[] {
  const date = new Date(day)
  const monday = date.getTime() - ((date.getUTCDay() + 6) % 7) * 86_400_000
  return Array.from({ length: 7 }, (_, i) => new Date(monday + i * 86_400_000).toISOString().slice(0, 10))
}

// Độ thuộc theo số ngày trí nhớ bền. Các mốc phải khớp với home_summary trong database.
export const masteryLevel = (strengthDays: number): number => 1 + [3, 7, 21, 60].filter(days => strengthDays >= days).length
