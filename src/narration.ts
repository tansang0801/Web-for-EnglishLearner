// Bản đọc sẵn: file giọng AI cho câu và bài đọc của bộ mẫu. Dùng chung cho web và scripts/make-narration.ts.

// Câu mà bài tập dùng và web đọc lên.
export const clozeSentence = (card: { cloze_example: string; example: string }) => card.cloze_example || card.example

// Đọc từng câu: nghỉ giữa các câu, và một số giọng của Chrome tự tắt giữa chừng với đoạn dài.
export const splitSentences = (text: string): string[] => text.split(/(?<!\b(?:Mr|Mrs|Ms|Dr)\.)(?<=[.!?]["”]?)\s+/)

// Tên file đi theo chữ được đọc (FNV-1a 64 bit), để câu đã sửa không phát nhầm bản cũ.
// Tính đồng bộ: iPhone chỉ cho phát ngay trong lần bấm.
export function narrationPath(text: string): string {
  let hash = 0xcbf29ce484222325n
  for (const byte of new TextEncoder().encode(text)) hash = BigInt.asUintN(64, (hash ^ BigInt(byte)) * 0x100000001b3n)
  return `/narration/${hash.toString(16).padStart(16, '0')}.mp3`
}
