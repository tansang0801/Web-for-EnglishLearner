import { normalizeWord } from './importList.ts'
import type { Card } from './store.ts'

export type Question = { card: Card; options: string[] }

export const MIN_CARDS = 4 // đủ bốn nghĩa cho một câu trắc nghiệm

export function shuffle<T>(items: T[]): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

// Hai thẻ trùng từ hoặc trùng nghĩa thì một câu có hai đáp án đúng: chỉ giữ thẻ đứng trước.
function distinct(cards: Card[]): Card[] {
  const words = new Set<string>()
  const meanings = new Set<string>()
  return cards.filter(card => {
    const word = normalizeWord(card.word)
    const meaning = normalizeWord(card.meaning)
    if (words.has(word) || meanings.has(meaning)) return false
    words.add(word)
    meanings.add(meaning)
    return true
  })
}

export function pickCards(cards: Card[], count: number): Card[] {
  const mixed = shuffle(cards)
  return distinct([...mixed.filter(c => c.level > 0), ...mixed.filter(c => c.level === 0)]).slice(0, count)
}

export const makeQuiz = (cards: Card[]): Question[] => pickCards(cards, 10).map(card => ({
  card, options: shuffle(distinct([card, ...shuffle(cards)]).slice(0, 4).map(c => c.meaning)),
}))
