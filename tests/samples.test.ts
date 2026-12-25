import { mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, expect, test } from 'vitest'
import { FIXES } from '../scripts/pronunciations.ts'
import { checkAudio, narrationTexts, readDecks } from '../scripts/samples.ts'
import { blank } from '../src/ladder.ts'
import { narrationPath, splitSentences } from '../src/narration.ts'

const ROOT = fileURLToPath(new URL('..', import.meta.url))

test('file mẫu trong dự án: không lỗi, không trùng, id là UUID không trùng', () => {
  const decks = readDecks(ROOT)
  expect(decks.map(deck => deck.cards.length)).toEqual([50, ...Array(10).fill(100)])
  for (const { cards } of decks) expect(cards.map(c => c.position)).toEqual([...cards.keys()])
  // readDecks chỉ bắt từ trùng trong một bộ.
  const cards = decks.flatMap(deck => deck.cards)
  expect(new Set(cards.map(c => c.word.toLowerCase())).size).toBe(cards.length)
  expect(cards.filter(c => !c.ipa || !c.example)).toEqual([])
})

test('mỗi thẻ mẫu có loại từ và một câu luyện dùng được cho bài điền từ', () => {
  const CLASSES = ['danh từ', 'động từ', 'tính từ', 'trạng từ', 'giới từ', 'thán từ']
  const bad = readDecks(ROOT).flatMap(deck => deck.cards).filter(card =>
    !CLASSES.includes(card.word_class)
    || card.cloze_example === card.example
    || !blank(card.cloze_example, card.word)
    // "a", "an" ngay trước chỗ trống để lộ từ bắt đầu bằng nguyên âm hay phụ âm.
    || /\ban? $/i.test(blank(card.cloze_example, card.word)![0]!))
  expect(bad.map(card => `${card.word}: ${card.cloze_example}`)).toEqual([])
})

test('mỗi thẻ có file MP3 lớn hơn 1 KB và một dòng ghi nguồn đủ 5 trường', () => {
  expect(() => checkAudio(ROOT, readDecks(ROOT))).not.toThrow()
})

test('mỗi câu và bài đọc của bộ mẫu có bản đọc sẵn, không file thừa', () => {
  const names = narrationTexts(readDecks(ROOT)).map(text => narrationPath(text).replace('/narration/', ''))
  expect(new Set(names).size).toBe(names.length)
  expect(readdirSync(join(ROOT, 'public/narration')).sort()).toEqual(names.sort())
  expect(names.filter(name => statSync(join(ROOT, 'public/narration', name)).size <= 1024)).toEqual([])
})

test('mỗi câu cần sửa phát âm vẫn còn trong bộ mẫu hay bài đọc', () => {
  const sentences = new Set(narrationTexts(readDecks(ROOT)).flatMap(splitSentences))
  expect(Object.keys(FIXES).filter(sentence => !sentences.has(sentence))).toEqual([])
})

test('tách câu để đọc: không ngắt sau "Mr.", giữ dấu ngoặc kép với câu của nó', () => {
  expect(splitSentences('Mr. Binh sews. "Wait!" he says. "You are late." Then he goes.'))
    .toEqual(['Mr. Binh sews.', '"Wait!"', 'he says.', '"You are late."', 'Then he goes.'])
})

// Dưới đây: phần kiểm phải thật sự bắt được lỗi.

const DECK = 'dddddddd-0000-4000-8000-000000000000'
const ONE = '11111111-0000-4000-8000-000000000000'
const TWO = '22222222-0000-4000-8000-000000000000'
const HEADER = 'id\tword\tmeaning\tipa\texample\tword_class\tcloze_example'
const credit = (word: string) =>
  ({ word, author: 'A', license: 'CC0', licenseUrl: 'https://example.org/l', source: 'https://example.org/s' })
const roots: string[] = []
afterEach(() => roots.splice(0).forEach(r => rmSync(r, { recursive: true, force: true })))

function fixture(rows: string[], { audio = 2000, credits = [credit('cat'), credit('dog')] as object[], header = HEADER } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'samples-'))
  roots.push(root)
  mkdirSync(join(root, 'samples'))
  mkdirSync(join(root, 'public/audio'), { recursive: true })
  writeFileSync(join(root, 'samples/decks.json'), JSON.stringify([{ id: DECK, name: 'Bộ', description: '', file: 'a.tsv' }]))
  writeFileSync(join(root, 'samples/a.tsv'), [header, ...rows].join('\n') + '\n')
  writeFileSync(join(root, 'public/audio/credits.json'), JSON.stringify(credits))
  for (const id of [ONE, TWO]) writeFileSync(join(root, `public/audio/${id}.mp3`), Buffer.alloc(audio))
  return root
}
const cat = `${ONE}\tcat\tcon mèo\t/kæt/\tA cat.`
const dog = `${TWO}\tdog\tcon chó\t/dɔɡ/\tA dog.`

test('đọc được file đúng, kể cả xuống dòng kiểu Windows', () => {
  const root = fixture([cat + '\r', dog + '\r'])
  expect(readDecks(root)[0]!.cards[1]).toEqual(
    { id: TWO, word: 'dog', meaning: 'con chó', ipa: '/dɔɡ/', example: 'A dog.', word_class: '', cloze_example: '', position: 1 })
  expect(() => checkAudio(root, readDecks(root))).not.toThrow()
})

test.each([
  ['từ trùng', [cat, `${TWO}\tCat\tmèo`], /trùng.*Cat/i],
  ['thiếu nghĩa', [cat, `${TWO}\tdog`], /dòng 3: Thiếu nghĩa/],
  ['thừa cột', [`${cat}\tdanh từ\tMy cat.\tx`], /dòng 2: nhiều hơn 7 cột/],
  ['id không phải UUID', ['1\tcat\tcon mèo'], /UUID/],
  ['id trùng', [cat, `${ONE}\tdog\tcon chó`], /id trùng/],
  ['id thẻ trùng id bộ', [`${DECK}\tcat\tcon mèo`], /id trùng/],
])('báo lỗi: %s', (_, rows, message) => {
  expect(() => readDecks(fixture(rows))).toThrow(message)
})

test('báo lỗi khi dòng tiêu đề sai, để không bỏ mất thẻ đầu', () => {
  expect(() => readDecks(fixture([dog], { header: cat }))).toThrow(/tiêu đề/)
})

test.each([
  ['file MP3 quá nhỏ', { audio: 1024 }, /cat.*MP3/],
  ['thiếu dòng ghi nguồn', { credits: [credit('cat')] }, /dog.*ghi nguồn/],
  ['dòng ghi nguồn thiếu trường', { credits: [credit('cat'), { ...credit('dog'), author: '' }] }, /credits\.json/],
  ['dòng ghi nguồn thừa trường', { credits: [credit('cat'), { ...credit('dog'), note: 'x' }] }, /credits\.json/],
  ['giấy phép không được nhận', { credits: [credit('cat'), { ...credit('dog'), license: 'CC BY-NC 3.0' }] }, /credits\.json/],
  ['địa chỉ giấy phép không phải https', { credits: [credit('cat'), { ...credit('dog'), licenseUrl: 'http://x.org' }] }, /credits\.json/],
])('báo lỗi: %s', (_, options, message) => {
  const root = fixture([cat, dog], options)
  expect(() => checkAudio(root, readDecks(root))).toThrow(message)
})
