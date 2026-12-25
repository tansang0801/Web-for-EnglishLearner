import data from './reading.json'

// Trong text, từ cần học viết là [dạng trong bài|từ của thẻ]. Đáp án đúng luôn đứng đầu, web trộn khi hiện.
export type Passage = { id: string; deckId: string; title: string; text: string; questions: { q: string; options: string[]; why: string }[] }
export const PASSAGES: Passage[] = data

export type Segment = string | { form: string; word: string }
export const segments = (text: string): Segment[] => text.split(/\[([^\]]+)\]/)
  .map((part, i) => i % 2 ? { form: part.split('|')[0]!, word: part.split('|')[1]! } : part)

export const plainText = (text: string): string => segments(text).map(s => typeof s === 'string' ? s : s.form).join('')
