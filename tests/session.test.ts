import { expect, test } from 'vitest'
import { advance, forecast, localDay, masteryLevel, nextReview, type SessionCard, weekOf } from '../src/session.ts'

const now = new Date('2026-12-23T10:00:00Z')
const card = (id: string): SessionCard => ({ id, isSample: false, progress: null, word: id, meaning: id, ipa: '', example: '', word_class: '', cloze_example: '' })
const [a, b] = [card('a'), card('b')]
const dueIn = (minutes: number) => ({ reviews: 1, dueAt: new Date(now.getTime() + minutes * 60000), strengthDays: 1, fsrs: {} })
const ids = (queue: SessionCard[]) => queue.map(c => c.id)

test('thẻ hẹn lại trong 20 phút quay lại cuối buổi học', () => {
  expect(ids(advance([a, b], dueIn(10), now))).toEqual(['b', 'a'])
  expect(advance([a, b], dueIn(10), now)[1].progress).toEqual(dueIn(10))
  expect(ids(advance([a, b], dueIn(20), now))).toEqual(['b', 'a'])
  expect(ids(advance([a, b], dueIn(21), now))).toEqual(['b'])
  expect(ids(advance([a, b], null, now))).toEqual(['b'])
  expect(ids(advance([a], dueIn(1), now))).toEqual(['a'])
  expect(advance([], dueIn(1), now)).toEqual([])
})

test('localDay theo giờ thiết bị', () => {
  expect(localDay(new Date('2026-12-23T16:59:59Z'))).toBe('2026-12-23')
  expect(localDay(new Date('2026-12-23T17:00:00Z'))).toBe('2026-12-24')
})

test('weekOf: bảy ngày từ thứ Hai, kể cả Chủ nhật và lúc qua năm mới', () => {
  const week = ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']
  expect(weekOf('2026-12-28')).toEqual(week)
  expect(weekOf('2027-01-01')).toEqual(week)
  expect(weekOf('2027-01-03')).toEqual(week)
})

test('độ thuộc: đúng các mốc 3, 7, 21, 60 ngày như home_summary', () => {
  expect([0.1, 2.9, 3, 6.9, 7, 20.9, 21, 59.9, 60, 900].map(masteryLevel)).toEqual([1, 1, 2, 2, 3, 3, 4, 4, 5, 5])
})

test('forecast: 7 ngày theo giờ trên thiết bị, hôm nay gồm cả thẻ đã đến hạn', () => {
  // now là 17 giờ ngày 23 ở Asia/Saigon; 17:00Z là 0 giờ ngày 24.
  const upcoming = ['2026-12-23T16:59:00Z', '2026-12-23T17:00:00Z', '2026-12-29T16:00:00Z'].map(t => new Date(t))
  expect(forecast(5, upcoming, now)).toEqual([6, 1, 0, 0, 0, 0, 1])
})

test('nextReview: gộp các thẻ trong một giờ kể từ thẻ đầu tiên', () => {
  const at = (minutes: number) => new Date(now.getTime() + minutes * 60_000)
  expect(nextReview([at(180), at(200), at(240), at(900)])).toEqual({ at: at(180), count: 2 })
  expect(nextReview([])).toBeNull()
})
