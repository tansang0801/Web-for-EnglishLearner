// Chạy trên dữ liệu thật trong public/dict.
import { readdirSync, readFileSync } from 'node:fs'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { combine, englishWords, parseEntry, readHoNgocDuc, readWiktionary, split, toIpa } from '../scripts/build-dict.ts'
import { readDecks } from '../scripts/samples.ts'
import { accented, baseForms, chunkOf, distance, type Entry, fold, type Index, search, suggest } from '../src/dict.ts'

const read = (path: string) => readFileSync(`public${path}`, 'utf8')
beforeEach(() => vi.stubGlobal('fetch', async (path: string) => new Response(read(path))))
afterEach(() => vi.unstubAllGlobals())

test('bỏ dấu và giữ dấu', () => {
  expect(fold('  Đẹp-Đẽ ')).toBe('dep de')
  expect(accented('hoà')).toBe(accented('hòa'))
  expect(accented('hoà')).not.toBe(accented('hoa'))
  expect(accented('dẹp')).not.toBe(accented('đẹp'))
  expect(fold('???')).toBe('')
})

test('tìm mảnh: đúng biên, trước từ đầu, sau từ cuối', () => {
  const first = ['b', 'd', 'f']
  expect(['a', 'b', 'c', 'd', 'z'].map(key => chunkOf(first, key))).toEqual([0, 0, 0, 1, 2])
})

test('dạng gốc', () => {
  expect(baseForms('en', 'cities')).toContain('city')
  expect(baseForms('en', 'running')[0]).toBe('run')
  expect(baseForms('en', 'making')).toContain('make')
  expect(baseForms('en', 'wolves')).toContain('wolf')
  expect(baseForms('en', 'to achieve')).toContain('achieve')
  expect(baseForms('en', 'thing')).toEqual([])
  expect(baseForms('en', 'glass')).toEqual([])
  expect(baseForms('vi', 'con mèo')).toEqual(['mèo'])
})

test('khoảng cách chính tả', () => {
  expect(distance('recieve', 'receive')).toBe(1)
  expect(distance('', 'abc')).toBe(3)
  expect(distance('cat', 'cat')).toBe(0)
})

test('ký hiệu phiên âm cũ thành IPA', () => {
  expect(toIpa("'dʤʌmpiɳ")).toBe('ˈdʒʌmpiŋ')
  expect(toIpa("i':vniɳ")).toBe('ˈiːvniŋ')
})

test('đọc mục từ: loại từ, nghĩa, ví dụ, cụm từ, dòng nối', () => {
  const { w, i, g, p } = parseEntry({ word: 'cat', text: "\uFEFF@cat /kæt/\n*  danh từ\n- con mèo\n=a wild cat+ mèo rừng\n!to rain cats and dogs\n!to pour\n- mưa như trút\nnước" }, 'en')
  expect({ w, i, g, p }).toEqual({
    w: 'cat', i: 'kæt', g: [['danh từ', [['con mèo', [['a wild cat', 'mèo rừng']]]]]],
    p: [['to rain cats and dogs', [['mưa như trút nước', []]]], ['to pour', [['mưa như trút nước', []]]]],
  })
})

test('dạng biến đổi trỏ về từ gốc, không giữ phiên âm của từ gốc', () => {
  const body = '@child /tʃaild/\n*  danh từ, số nhiều children\n- đứa trẻ'
  const entries = readHoNgocDuc([{ word: 'child', text: body }, { word: 'children', text: body }, { word: 'kid', text: '@kid\n- xem child' }], 'en')
  expect(entries.get('children')).toEqual({ w: 'children', x: 'child' })
  expect(entries.get('kid')).toEqual({ w: 'kid', x: 'child' })
  expect(entries.get('child')!.i).toBe('tʃaild')
})

test('từ tiếng Anh trong một nghĩa: bỏ câu giải thích', () => {
  expect(englishWords('to give up; to quit (a job)')).toEqual(['give up', 'quit'])
  expect(englishWords('a chewy cake from the south of Vietnam')).toEqual([])
})

