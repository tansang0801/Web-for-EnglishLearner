import { DefaultScheduler } from 'ts-fsrs'
import { expect, test } from 'vitest'
import { EXAMPLE_INTERVALS } from '../src/screens/Landing.tsx'
import { previewDue, review, type Progress, type Rating } from '../src/schedule.ts'
import { formatInterval } from '../src/session.ts'

const now = new Date('2026-12-23T10:00:00Z')
const mins = (p: Progress) => (p.dueAt.getTime() - now.getTime()) / 60000

test('thẻ mới hẹn lại đúng theo mức nhớ', () => {
  expect(mins(review(null, 'again', now))).toBe(1)
  expect(mins(review(null, 'good', now))).toBe(10)
  expect(mins(review(null, 'easy', now))).toBeGreaterThan(24 * 60)
  expect(review(null, 'good', now).reviews).toBe(1)
})

test('đi qua database (JSON) không làm đổi kết quả', () => {
  const p = review(null, 'easy', now)
  const stored = { ...p, fsrs: JSON.parse(JSON.stringify(p.fsrs)) }
  expect(review(stored, 'good', p.dueAt)).toEqual(review(p, 'good', p.dueAt))
})

test('nhớ đúng hạn thì bền hơn, quên thì kém bền hơn', () => {
  const p = review(null, 'easy', now)
  expect(review(p, 'good', p.dueAt).strengthDays).toBeGreaterThan(p.strengthDays)
  expect(review(p, 'again', p.dueAt).strengthDays).toBeLessThan(p.strengthDays)
})

test('con số trên nút đúng bằng kết quả khi bấm', () => {
  const p = review(null, 'easy', now)
  for (const rating of ['again', 'hard', 'good', 'easy'] as const) {
    expect(previewDue(p, p.dueAt)[rating]).toEqual(review(p, rating, p.dueAt).dueAt)
  }
  const fresh = previewDue(null, now)
  expect(fresh.again).toEqual(new Date('2026-12-23T10:01:00Z'))
  expect(fresh.good).toEqual(new Date('2026-12-23T10:10:00Z'))
})

test.each([
  ['lệch 2 giây qua 00:00 UTC', '2026-12-23T00:00:01Z', '2026-12-22T23:59:59Z'],
  ['lượt ôn trước nằm ở 30 ngày sau', '2027-01-22T10:00:00Z', '2026-12-23T10:00:00Z'],
])('đồng hồ hai thiết bị lệch nhau: %s', (_, last, current) => {
  const p = review(null, 'good', new Date(last))
  for (const rating of ['again', 'hard', 'good', 'easy'] as const) {
    expect(review(p, rating, new Date(current)).dueAt.getTime()).toBeGreaterThanOrEqual(Date.parse(last))
    expect(previewDue(p, new Date(current))[rating].getTime()).toBeGreaterThanOrEqual(Date.parse(last))
  }
})

test('strengthDays là số ngày tới khi khả năng nhớ còn 90%, fsrs đủ nhỏ để lưu', async () => {
  const { model } = await DefaultScheduler({ version: 'FSRS-6' })
  const paths: Rating[][] = [['again'], ['hard'], ['good'], ['easy'], ['good', 'good', 'good', 'again', 'hard', 'easy'], Array<Rating>(30).fill('easy'), Array<Rating>(30).fill('again')]
  for (const path of paths) {
    let p: Progress | null = null
    let at = now
    for (const rating of path) {
      p = review(p, rating, at)
      at = p.dueAt
      const recall = model.forgettingCurve(p.fsrs as Parameters<typeof model.forgettingCurve>[0], p.strengthDays)
      expect(recall).toBeCloseTo(0.9, 3)
      expect(JSON.stringify(p.fsrs).length).toBeLessThan(2000)
    }
    expect(p!.reviews).toBe(path.length)
  }
})

test('formatInterval', () => {
  const show = (seconds: number) => formatInterval(now, new Date(now.getTime() + seconds * 1000))
  const day = 86400
  expect([30, 6 * 60, 3 * 3600, 8 * day, 60 * day, 730 * day].map(show))
    .toEqual(['<1 phút', '6 phút', '3 giờ', '8 ngày', '2 tháng', '2 năm'])
})

test('ví dụ trên trang giới thiệu đúng với lịch ôn thật khi lần nào cũng chọn Nhớ', () => {
  let p: Progress | null = null
  let at = now
  const intervals = EXAMPLE_INTERVALS.map(() => {
    p = review(p, 'good', at)
    const shown = formatInterval(at, p.dueAt)
    at = p.dueAt
    return shown
  })
  expect(intervals).toEqual(EXAMPLE_INTERVALS)
})
