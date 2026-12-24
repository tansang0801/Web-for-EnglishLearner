import { DefaultScheduler, Rating as Grade } from 'ts-fsrs'

export type Rating = 'again' | 'hard' | 'good' | 'easy'
export type Progress = { reviews: number; dueAt: Date; strengthDays: number; fsrs: unknown }

// Ghi rõ phiên bản để nâng thư viện không âm thầm đổi thuật toán.
const scheduler = await DefaultScheduler({ version: 'FSRS-6' })
const GRADES = { again: Grade.Again, hard: Grade.Hard, good: Grade.Good, easy: Grade.Easy } as const

type FsrsCard = ReturnType<typeof scheduler.newCard>

// Sau khi qua database, hai trường ngày là chuỗi chứ không còn là Date.
function revive(fsrs: unknown): FsrsCard {
  const card = fsrs as FsrsCard
  return { ...card, dueAt: new Date(card.dueAt), lastReviewAt: new Date(card.lastReviewAt!) }
}

export function review(progress: Progress | null, rating: Rating, now: Date): Progress {
  const before = progress ? revive(progress.fsrs) : scheduler.newCard({ now })
  // Đồng hồ thiết bị khác có thể chạy nhanh hơn; thư viện ném lỗi nếu now ở ngày UTC trước lượt ôn cuối.
  const at = before.lastReviewAt && before.lastReviewAt > now ? before.lastReviewAt : now
  const { card } = scheduler.review({ card: before, grade: GRADES[rating], now: at })
  return { reviews: (progress?.reviews ?? 0) + 1, dueAt: card.dueAt, strengthDays: card.stability, fsrs: card }
}

export function previewDue(progress: Progress | null, now: Date): Record<Rating, Date> {
  const due = (rating: Rating) => review(progress, rating, now).dueAt
  return { again: due('again'), hard: due('hard'), good: due('good'), easy: due('easy') }
}
