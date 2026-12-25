// "with": scripts/samples.ts chạy thẳng bằng Node cũng đọc được.
import data from './reading.json' with { type: 'json' }
import topics from './topics.json' with { type: 'json' }

// Trong text, từ cần học viết là [dạng trong bài|từ của thẻ]. Đáp án đúng luôn đứng đầu, web trộn khi hiện.
export type Gloss = { word: string; meaning: string; ipa: string; word_class: string }
// Bài của bộ mẫu lấy nghĩa từ thẻ (deckId); bài theo chủ đề mang sẵn nghĩa (topic, words) vì từ chưa có thẻ.
export type Passage = { id: string; title: string; text: string; questions: { q: string; options: string[]; why: string }[] }
  & ({ deckId: string; topic?: never; words?: never } | { topic: string; words: Gloss[]; deckId?: never })
export const PASSAGES: Passage[] = [
  ...data,
  ...topics.flatMap(({ topic, words, passages }) => {
    const glosses = Object.entries(words).map(([word, [word_class, meaning]]) => ({ word, word_class: word_class!, meaning: meaning!, ipa: '' }))
    return passages.map(passage => ({ ...passage, topic, words: glosses }))
  }),
]

export type Segment = string | { form: string; word: string }
export const segments = (text: string): Segment[] => text.split(/\[([^\]]+)\]/)
  .map((part, i) => i % 2 ? { form: part.split('|')[0]!, word: part.split('|')[1]! } : part)

export const plainText = (text: string): string => segments(text).map(s => typeof s === 'string' ? s : s.form).join('')
