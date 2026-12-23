import { normalizeWord } from './importList.ts'

// Dấu kết hợp sau NFD, hoặc đ: dấu hiệu bộ gõ tiếng Việt đang bật.
const hasVietnamese = (s: string) => /[\u0300-\u036f]|đ/i.test(s.normalize('NFD'))

export function checkAnswer(input: string, word: string): 'correct' | 'wrong' | 'vietnamese' {
  const a = normalizeWord(input)
  if (a === normalizeWord(word)) return 'correct'
  return hasVietnamese(a) && !hasVietnamese(normalizeWord(word)) ? 'vietnamese' : 'wrong'
}

// Chữ cái đầu của cả cụm được giữ lại; ký tự không phải chữ (gạch nối, dấu nháy) hiện nguyên.
export function hint(word: string): string {
  return word.normalize('NFC').trim().split(/\s+/).map((w, wi) =>
    [...w].map((c, ci) => (wi === 0 && ci === 0) || !/\p{L}/u.test(c) ? c : '_').join(' ')
  ).join('   ')
}
