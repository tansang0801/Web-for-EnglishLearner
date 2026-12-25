// Tạo public/dict từ dữ liệu gốc. Chạy: npm run dict -- <thư mục>  (cách chuẩn bị thư mục: README, mục "Từ điển")
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gunzipSync } from 'node:zlib'
import { accented, type Entry, fold, gist, type Group, type Hint, type Index, type Lang, rank, type Sense, weight } from '../src/dict.ts'
import { readDecks } from './samples.ts'

type Raw = { word: string; text: string }

// Định dạng StarDict: .idx là dãy (từ, 0, vị trí, độ dài), .dict.dz là gzip của phần nội dung.
export function readStarDict(path: string): Raw[] {
  const idx = readFileSync(`${path}.idx`), dict = gunzipSync(readFileSync(`${path}.dict.dz`))
  const rows: Raw[] = []
  for (let at = 0; at < idx.length;) {
    const end = idx.indexOf(0, at)
    const start = idx.readUInt32BE(end + 1)
    rows.push({ word: idx.toString('utf8', at, end).normalize('NFC').trim(), text: dict.toString('utf8', start, start + idx.readUInt32BE(end + 5)).normalize('NFC') })
    at = end + 9
  }
  return rows.filter(row => row.word && row.word !== '00-database-info')
}

