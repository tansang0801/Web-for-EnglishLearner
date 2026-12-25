import { expect, test } from 'vitest'
import { makeQuiz, pickCards } from '../src/practice.ts'
import type { Card } from '../src/store.ts'

const card = (word: string, meaning: string, level = 0): Card => ({ id: `${word}-${meaning}`, word, meaning, level, ipa: '', example: '', word_class: '', position: 0 })
const many = Array.from({ length: 30 }, (_, i) => card(`w${i}`, `nghĩa ${i}`, i < 5 ? 2 : 0))

test('pickCards: thẻ đã học trước, thiếu mới lấy thẻ chưa học', () => {
  const picked = pickCards(many, 8)
  expect(new Set(picked).size).toBe(8)
  expect(picked.slice(0, 5).every(c => c.level > 0)).toBe(true)
  expect(picked.slice(5).every(c => c.level === 0)).toBe(true)
})

test('pickCards: không lấy hai thẻ trùng nghĩa hoặc trùng từ, kể cả khác hoa thường', () => {
  expect(pickCards([card('big', 'to'), card('large', 'To '), card('Big', 'lớn')], 6).length).toBeLessThanOrEqual(2)
  expect(pickCards([card('big', 'to'), card('large', 'To ')], 6)).toHaveLength(1)
})

test('makeQuiz: 10 câu, mỗi câu 4 nghĩa khác nhau và có đúng một đáp án', () => {
  const quiz = makeQuiz(many)
  expect(quiz).toHaveLength(10)
  for (const { card, options } of quiz) {
    expect(new Set(options).size).toBe(4)
    expect(options).toContain(card.meaning)
  }
})

test('makeQuiz: nghĩa khác của cùng một từ không bị đưa ra làm đáp án sai', () => {
  const cards = [card('bank', 'ngân hàng'), card('bank', 'bờ sông'), card('cat', 'mèo'), card('dog', 'chó'), card('sun', 'mặt trời')]
  for (let i = 0; i < 50; i++) {
    const asked = makeQuiz(cards).find(q => q.card.word === 'bank')!
    expect(asked.options.filter(o => ['ngân hàng', 'bờ sông'].includes(o))).toEqual([asked.card.meaning])
  }
})
