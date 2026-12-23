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