const tidy = (text: string) => text.replace(/\s+/g, ' ').replace(/ ([,.;:!?)])/g, '$1').replace(/\( /g, '(')
  .replace(/^[:+] */, '').replaceAll('(Econ)', '(kinh tế)').replaceAll('(Tech)', '(kỹ thuật)').trim()

const CLASSES: Record<string, string> = {
  noun: 'danh từ', 'danh tù': 'danh từ', verb: 'động từ', v: 'động từ', adj: 'tính từ', adjective: 'tính từ', adv: 'phó từ', adverb: 'phó từ',
  conj: 'liên từ', pronoun: 'đại từ', number: 'số từ', excl: 'thán từ', intj: 'thán từ', pron: 'đại từ', num: 'số từ', prep: 'giới từ',
  name: 'tên riêng', phrase: 'cụm từ', proverb: 'tục ngữ', classifier: 'loại từ', particle: 'trợ từ', det: 'định từ',
  prefix: 'tiền tố', suffix: 'hậu tố', affix: 'phụ tố', combining_form: 'yếu tố ghép', counter: 'loại từ',
}

const wordClass = (line: string) => {
  const text = tidy(line.replace(/\/[^/]*\/|\[[^\]]*\]/g, '').replace(/\+ *\(.*$/, '')).replace(/[ ,.]+$/, '')
  return CLASSES[text] ?? text.split(/ ?(?:,|&) ?/).map(part => CLASSES[part] ?? part).join(', ')
}

// Bộ này dùng ký hiệu phiên âm kiểu cũ: đổi sang IPA chuẩn.
export const toIpa = (old: string) => tidy(old).replaceAll('dʤ', 'dʒ').replaceAll('ʤ', 'dʒ').replaceAll('ɳ', 'ŋ').replaceAll('∫', 'ʃ')
  .replaceAll('Ỵ', 'ɑ̃').replaceAll(':', 'ː').replaceAll("'", 'ˈ').replace(/, ?/g, 'ˌ')
  .replace(/(\p{L})ˈː/gu, 'ˈ$1ː') // lỗi gõ trong bộ gốc: i'ː

function ipaOf(header: string, word: string): string | undefined {
  const own = [...header.matchAll(/\(([^)]*)\) *\/([^/]+)\//g)].find(([, name]) => name!.replaceAll('_', ' ').toLowerCase() === word.toLowerCase())?.[2]
  const ipa = own ?? header.match(/\/([^/]+)\//)?.[1] ?? header.match(/\[([^\]]+)\]/)?.[1]
  return ipa && toIpa(ipa)
}

// Dòng: @ từ, * loại từ, - nghĩa, + giải thích thêm, = ví dụ+dịch, ! cụm từ. Dòng khác là phần nối của dòng trước.
export function parseEntry({ word, text }: Raw, lang: Lang): Entry & { forms: string } {
  const lines = text.replace(/^\uFEFF/, '').split('\n').map(line => line.trim()).filter(Boolean)
  const header = lines[0]?.startsWith('@') ? lines.shift()! : ''
  const groups: Group[] = [], phrases: [string, Sense[]][] = []
  let senses: Sense[] | undefined, grow: ((more: string) => void) | undefined
  const addSense = (meaning: string) => {
    if (!senses) groups.push(['', senses = []])
    const sense: Sense = [meaning, []]
    senses.push(sense)
    grow = more => { sense[0] += ` ${more}` }
  }
  for (const line of lines) {
    const rest = line.slice(1).trim()
    if (/^-[\w' -]*\)$/.test(line) || /^[/@#]/.test(line) || /^\d$/.test(line)) continue // mẩu vụn của dòng phiên âm
    if (line[0] === '*') {
      const xem = /^xem /.test(rest)
      groups.push([xem ? '' : wordClass(rest), senses = []])
      grow = undefined
      if (xem) addSense(rest)
    } else if (line[0] === '!') {
      phrases.push([rest, senses = []])
      grow = undefined
    } else if (line[0] === '-') addSense(rest)
    else if (line[0] === '+' && senses?.length) grow?.(rest)
    else if (line[0] === '=') {
      const plus = rest.indexOf('+')
      if (plus < 1) continue
      if (!senses?.length) addSense('')
      const example: [string, string] = [rest.slice(0, plus), rest.slice(plus + 1)]
      senses!.at(-1)![1].push(example)
      grow = more => { example[1] += ` ${more}` }
    } else if (grow) grow(line)
    else addSense(line)
  }
  const clean = (list: Sense[]): Sense[] => list
    .map(([meaning, examples]): Sense => [tidy(meaning), examples.map(([a, b]): [string, string] => [tidy(a), tidy(b)]).filter(([a, b]) => a && b)])
    .filter(([meaning, examples]) => meaning || examples.length)
  // Nhiều cụm liền nhau dùng chung một nghĩa, viết ở cụm cuối.
  for (let i = phrases.length - 2; i >= 0; i--) if (!phrases[i]![1].length) phrases[i]![1] = phrases[i + 1]![1]
  const g = groups.map(([name, list]): Group => [name, clean(list)]).filter(([, list]) => list.length)
  const p = phrases.map(([name, list]): [string, Sense[]] => [tidy(name), clean(list)]).filter(([name, list]) => name && list.length)
  return {
    w: word, i: lang === 'en' ? ipaOf(header, word) : undefined, g: g.length ? g : undefined, p: p.length ? p : undefined,
    forms: groups.map(([name]) => name).join(' '),
  }
}

const isXem = (entry: Entry) => entry.g?.length === 1 && !entry.p && entry.g[0]![1].length === 1 && !entry.g[0]![1][0]![1].length
  ? entry.g[0]![1][0]![0].match(/^xem (?:thêm )?([^,;()]+?)\.?$/i)?.[1] : undefined

export function readHoNgocDuc(rows: Raw[], lang: Lang): Map<string, Entry> {
  const entries = new Map<string, Entry & { forms: string }>()
  const twins = new Map<string, string[]>()
  for (const row of rows) {
    const entry = parseEntry(row, lang)
    if (!entry.g && !entry.p) continue
    const old = entries.get(row.word)
    if (old) {
      old.g = [...old.g ?? [], ...entry.g ?? []]
      if (entry.p) old.p = [...old.p ?? [], ...entry.p]
      continue
    }
    entries.set(row.word, entry)
    const body = JSON.stringify([entry.i, entry.g, entry.p])
    if (entry.i) twins.set(body, [...twins.get(body) ?? [], row.word])
  }
  const keys = new Map([...entries.keys()].map(word => [word.toLowerCase(), word]))
  const point = (word: string, x: string) => entries.set(word, { w: word, x, forms: '' })
  // "children" chép nguyên mục "child", kể cả phiên âm của "child": chỉ giữ đường dẫn về từ gốc.
  for (const words of twins.values()) {
    const isForm = (word: string) => ` ${entries.get(word)!.forms.replace(/[,;()]/g, ' ')} `.includes(` ${word} `)
    const forms = words.filter(isForm), bases = words.filter(word => !isForm(word))
    if (forms.length && bases.length === 1) for (const form of forms) point(form, bases[0]!)
  }
  for (const [word, entry] of entries) {
    const target = keys.get(isXem(entry)?.toLowerCase() ?? '')
    if (target && target !== word && !isXem(entries.get(target)!)) point(word, entries.get(target)!.x ?? target)
  }
  return new Map([...entries].filter(([word, { x }]) => x !== word).map(([word, { forms, ...entry }]) => [word, entry]))
}

const TAGS: Record<string, string> = {
  colloquial: 'khẩu ngữ', informal: 'khẩu ngữ', slang: 'tiếng lóng', vulgar: 'thô tục', derogatory: 'miệt thị', literary: 'văn chương', formal: 'trang trọng',
  dated: 'cũ', archaic: 'cổ', obsolete: 'cổ', historical: 'lịch sử', rare: 'hiếm', Southern: 'miền Nam', Northern: 'miền Bắc', Central: 'miền Trung',
  figuratively: 'nghĩa bóng', humorous: 'hài hước', Internet: 'mạng',
}
const MINOR = new Set(['slang', 'vulgar', 'derogatory', 'dated', 'archaic', 'obsolete', 'rare', 'historical', 'humorous', 'Internet'])
const SKIP_POS = new Set(['character', 'romanization', 'symbol', 'punct', 'syllable'])
const LATIN = /^[\p{Script=Latin}\p{M}\d' .,-]+$/u

type Pair = { en: string; vi: string; order: number }

// Từ tiếng Anh nằm gọn trong một nghĩa: "to give up; to quit" cho "give up" và "quit". Nghĩa là câu giải thích thì bỏ.
export function englishWords(gloss: string): string[] {
  const parts = gloss.replace(/\([^)]*\)/g, '').split(/[;,]/).map(part => part.trim().replace(/^(to|an?|the) /i, '')).filter(Boolean)
  return parts.every(part => /^[a-z][a-z' -]*$/i.test(part) && part.split(' ').length < 4) ? parts : []
}

export function readWiktionary(lines: string[]) {
  const entries = new Map<string, Entry>()
  const pairs: Pair[] = []
  // Nguồn có khi dính lời giải thích vào tên từ: 'thuỷ ngân (“mercury”)'.
  const target = (text: string) => text.normalize('NFC').replace(/\s*[(:.].*$/, '')
  for (const line of lines) {
    const { word: raw, pos, senses } = JSON.parse(line) as { word: string; pos: string; senses: any[] }
    const word = raw.normalize('NFC')
    if (SKIP_POS.has(pos) || !LATIN.test(word)) continue
    const list: Sense[] = []
    let x: string | undefined
    for (const [order, sense] of senses.entries()) {
      const tags: string[] = sense.tags ?? []
      const other = (sense.alt_of ?? sense.form_of)?.[0]?.word
      if (other) { x ??= target(other); continue }
      const gloss = sense.glosses?.at(-1)
      if (!gloss) continue
      const respelled = gloss.match(/tone placement spelling of (.+?)\.?$/)?.[1]
      if (respelled) { x ??= target(respelled); continue }
      const labels = [...new Set(tags.flatMap(tag => TAGS[tag] ?? []))]
      const examples = (sense.examples ?? []).flatMap((e: any): [string, string][] => {
        const translation = e.english ?? e.translation
        return e.text && translation && !e.text.includes('\n') && e.text.length < 200 ? [[tidy(e.text.normalize('NFC')), tidy(translation)]] : []
      }).slice(0, 3)
      list.push([(labels.length ? `(${labels.join(', ')}) ` : '') + tidy(gloss), examples])
      if (pos === 'proverb') continue
      const late = tags.some(tag => MINOR.has(tag)) ? 10 : 0
      englishWords(gloss).forEach((en, i) => {
        if (pos !== 'name' || /^[A-Z]/.test(en)) pairs.push({ en, vi: word, order: order + i + late })
      })
    }
    const old = entries.get(word)
    if (!list.length) {
      if (x && accented(x) !== accented(word) && !old) entries.set(word, { w: word, x })
      continue
    }
    const group: Group = [CLASSES[pos] ?? '', list]
    if (old?.g) old.g.push(group)
    else entries.set(word, { w: word, g: [group], s: 'w' })
  }
  return { entries, pairs }
}

// Cụm trong mục "give" ("to give up") cũng tra thẳng được.
function addPhrases(entries: Map<string, Entry>) {
  const known = new Set([...entries.keys()].map(fold))
  for (const { w, p = [] } of [...entries.values()]) {
    for (const [phrase, senses] of p) {
      const name = phrase.replace(/\([^)]*\)/g, '').replace(/^to /, '').replace(/\s+/g, ' ').trim()
      const size = name.split(' ').length
      if (size < 2 || size > 6 || !/^[a-z][a-z' -]*$/i.test(name) || senses[0]![0].startsWith('(xem)') || known.has(fold(name))) continue
      known.add(fold(name))
      entries.set(name, { w: name, g: [['cụm từ', senses]], o: w })
    }
  }
}

// Nghĩa của thẻ trong bộ mẫu: "đạt được; giành được (…)" thành từng từ.
const vietnameseWords = (meaning: string) => meaning.replace(/\([^)]*\)/g, '').split(/[;,/]/).map(tidy).filter(Boolean)

const MINOR_LABEL = new RegExp(`^\\([^)]*(${[...MINOR].map(tag => TAGS[tag]).join('|')})`)

export function combine(
  english: Map<string, Entry>, vietnamese: Map<string, Entry>, wiktionary: ReturnType<typeof readWiktionary>,
  samples: { word: string; meaning: string }[],
) {
  addPhrases(english)
  const vi = new Map(wiktionary.entries)
  // "hoà" và "hòa" là một từ viết hai kiểu: phần bổ sung vào chung mục của Wiktionary.
  const same = (word: string) => (word === word.toLowerCase() ? '' : '^') + accented(word)
  const bySound = new Map([...vi.values()].filter(e => e.g).map(e => [same(e.w), e]))
  for (const [word, old] of vietnamese) {
    const main = bySound.get(same(word))
    if (!main) {
      if (!old.x || !vi.has(word)) vi.set(word, old)
    } else if (old.g) main.h = [...main.h ?? [], ...old.g]
  }

  const group = (entries: Iterable<Entry>) => {
    const keys = new Map<string, Entry[]>()
    for (const entry of entries) {
      const key = accented(entry.w)
      const list = keys.get(key)
      if (list) list.push(entry)
      else keys.set(key, [entry])
    }
    // "Polish" khác "polish": đúng cách viết trước, rồi tới chữ thường.
    return (word: string) => {
      const list = keys.get(accented(word)) ?? []
      return list.find(e => e.w === word) ?? list.find(e => e.w === word.toLowerCase()) ?? list[0]
    }
  }
  const viOf = group(vi.values())
  let enOf = group(english.values())

  const byEnglish = new Map<string, Pair[]>()
  for (const pair of wiktionary.pairs) {
    const key = accented(pair.en)
    byEnglish.set(key, [...byEnglish.get(key) ?? [], pair])
  }
  for (const [key, [{ en }]] of byEnglish as Map<string, [Pair]>) if (key && !enOf(en)) english.set(en, { w: en })
  for (const { word } of samples) if (!enOf(word)) english.set(word, { w: word })
  enOf = group(english.values())

  const taught = new Map(samples.map(card => [accented(card.word), vietnameseWords(card.meaning)]))
  for (const entry of new Set([...english.values()].map(e => enOf(e.w)!))) {
    if (entry.x) continue
    const key = accented(entry.w)
    const senses = (entry.g ?? []).flatMap(([, list]) => list)
    const text = ` ${senses.flatMap(([meaning, examples]) => [meaning, ...examples.map(([, vi]) => vi)]).join(' ; ').toLowerCase().replace(/[,;:()!?.]/g, ' ')} `
    const best = new Map<string, number>()
    const offer = (word: string, score: number) => {
      const found = viOf(word)
      if (found && !found.x) best.set(found.w, Math.min(score, best.get(found.w) ?? Infinity))
    }
    // Bộ mẫu trước; rồi từ có ở cả hai nguồn; rồi nghĩa đầu của bộ Hồ Ngọc Đức; cuối cùng là từ chỉ Wiktionary có.
    taught.get(key)?.forEach((word, i) => offer(word, i - 100))
    for (const { vi: word, order } of byEnglish.get(key) ?? []) {
      if (text.includes(` ${word.toLowerCase()} `)) offer(word, order)
      else if (order < 3 || !entry.g) offer(word, 200 + order)
    }
    senses.slice(0, 2).forEach(([meaning], i) => vietnameseWords(meaning).forEach((word, j) => offer(word, 100 + i * 10 + j)))
    if (best.size) entry.r = [...best].sort((a, b) => a[1] - b[1]).slice(0, 8).map(([word]) => word)
    if (taught.has(key)) entry.c = 1
  }

  const taughtBy = new Map<string, string[]>()
  for (const { word, meaning } of samples) {
    for (const part of vietnameseWords(meaning)) {
      if (!viOf(part) && part.split(' ').length < 4) {
        vi.set(part, { w: part })
      }
      taughtBy.set(accented(part), [...taughtBy.get(accented(part)) ?? [], word])
    }
  }
  for (const entry of vi.values()) {
    if (entry.x) continue
    const glosses = [...entry.g ?? [], ...entry.h ?? []].flatMap(([, senses]) => senses).map(([meaning]) => meaning)
    const usual = glosses.filter(gloss => !MINOR_LABEL.test(gloss))
    const lessons = taughtBy.get(accented(entry.w)) ?? []
    const words = [...lessons, ...(usual.length ? usual : glosses).flatMap(englishWords)].flatMap(word => enOf(word)?.w ?? [])
    if (words.length) entry.r = [...new Set(words)].slice(0, 8)
    if (lessons.length) entry.c = 1
  }
  for (const entry of vi.values()) {
    // Đi hết chuỗi "rện" → "dện" → "nhện"; giới hạn bước để không lặp vô hạn.
    for (let step = 0; step < 5 && entry.x && viOf(entry.x)?.x; step++) entry.x = viOf(entry.x)!.x
    if (entry.x && !viOf(entry.x)) {
      entry.g = [['', [[`viết tắt hoặc dạng khác của “${entry.x}”`, []]]]]
      delete entry.x
    }
  }
  const full = (entries: Iterable<Entry>) => [...entries].filter(e => e.x || e.r || e.g || e.p)
  return { en: full(english.values()), vi: full(vi.values()) }
}

const CHUNK = 60_000 // ký tự

export function split(entries: Entry[]): { index: Index; files: Entry[][] } {
  const rows = entries.map(e => ({ e, key: fold(e.w), size: JSON.stringify(e).length })).filter(row => row.key)
    .sort((a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : a.e.w < b.e.w ? -1 : 1)
  const files: Entry[][] = [], first: string[] = [], owner: number[] = []
  let size = Infinity
  rows.forEach(({ e, key, size: more }, i) => {
    // Các từ cùng khóa phải nằm chung một mảnh.
    if (size + more > CHUNK && key !== rows[i - 1]?.key) {
      files.push([])
      first.push(key)
      size = 0
    }
    files.at(-1)!.push(e)
    owner.push(files.length - 1)
    size += more
  })
  // Đầu chữ trải trên hơn hai mảnh: tính sẵn gợi ý.
  const top: Record<string, Hint[]> = {}
  const spread = new Map<string, number[]>()
  rows.forEach(({ key }, i) => {
    for (let n = 1; n <= key.length; n++) {
      const range = spread.get(key.slice(0, n))
      if (range) range[1] = i
      else spread.set(key.slice(0, n), [i, i])
    }
  })
  const hints = (list: Entry[], query: string) => rank(list, query).slice(0, 8).map((e): Hint => [e.w, gist(e)])
  for (const [prefix, [from, to]] of spread) {
    if (owner[to!]! - owner[from!]! < 2) continue
    const list = rows.slice(from, to! + 1).map(row => row.e)
    top[prefix] = hints(list, prefix)
    const typed = new Map<string, Entry[]>()
    for (const e of list) {
      const start = e.w.toLowerCase().slice(0, prefix.length)
      if (start !== prefix) typed.set(start, [...typed.get(start) ?? [], e].sort((a, b) => weight(b) - weight(a)).slice(0, 40))
    }
    for (const [start, some] of typed) if (fold(start) === prefix) top[start] = hints(some, start)
  }
  return { index: { first, top }, files }
}

if (import.meta.main) {
  const source = process.argv[2]
  if (!source) throw new Error('Thiếu thư mục dữ liệu gốc. Xem README, mục "Từ điển".')
  const root = fileURLToPath(new URL('..', import.meta.url))
  const { en, vi } = combine(
    readHoNgocDuc(readStarDict(join(source, 'AnhViet/star_anhviet')), 'en'),
    readHoNgocDuc(readStarDict(join(source, 'VietAnh/star_vietanh')), 'vi'),
    readWiktionary(readFileSync(join(source, 'kaikki.org-dictionary-Vietnamese.jsonl'), 'utf8').trim().split('\n')),
    readDecks(root).flatMap(deck => deck.cards),
  )
  for (const [lang, entries] of [['en', en], ['vi', vi]] as const) {
    const dir = join(root, 'public/dict', lang)
    rmSync(dir, { recursive: true, force: true }) // toàn bộ thư mục này do lệnh này tạo ra
    mkdirSync(dir, { recursive: true })
    const { index, files } = split(entries)
    writeFileSync(join(dir, 'index.json'), JSON.stringify(index))
    files.forEach((file, i) => writeFileSync(join(dir, `${i}.json`), JSON.stringify(file)))
    console.log(`${lang}: ${entries.length.toLocaleString('vi-VN')} mục từ, ${files.length} mảnh`)
  }
}
