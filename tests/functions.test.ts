import type { PGlite } from '@electric-sql/pglite'
import { beforeAll, beforeEach, expect, test } from 'vitest'
import { review } from '../src/schedule.ts'
import { A, addDeck, as, B, createDb, resetDb } from './db.ts'

const DAY = '2026-03-10'
const dayFromToday = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10)

let db: PGlite
beforeAll(async () => { db = await createDb() })
beforeEach(() => resetDb(db))

const rows = async (sql: string) => (await db.query<any>(sql)).rows
const callAsA = async (call: string, params: unknown[] = []) =>
  (await as(db, A, () => db.query<any>(`select ${call} as result`, params))).rows[0].result
const sessionCards = (day = DAY) => callAsA('session_cards($1)', [day])
const homeSummary = (day = DAY) => callAsA('home_summary($1)', [day])

function save(card: string, expected: number, { forgot = false, day = dayFromToday(0) } = {}) {
  const next = review(null, forgot ? 'again' : 'good', new Date())
  return callAsA('save_review($1, $2, $3, $4, $5, $6, $7)',
    [card, expected, next.dueAt, next.strengthDays, JSON.stringify(next.fsrs), forgot, day])
}
const stats = () => rows('select reviews, forgotten, new_cards from daily_stats')
const enroll = (deck: string, at = '2026-01-01', learner = A) =>
  db.query('insert into enrollments values ($1, $2, $3)', [learner, deck, at])
const progress = (card: string, dueInMinutes: number, strength = 1, learner = A) =>
  db.query(`insert into card_progress values ($1, $2, 1, now() + $3 * interval '1 minute', $4, '{}')`,
    [learner, card, dueInMinutes, strength])
const studied = (...days: string[]) =>
  db.query('insert into daily_stats select $1, unnest($2::date[]), 1, 0, 0', [A, days])

test('lưu lượt ôn đầu của thẻ mới', async () => {
  const { cards: [card] } = await addDeck(db, A, 'a', 1)
  expect(await save(card!, 0)).toBe(true)
  const [saved] = await rows('select learner_id, reviews, strength_days, fsrs from card_progress')
  expect(saved).toMatchObject({ learner_id: A, reviews: 1 })
  expect(saved.strength_days).toBeCloseTo(saved.fsrs.stability, 3)
  expect(await stats()).toEqual([{ reviews: 1, forgotten: 0, new_cards: 1 }])
})

test('gửi lại y hệt không cộng hai lần', async () => {
  const { cards: [card] } = await addDeck(db, A, 'a', 1)
  await save(card!, 0)
  expect(await save(card!, 0)).toBe(false)
  expect(await stats()).toEqual([{ reviews: 1, forgotten: 0, new_cards: 1 }])
})

test('hai thiết bị cùng ôn một thẻ: chỉ lần đầu được lưu', async () => {
  const { cards: [card] } = await addDeck(db, A, 'a', 1)
  await save(card!, 0)
  expect(await save(card!, 1)).toBe(true)
  const before = await rows('select * from card_progress')
  expect(await save(card!, 1, { forgot: true })).toBe(false)
  expect(await rows('select * from card_progress')).toEqual(before)
  expect(await stats()).toEqual([{ reviews: 2, forgotten: 0, new_cards: 1 }])
})

test('quên thì cộng số lần quên, thẻ cũ không cộng thẻ mới', async () => {
  const { cards: [card] } = await addDeck(db, A, 'a', 1)
  await save(card!, 0)
  await save(card!, 1, { forgot: true })
  expect(await rows('select reviews from card_progress')).toEqual([{ reviews: 2 }])
  expect(await stats()).toEqual([{ reviews: 2, forgotten: 1, new_cards: 1 }])
})

test('ngày trên thiết bị lệch quá 1 ngày thì không lưu gì', async () => {
  const { cards } = await addDeck(db, A, 'a', 2)
  for (const n of [-2, 2]) await expect(save(cards[0]!, 0, { day: dayFromToday(n) })).rejects.toThrow('bad_day')
  await expect(callAsA(`save_review($1, 0, now(), 1, '{}', false, null)`, [cards[0]])).rejects.toThrow('bad_day')
  expect(await rows('select * from card_progress')).toEqual([])
  expect(await stats()).toEqual([])
  expect(await save(cards[0]!, 0, { day: dayFromToday(-1) })).toBe(true)
  expect(await save(cards[1]!, 0, { day: dayFromToday(1) })).toBe(true)
})

