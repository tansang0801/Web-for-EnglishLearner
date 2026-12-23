export type NewCard = { word: string; meaning: string; ipa: string; example: string }
export const LIMITS = { word: 100, meaning: 300, ipa: 100, example: 500 }

export function normalizeWord(word: string): string {
  return word.normalize('NFC').replace(/[‘’]/g, "'").trim().replace(/\s+/g, ' ').toLowerCase()
}

export function cardError(card: NewCard): string | null {
  if (!card.word.trim()) return 'Thiếu từ'
  if (!card.meaning.trim()) return 'Thiếu nghĩa'
  if (card.word.length > LIMITS.word) return `Từ dài quá ${LIMITS.word} ký tự`
  if (card.meaning.length > LIMITS.meaning) return `Nghĩa dài quá ${LIMITS.meaning} ký tự`
  if (card.ipa.length > LIMITS.ipa) return `Phiên âm dài quá ${LIMITS.ipa} ký tự`
  if (card.example.length > LIMITS.example) return `Ví dụ dài quá ${LIMITS.example} ký tự`
  return null
}

export function parseList(text: string, existingWords: string[]) {
  const cards: NewCard[] = []
  const duplicates: string[] = []
  const errors: { line: number; reason: string }[] = []
  const seen = new Set(existingWords.map(normalizeWord))
  text.replace(/^\uFEFF/, '').split(/\r?\n/).forEach((raw, i) => {
    if (!raw.trim()) return
    const cols = raw.split(raw.includes('\t') ? '\t' : '|').map(c => c.trim())
    if (cols.length > 4) return void errors.push({ line: i + 1, reason: 'Nhiều hơn 4 cột' })
    const [word = '', meaning = '', ipa = '', example = ''] = cols
    const card = { word, meaning, ipa, example }
    const reason = cardError(card)
    if (reason) return void errors.push({ line: i + 1, reason })
    const key = normalizeWord(word)
    if (seen.has(key)) return void duplicates.push(word)
    seen.add(key)
    cards.push(card)
  })
  return { cards, duplicates, errors }
}
