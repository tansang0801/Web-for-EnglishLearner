import type { NewCard } from './importList.ts'
import type { Progress } from './schedule.ts'

export type SessionCard = NewCard & { id: string; cloze_example: string; isSample: boolean; progress: Progress | null }
export type Choice = { word: string; meaning: string }

export const REQUEUE_MS = 20 * 60_000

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

export function formatInterval(from: Date, to: Date): string {
  const minutes = (to.getTime() - from.getTime()) / 60_000
  if (minutes < 1) return '<1 phút'
  if (Math.round(minutes) < 60) return `${Math.round(minutes)} phút`
  if (Math.round(minutes / 60) < 24) return `${Math.round(minutes / 60)} giờ`
  const days = minutes / 1440
  if (Math.round(days) < 30) return `${Math.round(days)} ngày`
  if (Math.round(days / 30) < 12) return `${Math.round(days / 30)} tháng`
  return `${Math.round(days / 365)} năm`
}

// Số thẻ đến hạn của hôm nay (gồm thẻ đã đến hạn) và 6 ngày sau, theo giờ trên thiết bị.
export function forecast(due: number, upcoming: Date[], now: Date): number[] {
  return Array.from({ length: 7 }, (_, i) => {
    const day = localDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() + i))
    return (i === 0 ? due : 0) + upcoming.filter(at => localDay(at) === day).length
  })
}

// Lần có thẻ sắp tới. Các thẻ của một buổi học đến hạn lệch nhau vài phút, nên gộp trong một giờ. upcoming đã xếp theo giờ.
export function nextReview(upcoming: Date[]): { at: Date; count: number } | null {
  const [at] = upcoming
  return at ? { at, count: upcoming.filter(other => other.getTime() - at.getTime() < 3_600_000).length } : null
}
