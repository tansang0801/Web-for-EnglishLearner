import { expect, test } from 'vitest'
import { blank, choiceRating, exercise } from '../src/ladder.ts'
import { type Progress, review } from '../src/schedule.ts'
import type { SessionCard } from '../src/session.ts'

const at = (strengthDays: number): Progress => ({ reviews: 3, dueAt: new Date(), strengthDays, fsrs: {} })
const card = (over: Partial<SessionCard> = {}): SessionCard => ({
  id: 'c', word: 'rice', meaning: 'gạo, cơm', ipa: '', example: 'We eat rice.', word_class: 'danh từ',
  cloze_example: 'Farmers grow rice in wet fields.', isSample: true, progress: null, ...over,
})
const others = ['meat', 'egg', 'milk'].map(word => ({ word, meaning: `nghĩa ${word}` }))

test.each([
  [null, 'flip'], [1, 'listen-meaning'], [3, 'listen-word'], [7, 'cloze'], [21, 'dictation'], [60, 'dictation'],
])('độ bền %s ngày: bài %s', (days, kind) => {
  expect(exercise(card({ progress: days === null ? null : at(days) }), others, true).kind).toBe(kind)
})

test('không nghe được: bậc 1 và 2 thành chọn từ theo nghĩa, bậc 4 vẫn gõ từ vào câu', () => {
  for (const days of [1, 3]) expect(exercise(card({ progress: at(days) }), others, false).kind).toBe('meaning-word')
  expect(exercise(card({ progress: at(21) }), others, false).kind).toBe('dictation')
})

test('bài chọn có 4 đáp án khác nhau, gồm đáp án đúng', () => {
  const extra = [{ word: 'Rice', meaning: 'khác' }, { word: 'corn', meaning: 'gạo, cơm' }, { word: 'meat', meaning: 'thịt' }]
  const step = exercise(card({ progress: at(1) }), [...extra, ...others], true)
  expect(step.kind).toBe('listen-meaning')
  const options = 'options' in step ? step.options : []
  expect(options).toHaveLength(4)
  expect(options.map(o => o.word)).toContain('rice')
  expect(new Set(options.map(o => o.word.toLowerCase())).size).toBe(4)
  expect(new Set(options.map(o => o.meaning)).size).toBe(4)
})

test('không đủ 3 đáp án nhiễu: gõ từ', () => {
  for (const days of [1, 3, 7]) expect(exercise(card({ progress: at(days) }), others.slice(0, 2), true).kind).toBe('type')
})

test('câu: ưu tiên câu luyện, không có thì câu ví dụ, không câu nào chứa từ thì gõ từ', () => {
  const sentence = (over: Partial<SessionCard>) => {
    const step = exercise(card({ progress: at(7), ...over }), others, true)
    return 'parts' in step ? step.sentence : step.kind
  }
  expect(sentence({})).toBe('Farmers grow rice in wet fields.')
  expect(sentence({ cloze_example: '' })).toBe('We eat rice.')
  expect(sentence({ cloze_example: '', example: 'Boiled grains.' })).toBe('type')
  expect(sentence({ cloze_example: '', example: '' })).toBe('type')
})

test.each([
  ['Rice is good. I like rice.', 'rice', ['', ' is good. I like ', '.']],
  ['The price of rice.', 'rice', ['The price of ', '.']],
  ['Wear a T-shirt today.', 't-shirt', ['Wear a ', ' today.']],
  ['Please turn off the light.', 'turn off', ['Please ', ' the light.']],
  ['He lives in the U.S.A now.', 'u.s.a', ['He lives in the ', ' now.']],
  ['She boils an egg.', 'boil', null],
  ['', 'rice', null],
])('che từ: %s', (sentence, word, parts) => {
  expect(blank(sentence, word)).toEqual(parts)
})

test('chọn sai là Quên; chọn đúng là Khó khi thẻ đã qua giai đoạn học đầu', () => {
  const now = new Date('2027-01-10')
  const graduated = review(null, 'easy', new Date('2027-01-01'))
  expect(choiceRating(graduated, false, now)).toBe('again')
  expect(choiceRating(graduated, true, now)).toBe('hard')
})

test('thẻ đang học lần đầu: chọn đúng tính Nhớ, để không kẹt mãi ở vòng vài phút', () => {
  const now = new Date('2027-01-01T08:00:00Z')
  for (const first of ['again', 'hard', 'good'] as const) {
    let progress = review(null, first, now)
    for (let i = 0; i < 3; i++) progress = review(progress, choiceRating(progress, true, progress.dueAt), progress.dueAt)
    expect(progress.strengthDays).toBeGreaterThan(1) // Quên ngay lần đầu thì bền chậm hơn, nhưng vẫn lên
    expect(progress.dueAt.getTime() - now.getTime()).toBeGreaterThan(86_400_000)
  }
})
