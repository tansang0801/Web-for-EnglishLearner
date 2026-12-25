// Đọc và kiểm file bộ mẫu. Dùng chung cho test, fetch-audio.ts, load-samples.ts và make-narration.ts.
import { readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { parseList } from '../src/importList.ts'
import { clozeSentence } from '../src/narration.ts'
import { PASSAGES, plainText } from '../src/reading.ts'

// Một id thẻ thuộc về một từ mãi mãi, vì tiến độ và file MP3 đi theo id: đổi từ thì cấp id mới.
export type SampleCard = {
  id: string; word: string; meaning: string; ipa: string; example: string
  word_class: string; cloze_example: string; position: number
}
export type SampleDeck = { id: string; name: string; description: string; cards: SampleCard[] }
export type Credit = { word: string; author: string; license: string; licenseUrl: string; source: string }

export const LICENSE = /^(CC BY(-SA)? \d\.\d( [a-z]{2})?|CC0|Public domain)$/
const CREDIT_FIELDS = ['author', 'license', 'licenseUrl', 'source', 'word']
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

const read = (root: string, path: string) => readFileSync(join(root, path), 'utf8').replace(/^\uFEFF/, '')

export function readDecks(root: string): SampleDeck[] {
  const ids = new Set<string>()
  const claim = (id: string, where: string) => {
    if (!UUID.test(id)) throw new Error(`${where}: id không phải UUID: ${id}`)
    if (ids.has(id)) throw new Error(`${where}: id trùng: ${id}`)
    ids.add(id)
  }
  const decks: { id: string; name: string; description: string; file: string }[] = JSON.parse(read(root, 'samples/decks.json'))
  return decks.map(({ id, name, description, file }) => {
    claim(id, 'decks.json')
    const [header, ...lines] = read(root, `samples/${file}`).split(/\r?\n/)
    if (header !== 'id\tword\tmeaning\tipa\texample\tword_class\tcloze_example') throw new Error(`${file}: sai dòng tiêu đề`)
    while (lines.at(-1) === '') lines.pop()
    // Bỏ cột id và câu luyện rồi mới đưa cho parseList, vì nó chỉ nhận 5 cột của người học.
    const rows = lines.map(line => line.split('\t'))
    const long = rows.findIndex(cells => cells.length > 7)
    if (long >= 0) throw new Error(`${file}: dòng ${long + 2}: nhiều hơn 7 cột`)
    const { cards, duplicates, errors } = parseList(rows.map(cells => cells.slice(1, 6).join('\t')).join('\n'), [])
    if (errors.length) throw new Error(`${file}: ${errors.map(e => `dòng ${e.line + 1}: ${e.reason}`).join('; ')}`)
    if (duplicates.length) throw new Error(`${file}: từ trùng: ${duplicates.join(', ')}`)
    if (cards.length !== rows.length) throw new Error(`${file}: có dòng trống ở giữa`)
    return {
      id, name, description,
      cards: cards.map((card, position) => {
        const cardId = rows[position]![0]!
        claim(cardId, file)
        return { id: cardId, ...card, cloze_example: rows[position]![6]?.trim() ?? '', position }
      }),
    }
  })
}

// Mọi câu và bài đọc mà web phát bằng bản đọc sẵn.
export const narrationTexts = (decks: SampleDeck[]): string[] => [...new Set([
  ...decks.flatMap(deck => deck.cards.map(clozeSentence)),
  ...PASSAGES.map(passage => plainText(passage.text)),
])]

export function checkAudio(root: string, decks: SampleDeck[]) {
  const credits: Record<string, unknown>[] = JSON.parse(read(root, 'public/audio/credits.json'))
  for (const row of credits) {
    const complete = Object.keys(row).sort().join() === CREDIT_FIELDS.join()
      && Object.values(row).every(v => typeof v === 'string' && v.trim())
      && [row.licenseUrl, row.source].every(url => String(url).startsWith('https://'))
      && LICENSE.test(String(row.license))
    if (!complete) throw new Error(`credits.json: dòng sai: ${JSON.stringify(row)}`)
  }
  const credited = new Set(credits.map(row => row.word))
  for (const card of decks.flatMap(deck => deck.cards)) {
    const size = statSync(join(root, `public/audio/${card.id}.mp3`), { throwIfNoEntry: false })?.size ?? 0
    if (size <= 1024) throw new Error(`${card.word}: thiếu file MP3 hoặc file từ 1 KB trở xuống`)
    if (!credited.has(card.word)) throw new Error(`${card.word}: thiếu dòng ghi nguồn`)
  }
}
