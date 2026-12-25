// Học theo bậc: độ thuộc càng cao thì bài càng đòi hỏi nhiều hơn là nhận ra nghĩa.
import { normalizeWord } from './importList.ts'
import { clozeSentence } from './narration.ts'
import { shuffle } from './practice.ts'
import { previewDue, type Progress, type Rating } from './schedule.ts'
import { type Choice, masteryLevel, REQUEUE_MS, type SessionCard } from './session.ts'

export type Exercise =
  | { kind: 'flip' | 'type' }
  | { kind: 'listen-meaning' | 'listen-word' | 'meaning-word'; options: Choice[] }
  | { kind: 'cloze'; options: Choice[]; sentence: string; parts: string[] }
  | { kind: 'dictation'; sentence: string; parts: string[] }

// Cắt câu tại mọi chỗ có đúng nguyên từ. null: câu không chứa từ (ví dụ chỉ có dạng biến đổi).
export function blank(sentence: string, word: string): string[] | null {
  const literal = word.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const parts = sentence.split(new RegExp(`(?<![\\p{L}\\p{N}])${literal}(?![\\p{L}\\p{N}])`, 'giu'))
  return parts.length > 1 ? parts : null
}

// Đúng ba đáp án nhiễu khác từ và khác nghĩa, trộn với đáp án đúng. null: bộ không đủ.
function options(card: Choice, others: Choice[]): Choice[] | null {
  const words = new Set([normalizeWord(card.word)])
  const meanings = new Set([normalizeWord(card.meaning)])
  const picked: Choice[] = []
  for (const other of others) {
    const word = normalizeWord(other.word)
    const meaning = normalizeWord(other.meaning)
    if (words.has(word) || meanings.has(meaning)) continue
    words.add(word)
    meanings.add(meaning)
    if (picked.push(other) === 3) return shuffle([{ word: card.word, meaning: card.meaning }, ...picked])
  }
  return null
}

export function exercise(card: SessionCard, others: Choice[], canListen: boolean): Exercise {
  if (!card.progress) return { kind: 'flip' }
  const level = masteryLevel(card.progress.strengthDays)
  const sentence = clozeSentence(card)
  const parts = blank(sentence, card.word)
  if (level >= 4) return parts ? { kind: 'dictation', sentence, parts } : { kind: 'type' }
  const picks = options(card, others)
  if (!picks) return { kind: 'type' }
  if (level === 3) return parts ? { kind: 'cloze', options: picks, sentence, parts } : { kind: 'type' }
  if (!canListen) return { kind: 'meaning-word', options: picks }
  return { kind: level === 1 ? 'listen-meaning' : 'listen-word', options: picks }
}

// Chọn đúng chỉ tính Khó vì có thể đoán trúng. Trừ khi Khó chỉ hẹn lại trong buổi: thẻ đang học lần đầu
// bấm Khó mãi cũng không thoát, nên lúc đó tính Nhớ.
export function choiceRating(progress: Progress | null, correct: boolean, now: Date): Rating {
  if (!correct) return 'again'
  return previewDue(progress, now).hard.getTime() - now.getTime() <= REQUEUE_MS ? 'good' : 'hard'
}
