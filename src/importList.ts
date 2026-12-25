export type NewCard = { word: string; meaning: string; ipa: string; example: string; word_class: string }
export const LIMITS = { word: 100, meaning: 300, ipa: 100, example: 500, word_class: 30 }

export function normalizeWord(word: string): string {
  return word.normalize('NFC').replace(/[‘’]/g, "'").trim().replace(/\s+/g, ' ').toLowerCase()
}

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/đ/g, 'd').trim()

export function matchesCard({ word, meaning }: Pick<NewCard, 'word' | 'meaning'>, query: string): boolean {
  return plain(word).includes(plain(query)) || plain(meaning).includes(plain(query))
}

export function cardError(card: NewCard): string | null {
  if (!card.word.trim()) return 'Thiếu từ'
  if (!card.meaning.trim()) return 'Thiếu nghĩa'
  if (card.word.length > LIMITS.word) return `Từ dài quá ${LIMITS.word} ký tự`
  if (card.meaning.length > LIMITS.meaning) return `Nghĩa dài quá ${LIMITS.meaning} ký tự`
  if (card.ipa.length > LIMITS.ipa) return `Phiên âm dài quá ${LIMITS.ipa} ký tự`
  if (card.example.length > LIMITS.example) return `Ví dụ dài quá ${LIMITS.example} ký tự`
  if (card.word_class.length > LIMITS.word_class) return `Loại từ dài quá ${LIMITS.word_class} ký tự`
  return null
}

export function parseList(text: string, existingWords: string[]) {
  const cards: NewCard[] = []
  const duplicates: string[] = []
  const errors: { line: number; reason: string }[] = []
  const seen = new Set(existingWords.map(normalizeWord))
  // Excel copy ô có xuống dòng thành "…" nhiều dòng: gộp về một dòng, nhớ số dòng đã gộp để báo lỗi đúng chỗ.
  const merged: { at: number; removed: number }[] = []
  const flat = text.replace(/^\uFEFF/, '').replace(/(^|\t)"((?:[^"\t]|"")*)"(?=\t|\r?$)/gm, (m, lead, inner, offset, all) => {
    // Chỉ gỡ khi là một ô thật: sát tab và có xuống dòng bên trong.
    if (!inner.includes('\n') || (lead !== '\t' && all[offset + m.length] !== '\t')) return m
    const lines = inner.split(/\r?\n/)
    merged.push({ at: all.slice(0, offset).split('\n').length - 1 - merged.reduce((n, x) => n + x.removed, 0), removed: lines.length - 1 })
    return lead + lines.join(' ').replace(/""/g, '"')
  })
  flat.split(/\r?\n/).forEach((raw, i) => {
    const line = i + 1 + merged.filter(x => x.at < i).reduce((n, x) => n + x.removed, 0)
    if (!raw.trim()) return
    const cols = raw.split(raw.includes('\t') ? '\t' : '|').map(c => c.trim())
    while (cols.length && !cols[cols.length - 1]) cols.pop()
    if (cols.length > 5) return void errors.push({ line, reason: 'Nhiều hơn 5 cột' })
    const [word = '', meaning = '', ipa = '', example = '', word_class = ''] = cols
    const card = { word, meaning, ipa, example, word_class }
    const reason = cardError(card)
    if (reason) return void errors.push({ line, reason })
    const key = normalizeWord(word)
    if (seen.has(key)) return void duplicates.push(word)
    seen.add(key)
    cards.push(card)
  })
  return { cards, duplicates, errors }
}
