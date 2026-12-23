import { expect, test } from 'vitest'
import { checkAnswer, hint } from '../src/answer'

test('checkAnswer', () => {
  expect(checkAnswer('  Give   UP ', 'give up')).toBe('correct')
  expect(checkAnswer('don’t', "don't")).toBe('correct')
  expect(checkAnswer('acheive', 'achieve')).toBe('wrong')
  expect(checkAnswer('', 'achieve')).toBe('wrong')
  expect(checkAnswer('trê', 'tree')).toBe('vietnamese')
  expect(checkAnswer('đo', 'ddo')).toBe('vietnamese')
  expect(checkAnswer('café', 'café')).toBe('correct')
  expect(checkAnswer('cafe', 'café')).toBe('wrong')
})

test('hint', () => {
  expect(hint('achieve')).toBe('a _ _ _ _ _ _')
  expect(hint('give up')).toBe('g _ _ _   _ _')
  expect(hint('well-known')).toBe('w _ _ _ - _ _ _ _ _')
  expect(hint('cafe\u0301')).toBe('c _ _ _')
})
