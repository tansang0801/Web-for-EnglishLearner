import { fileURLToPath } from 'node:url'
import { expect, test } from 'vitest'
import { readDecks } from '../scripts/samples.ts'
import { PASSAGES, plainText, segments } from '../src/reading.ts'

const decks = readDecks(fileURLToPath(new URL('..', import.meta.url)))

test('tách phần đánh dấu', () => {
  expect(segments('I [ran|run] home.')).toEqual(['I ', { form: 'ran', word: 'run' }, ' home.'])
  expect(plainText('I [ran|run] home.')).toBe('I ran home.')
})

test('mỗi bộ mẫu có 2 bài, mã không trùng', () => {
  expect(PASSAGES).toHaveLength(22)
  expect(new Set(PASSAGES.map(p => p.id)).size).toBe(22)
  for (const deck of decks) expect(PASSAGES.filter(p => p.deckId === deck.id), deck.name).toHaveLength(2)
})

test.each(PASSAGES)('bài $id: 80–130 từ, từ đánh dấu thuộc bộ, 4 câu hỏi mỗi câu 4 đáp án khác nhau', passage => {
  const words = plainText(passage.text).split(/\s+/).length
  expect(words).toBeGreaterThanOrEqual(80)
  expect(words).toBeLessThanOrEqual(130)
  expect(passage.text.replace(/\[[^\]|[]+\|[^\]|[]+\]/g, '')).not.toMatch(/[[\]|]/)
  const cards = new Set(decks.find(deck => deck.id === passage.deckId)!.cards.map(card => card.word))
  const marked = segments(passage.text).filter(s => typeof s !== 'string')
  expect(marked.filter(s => !cards.has(s.word)).map(s => s.word)).toEqual([])
  expect(new Set(marked.map(s => s.word)).size).toBeGreaterThanOrEqual(8)
  expect(passage.questions).toHaveLength(4)
  for (const { options, why } of passage.questions) {
    expect(new Set(options).size).toBe(4)
    expect(why).not.toBe('')
  }
})
