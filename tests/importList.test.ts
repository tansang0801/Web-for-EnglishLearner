import { expect, test } from 'vitest'
import { cardError, parseList } from '../src/importList'

test('parseList đọc cột bằng |', () => {
  expect(parseList('achieve | đạt được | /əˈtʃiːv/ | She achieved it.', []).cards)
    .toEqual([{ word: 'achieve', meaning: 'đạt được', ipa: '/əˈtʃiːv/', example: 'She achieved it.' }])
})

test('parseList đọc tab, bỏ BOM và dòng trống', () => {
  expect(parseList('\uFEFFcat\tcon mèo\r\n\r\ndog\tcon chó\r\n', []).cards.map(c => c.word)).toEqual(['cat', 'dog'])
})

test('parseList báo lỗi theo số dòng', () => {
  expect(parseList('cat\ncat | con mèo | a | b | c', []).errors.map(e => e.line)).toEqual([1, 2])
  expect(parseList('x'.repeat(101) + ' | nghĩa', []).errors).toHaveLength(1)
  expect(parseList('a | b\n\ncat', []).errors.map(e => e.line)).toEqual([3])
})

test('parseList tách từ trùng', () => {
  const r = parseList('Cat | con mèo\ndog | con chó\nDOG | chó', ['cat'])
  expect(r.cards.map(c => c.word)).toEqual(['dog'])
  expect(r.duplicates).toEqual(['Cat', 'DOG'])
})

test('cardError', () => {
  const ok = { word: 'a', meaning: 'b', ipa: '', example: '' }
  expect(cardError(ok)).toBeNull()
  expect(cardError({ ...ok, word: ' ' })).not.toBeNull()
  expect(cardError({ ...ok, meaning: '' })).not.toBeNull()
  expect(cardError({ ...ok, ipa: 'x'.repeat(101) })).not.toBeNull()
  expect(cardError({ ...ok, example: 'x'.repeat(501) })).not.toBeNull()
})
