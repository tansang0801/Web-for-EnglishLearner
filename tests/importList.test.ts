import { expect, test } from 'vitest'
import { matchesCard, cardError, parseList } from '../src/importList'

test('parseList đọc cột bằng |', () => {
  expect(parseList('achieve | đạt được | /əˈtʃiːv/ | She achieved it.', []).cards)
    .toEqual([{ word: 'achieve', meaning: 'đạt được', ipa: '/əˈtʃiːv/', example: 'She achieved it.', word_class: '' }])
})

test('parseList đọc tab, bỏ BOM và dòng trống', () => {
  expect(parseList('\uFEFFcat\tcon mèo\r\n\r\ndog\tcon chó\r\n', []).cards.map(c => c.word)).toEqual(['cat', 'dog'])
})

test('parseList báo lỗi theo số dòng', () => {
  expect(parseList('cat\ncat | con mèo | a | b | c | d', []).errors.map(e => e.line)).toEqual([1, 2])
  expect(parseList('x'.repeat(101) + ' | nghĩa', []).errors).toHaveLength(1)
  expect(parseList('a | b\n\ncat', []).errors.map(e => e.line)).toEqual([3])
})

test('parseList tách từ trùng', () => {
  const r = parseList('Cat | con mèo\ndog | con chó\nDOG | chó', ['cat'])
  expect(r.cards.map(c => c.word)).toEqual(['dog'])
  expect(r.duplicates).toEqual(['Cat', 'DOG'])
})

test('parseList gỡ ô Excel có xuống dòng trong ngoặc kép', () => {
  const r = parseList('give\t"cho\ntặng"\t/ɡɪv/\tGive it.', [])
  expect(r.cards).toEqual([{ word: 'give', meaning: 'cho tặng', ipa: '/ɡɪv/', example: 'Give it.', word_class: '' }])
  expect(r.errors).toEqual([])
  expect(parseList('a\t"x ""y""\nz"', []).cards[0].meaning).toBe('x "y" z')
  expect(parseList('a\t"say ""hi"""', []).cards[0].meaning).toBe('"say ""hi"""')
})

test('parseList không gộp nhầm dòng khi ngoặc kép không phải một ô', () => {
  const words = (t: string) => parseList(t, []).cards.map(c => c.word)
  expect(words('cat\tcon mèo\t"\ndog\tcon chó\t"')).toEqual(['cat', 'dog'])
  const r = parseList('a\t"big\nruler\tthước 12"', [])
  expect(r.cards).toEqual([
    { word: 'a', meaning: '"big', ipa: '', example: '', word_class: '' },
    { word: 'ruler', meaning: 'thước 12"', ipa: '', example: '', word_class: '' },
  ])
  expect(words('a\t"x\nb\ty"')).toEqual(['a', 'b'])
  expect(words('"a | b\nc | d"')).toEqual(['"a', 'c'])
})

test('parseList gỡ ô nhiều dòng ở cột đầu và cột cuối', () => {
  expect(parseList('give\t"cho\ntặng"', []).cards).toEqual([{ word: 'give', meaning: 'cho tặng', ipa: '', example: '', word_class: '' }])
  expect(parseList('"give\nup"\tbỏ cuộc', []).cards).toEqual([{ word: 'give up', meaning: 'bỏ cuộc', ipa: '', example: '', word_class: '' }])
})

test('parseList giữ đúng số dòng sau ô nhiều dòng', () => {
  const r = parseList('give\t"cho\ntặng"\nbad\ncat\tcon mèo\nbad2', [])
  expect(r.cards.map(c => c.word)).toEqual(['give', 'cat'])
  expect(r.errors.map(e => e.line)).toEqual([3, 5])
})

test('parseList bỏ ô trống ở cuối dòng', () => {
  expect(parseList('cat\tcon mèo\t\t\t', []).cards).toHaveLength(1)
  expect(parseList('cat\tcon mèo\t\t\t\te', []).errors).toHaveLength(1)
})

test('parseList đọc loại từ ở cột thứ 5', () => {
  expect(parseList('cat | con mèo | | | danh từ', []).cards)
    .toEqual([{ word: 'cat', meaning: 'con mèo', ipa: '', example: '', word_class: 'danh từ' }])
  expect(parseList('cat | con mèo | | | ' + 'x'.repeat(31), []).errors[0]!.reason).toBe('Loại từ dài quá 30 ký tự')
})

test('cardError', () => {
  const ok = { word: 'a', meaning: 'b', ipa: '', example: '', word_class: '' }
  expect(cardError(ok)).toBeNull()
  expect(cardError({ ...ok, word: ' ' })).toBe('Thiếu từ')
  expect(cardError({ ...ok, meaning: '' })).toBe('Thiếu nghĩa')
  expect(cardError({ ...ok, word: 'x'.repeat(101) })).toBe('Từ dài quá 100 ký tự')
  expect(cardError({ ...ok, meaning: 'x'.repeat(301) })).toBe('Nghĩa dài quá 300 ký tự')
  expect(cardError({ ...ok, ipa: 'x'.repeat(101) })).toBe('Phiên âm dài quá 100 ký tự')
  expect(cardError({ ...ok, example: 'x'.repeat(501) })).toBe('Ví dụ dài quá 500 ký tự')
  expect(cardError({ word: 'x'.repeat(100), meaning: 'x'.repeat(300), ipa: 'x'.repeat(100), example: 'x'.repeat(500), word_class: 'x'.repeat(30) })).toBeNull()
})

test('tìm thẻ theo từ hoặc nghĩa, không cần dấu và chữ hoa', () => {
  const card = { word: 'Street', meaning: 'con đường, phố' }
  for (const query of ['', '  ', 'stre', 'STREET ', 'đường', 'duong', 'pho']) expect(matchesCard(card, query)).toBe(true)
  for (const query of ['cat', 'đi']) expect(matchesCard(card, query)).toBe(false)
})