test('buổi học: quá hạn lâu nhất trước, rồi thẻ mới lần lượt từng bộ theo thứ tự chọn học và vị trí', async () => {
  const later = await addDeck(db, A, 'sau', 3)
  const first = await addDeck(db, null, 'trước', 4)
  const off = await addDeck(db, A, 'không học', 2)
  await enroll(later.id, '2026-01-02')
  await enroll(first.id, '2026-01-01')
  await db.query('update cards set position = 10 - position where deck_id = $1', [first.id])
  await progress(first.cards[0]!, -5)
  await progress(later.cards[0]!, -60)
  await progress(first.cards[1]!, 5)
  await progress(off.cards[0]!, -99)
  const cards = await sessionCards()
  expect(cards.map((c: any) => c.word)).toEqual(['sau 1', 'trước 1', 'trước 4', 'sau 2', 'trước 3', 'sau 3'])
  expect(cards[0]).toEqual({
    id: later.cards[0], word: 'sau 1', meaning: 'nghĩa', ipa: '', example: '', word_class: '', cloze_example: '', is_sample: false,
    progress: { reviews: 1, due_at: expect.any(String), strength_days: 1, fsrs: {} },
  })
  expect(cards[2]).toMatchObject({ is_sample: true, progress: null })
})

test('đáp án nhiễu: thẻ cùng bộ, cùng loại từ xếp trước, tối đa 8, không có bộ của người khác', async () => {
  const mine = await addDeck(db, A, 'a', 12)
  const theirs = await addDeck(db, B, 'b', 3)
  await db.query(`update cards set word_class = 'danh từ' where word in ('a 1', 'a 2', 'a 3')`)
  const result = await callAsA('choices($1)', [[mine.cards[0], theirs.cards[0]]])
  expect(Object.keys(result)).toEqual([mine.cards[0]])
  const others = result[mine.cards[0]!].map((o: any) => o.word)
  expect(others).toHaveLength(8)
  expect(others).not.toContain('a 1')
  expect(others.slice(0, 2).sort()).toEqual(['a 2', 'a 3'])
})

const words = async () => (await sessionCards()).map((c: any) => c.word)
async function enrollNew(decks: Record<string, number>) {
  let day = 1
  for (const [name, count] of Object.entries(decks)) await enroll((await addDeck(db, A, name, count)).id, `2026-01-0${day++}`)
}

test('thẻ mới chia đều: hai bộ lần lượt mỗi bộ một thẻ, 5 và 5', async () => {
  await enrollNew({ a: 20, b: 20 })
  expect(await words()).toEqual(['a 1', 'b 1', 'a 2', 'b 2', 'a 3', 'b 3', 'a 4', 'b 4', 'a 5', 'b 5'])
})

test('thẻ mới chia đều: bộ hết thẻ nhường chỗ cho bộ khác, 2 và 8', async () => {
  await enrollNew({ a: 2, b: 20 })
  expect(await words()).toEqual(['a 1', 'b 1', 'a 2', 'b 2', 'b 3', 'b 4', 'b 5', 'b 6', 'b 7', 'b 8'])
})

test('thẻ mới chia đều: một bộ thì đủ 10, ba bộ thì 4, 3, 3; trang chính đếm khớp', async () => {
  await enrollNew({ a: 20 })
  expect(await words()).toEqual(Array.from({ length: 10 }, (_, i) => `a ${i + 1}`))
  await resetDb(db)
  await enrollNew({ a: 20, b: 20, c: 20 })
  expect(await words()).toEqual(['a 1', 'b 1', 'c 1', 'a 2', 'b 2', 'c 2', 'a 3', 'b 3', 'c 3', 'a 4'])
  const home = await homeSummary()
  expect(home.fresh).toBe(10)
  expect(home.decks.map((d: any) => d.waiting)).toEqual([4, 3, 3])
})

test('thẻ mới chia đều: đã học một phần trong ngày thì chia phần còn lại; thẻ đã học không chiếm lượt', async () => {
  await enrollNew({ a: 20, b: 20 })
  const [{ id }] = await rows(`select id from cards where word = 'a 1'`)
  await progress(id, 60)
  await db.query('insert into daily_stats values ($1, $2, 5, 0, 5)', [A, DAY])
  expect(await words()).toEqual(['a 2', 'b 1', 'a 3', 'b 2', 'a 4'])
  expect((await homeSummary()).decks.map((d: any) => d.waiting)).toEqual([3, 2])
})

test('thẻ mới còn lại trong ngày là 10 trừ số đã học', async () => {
  expect(await sessionCards()).toEqual([])
  await enroll((await addDeck(db, A, 'a', 15)).id)
  expect(await sessionCards()).toHaveLength(10)
  await db.query('insert into daily_stats values ($1, $2, 4, 0, 4)', [A, DAY])
  expect(await sessionCards()).toHaveLength(6)
  await db.query('update daily_stats set new_cards = 12')
  expect(await sessionCards()).toEqual([])
  expect(await sessionCards('2026-03-11')).toHaveLength(10)
})