test('ghép nguồn: cụm từ tra thẳng được, từ mới có từ tương ứng', () => {
  const english = readHoNgocDuc([{ word: 'give', text: '@give /giv/\n* động từ\n- cho\n!to give up\n- từ bỏ' }], 'en')
  const wiktionary = readWiktionary([JSON.stringify({ word: 'điện thoại thông minh', pos: 'noun', senses: [{ glosses: ['smartphone'] }] })])
  const { en, vi: viet } = combine(english, new Map(), wiktionary, [])
  expect(en.find(e => e.w === 'give up')).toMatchObject({ o: 'give' })
  expect(en.find(e => e.w === 'smartphone')!.r).toEqual(['điện thoại thông minh'])
  expect(viet[0]!.r).toEqual(['smartphone'])
})

test('cắt mảnh: các từ cùng khóa ở chung một mảnh', () => {
  const entries = ['dẹp', 'đẹp', 'dép', 'an'].map((w): Entry => ({ w, g: [['', [['x'.repeat(40_000), []]]]] }))
  const { index, files } = split(entries)
  expect(index.first).toEqual(['an', 'dep'])
  expect(files[1]!.length).toBe(3)
})

test('dữ liệu thật: đủ mảnh, xếp đúng thứ tự, mọi đường dẫn "xem" đều tới nơi', () => {
  for (const lang of ['en', 'vi']) {
    const { first } = JSON.parse(read(`/dict/${lang}/index.json`)) as Index
    expect(readdirSync(`public/dict/${lang}`).length).toBe(first.length + 1)
    const entries = first.flatMap((_, i) => JSON.parse(read(`/dict/${lang}/${i}.json`)) as Entry[])
    const keys = entries.map(e => fold(e.w))
    expect(keys.every((key, i) => !i || keys[i - 1]! <= key)).toBe(true)
    const words = new Set(entries.map(e => accented(e.w)))
    expect(entries.filter(e => e.x && !words.has(accented(e.x))).map(e => e.w)).toEqual([])
    expect(entries.filter(e => !e.x && !e.r && !e.g && !e.p).map(e => e.w)).toEqual([])
  }
})

test('mọi từ trong bộ mẫu đều tra được, có nghĩa', async () => {
  const words = readDecks('.').flatMap(deck => deck.cards.map(card => card.word))
  const missing: string[] = []
  for (const word of words) {
    const { lang, entries } = await search('en', word)
    if (lang !== 'en' || !entries.some(e => e.r || e.g)) missing.push(word)
  }
  expect(missing).toEqual([])
}, 30_000)

test.each([
  ['en', 'computer', 'máy tính'], ['en', 'email', 'thư điện tử'], ['en', 'went', 'đi'], ['en', 'give up', 'từ bỏ'], ['en', 'children', 'đứa trẻ'],
  ['vi', 'máy tính', 'computer'], ['vi', 'hòa bình', 'peace'], ['vi', 'xin chào', 'hello'], ['vi', 'con mèo', 'cat'],
] as const)('tra %s "%s" có "%s"', async (lang, word, expected) => {
  const found = await search(lang, word)
  expect(found.lang).toBe(lang)
  expect(found.entries.flatMap(e => e.r ?? [])).toContain(expected)
})

test('không dấu: đưa danh sách để chọn; sai chính tả: từ gần giống; nhầm chiều: đổi chiều', async () => {
  const plain = await search('vi', 'dep')
  expect(plain.entries).toEqual([])
  expect(plain.near.map(([w]) => w)).toContain('đẹp')
  expect((await search('en', 'recieve')).near[0]![0]).toBe('receive')
  expect((await search('vi', 'happy')).lang).toBe('en')
  expect(await search('en', 'zzzzqx')).toMatchObject({ entries: [], near: [] })
  expect(await search('en', '???')).toMatchObject({ entries: [], near: [] })
})

test('gợi ý: tối đa 8, đúng đầu chữ, từ đúng dấu đứng trước', async () => {
  for (const [lang, text] of [['en', 'a'], ['en', 'compu'], ['vi', 'đ'], ['vi', 'hoc s']] as const) {
    const hints = await suggest(lang, text)
    expect(hints.length).toBeGreaterThan(0)
    expect(hints.length).toBeLessThanOrEqual(8)
    expect(hints.every(([word]) => fold(word).startsWith(fold(text)))).toBe(true)
  }
  expect((await suggest('vi', 'họ'))[0]![0]).toBe('họ')
  expect(await suggest('en', '  ')).toEqual([])
})