test('1.200 thẻ đến hạn trả đủ 1.200', async () => {
  const deck = await addDeck(db, A, 'a', 1200)
  await enroll(deck.id)
  await db.query(`insert into card_progress select $1, id, 1, now(), 1, '{}' from cards`, [A])
  expect(await sessionCards()).toHaveLength(1200)
  expect(await homeSummary()).toMatchObject({ due: 1200, fresh: 0 })
})

test('độ thuộc chia theo mốc 3, 7, 21, 60 ngày, tính cả bộ đã ngừng học', async () => {
  const { cards } = await addDeck(db, A, 'a', 5)
  for (const [i, strength] of [2.9, 3, 7, 21, 60].entries()) await progress(cards[i]!, 0, strength)
  await progress(cards[0]!, 0, 60, B)
  expect(await homeSummary()).toMatchObject({ levels: [1, 1, 1, 1, 1], due: 0, decks: [] })
})

test('chuỗi ngày', async () => {
  const streak = async (...days: string[]) => {
    await db.exec('delete from daily_stats')
    await studied(...days)
    return (await homeSummary()).streak
  }
  expect(await streak()).toBe(0)
  expect(await streak('2026-03-10', '2026-03-09', '2026-03-08')).toBe(3)
  expect(await streak('2026-03-09', '2026-03-08')).toBe(2)
  expect(await streak('2026-03-08', '2026-03-07')).toBe(0)
  expect(await streak('2026-03-10', '2026-03-08', '2026-03-07')).toBe(1)
  expect(await streak('2026-03-09', '2026-03-07', '2026-03-06')).toBe(1)
  expect(await streak('2026-03-11', '2026-03-10', '2026-03-09')).toBe(2)
})

test('số thẻ chờ ở trang chính khớp với buổi học', async () => {
  const mine = await addDeck(db, A, 'riêng', 4)
  const sample = await addDeck(db, null, 'mẫu', 20)
  const done = await addDeck(db, A, 'xong', 1)
  await enroll(mine.id, '2026-01-01')
  await enroll(sample.id, '2026-01-02')
  await enroll(done.id, '2026-01-03')
  await progress(mine.cards[0]!, -1)
  await progress(sample.cards[0]!, -1)
  await progress(done.cards[0]!, 60)
  const home = await homeSummary()
  expect(home).toEqual({
    streak: 0, levels: [3, 0, 0, 0, 0], due: 2, fresh: 10,
    decks: [
      { id: mine.id, name: 'riêng', is_sample: false, waiting: 4 },
      { id: sample.id, name: 'mẫu', is_sample: true, waiting: 8 },
      { id: done.id, name: 'xong', is_sample: false, waiting: 0 },
    ],
  })
  expect(await sessionCards()).toHaveLength(home.due + home.fresh)
})

test('xóa tài khoản xóa sạch dữ liệu của A, giữ nguyên của B và bộ mẫu', async () => {
  const sample = await addDeck(db, null, 'mẫu', 1)
  for (const learner of [A, B]) {
    const deck = await addDeck(db, learner, `bộ ${learner}`, 1)
    await enroll(deck.id, '2026-01-01', learner)
    await enroll(sample.id, '2026-01-01', learner)
    await progress(deck.cards[0]!, 0, 1, learner)
    await progress(sample.cards[0]!, 0, 1, learner)
    await db.query('insert into daily_stats values ($1, $2, 1, 0, 1)', [learner, DAY])
  }
  const kept = async () => ({
    users: await rows('select id from auth.users'),
    decks: await rows(`select * from decks where owner_id is distinct from '${A}' order by id`),
    cards: await rows(`select c.* from cards c join decks d on d.id = deck_id where owner_id is distinct from '${A}' order by c.id`),
    enrollments: await rows(`select * from enrollments where learner_id <> '${A}' order by deck_id`),
    card_progress: await rows(`select * from card_progress where learner_id <> '${A}' order by card_id`),
    daily_stats: await rows(`select * from daily_stats where learner_id <> '${A}'`),
  })
  const before = await kept()
  await callAsA('delete_account()')
  const after = await kept()
  expect(after).toEqual({ ...before, users: [{ id: B }] })
  for (const [table, left] of Object.entries(after))
    if (table !== 'users') expect(await rows(`select * from ${table}`), table).toHaveLength(left.length)
})
