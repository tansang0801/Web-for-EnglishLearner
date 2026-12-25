// Từ điển: file tĩnh trong public/dict do scripts/build-dict.ts tạo. Chỉ tải mảnh cần cho từ đang tra.
import { StoreError } from './store.ts'

export type Lang = 'en' | 'vi' // ngôn ngữ của từ đang tra
export type Sense = [meaning: string, examples: [text: string, translation: string][]]
export type Group = [wordClass: string, senses: Sense[]]
export type Entry = {
  w: string // từ
  i?: string // phiên âm
  r?: string[] // từ tương ứng ở ngôn ngữ kia, đều tra tiếp được
  g?: Group[] // nghĩa chính
  s?: 'w' // nghĩa chính lấy từ Wiktionary; không ghi là bộ Hồ Ngọc Đức
  h?: Group[] // nghĩa bổ sung từ bộ Hồ Ngọc Đức
  p?: [phrase: string, senses: Sense[]][] // cụm từ, thành ngữ
  c?: 1 // có trong bộ mẫu, tức là từ thông dụng
  x?: string // chỉ là dạng khác, nghĩa nằm ở từ này
  o?: string // cụm từ lấy ra từ mục từ này
}
export type Hint = [word: string, gist: string]
export type Index = { first: string[]; top: Record<string, Hint[]> }

const TONES = /[\u0300\u0301\u0303\u0309\u0323]/g

// Khóa xếp và tìm: bỏ dấu, chữ thường, gạch nối coi như dấu cách.
export const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll('đ', 'd')
  .replace(/[’‘]/g, "'").replace(/[?!.,;:"()]/g, '').replace(/[\s_-]+/g, ' ').trim()

// Như fold nhưng giữ dấu; dấu thanh dồn về cuối tiếng để "hoà" và "hòa" bằng nhau.
export const accented = (text: string) => text.normalize('NFD').toLowerCase()
  .replace(/[’‘]/g, "'").replace(/[?!.,;:"()]/g, '').split(/[\s_-]+/).filter(Boolean)
  .map(word => word.replace(TONES, '') + (word.match(TONES) ?? []).join('')).join(' ')

// Mục dài thường là từ thông dụng; từ có mặt ở cả hai nguồn thì càng chắc.
export const weight = (entry: Entry) => entry.x ? 0
  : Math.min(3000, JSON.stringify(entry).length) + (entry.r ? 400 : 0) + (entry.s && entry.h ? 600 : 0) + (entry.c ? 3000 : 0)

export function gist({ x, r, g, h }: Entry): string {
  if (x) return `xem ${x}`
  const text = r?.slice(0, 3).join(', ') ?? (g ?? h)?.[0]?.[1][0]?.[0] ?? ''
  return text.length > 70 ? `${text.slice(0, 69).trimEnd()}…` : text
}

// Xếp gợi ý: đúng cả từ trước, rồi đúng dấu, rồi tới từ thông dụng.
export function rank(entries: Entry[], query: string): Entry[] {
  const key = fold(query), exact = accented(query), typed = query.trim().normalize('NFC').toLowerCase()
  const score = (e: Entry) => {
    const word = accented(e.w)
    return (word === exact ? 4 : 0) + (word.startsWith(exact) || e.w.toLowerCase().startsWith(typed) ? 2 : 0) + (fold(e.w) === key ? 1 : 0)
  }
  return entries.map(e => ({ e, score: score(e), weight: weight(e) }))
    .sort((a, b) => b.score - a.score || b.weight - a.weight).map(({ e }) => e)
}

// Mảnh cuối cùng có từ đầu không đứng sau khóa.
export function chunkOf(first: string[], key: string): number {
  let low = 0, high = first.length
  while (low < high) {
    const middle = (low + high) >> 1
    if (first[middle]! <= key) low = middle + 1
    else high = middle
  }
  return Math.max(0, low - 1)
}

const loaded = new Map<string, Promise<unknown>>()

function load<T>(path: string): Promise<T> {
  let file = loaded.get(path)
  if (!file) {
    file = (async () => {
      try {
        const response = await fetch(`/dict/${path}.json`, { signal: AbortSignal.timeout(15_000) })
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        return await response.json() // thiếu file thì máy chủ trả trang HTML, json() sẽ lỗi
      } catch (cause) {
        loaded.delete(path) // để lần sau thử lại
        throw new StoreError('Chưa tải được từ điển. Kiểm tra mạng rồi thử lại.', { cause })
      }
    })()
    loaded.set(path, file)
  }
  return file as Promise<T>
}

const chunks = async (lang: Lang, from: number, to: number) => (await Promise.all(
  Array.from({ length: to - from + 1 }, (_, i) => load<Entry[]>(`${lang}/${from + i}`)))).flat()

export async function suggest(lang: Lang, query: string): Promise<Hint[]> {
  const key = fold(query)
  if (!key) return []
  const { first, top } = await load<Index>(`${lang}/index`)
  const ready = top[query.trim().normalize('NFC').toLowerCase()] ?? top[key]
  if (ready) return ready
  const entries = await chunks(lang, chunkOf(first, key), chunkOf(first, `${key}\uffff`))
  return rank(entries.filter(e => fold(e.w).startsWith(key)), query).slice(0, 8).map(e => [e.w, gist(e)])
}

async function find(lang: Lang, word: string): Promise<{ same: Entry[]; near: Entry[] }> {
  const key = fold(word)
  if (!key) return { same: [], near: [] }
  const { first } = await load<Index>(`${lang}/index`)
  const at = chunkOf(first, key)
  const found = rank((await chunks(lang, at, at)).filter(e => fold(e.w) === key), word)
  const exact = accented(word)
  return { same: found.filter(e => accented(e.w) === exact), near: found.filter(e => accented(e.w) !== exact) }
}

// Dạng gốc có thể có: tiếng Anh bỏ mạo từ và đuôi, tiếng Việt bỏ loại từ đứng trước ("con mèo").
// Dạng bất quy tắc của tiếng Anh ("went") đã có sẵn trong dữ liệu.
export function baseForms(lang: Lang, word: string): string[] {
  const typed = word.trim().toLowerCase()
  if (lang === 'vi') return /^(con|cái|chiếc|quả|trái|cây|bông|người|sự|việc|cuốn|quyển) ./.test(typed) ? [typed.replace(/^\S+ /, '')] : []
  const w = typed.replace(/^(to|an?|the) (?=.)/, '').replace(/['’]s?$/, '')
  const forms = w === typed ? [] : [w]
  if (/ie[sd]$/.test(w)) forms.push(`${w.slice(0, -3)}y`, w.slice(0, -1))
  if (/[^s]s$/.test(w)) forms.push(w.slice(0, -1))
  if (/es$/.test(w)) forms.push(w.slice(0, -2))
  if (/ves$/.test(w)) forms.push(`${w.slice(0, -3)}f`, `${w.slice(0, -3)}fe`)
  const stem = w.match(/^(.*[aeiouy].*)(ing|ed|er|est)$/)?.[1]
  if (stem) {
    if (/([b-df-hj-np-tv-z])\1$/.test(stem)) forms.push(stem.slice(0, -1))
    forms.push(stem, `${stem}e`)
    if (stem.endsWith('i')) forms.push(`${stem.slice(0, -1)}y`)
  }
  return [...new Set(forms)]
}

// Số lần thêm, bớt, thay, đổi chỗ hai chữ cạnh nhau.
export function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) d[0]![j] = j
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + Number(a[i - 1] !== b[j - 1]))
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i]![j] = Math.min(d[i]![j]!, d[i - 2]![j - 2]! + 1)
    }
  }
  return d[a.length]![b.length]!
}

// shortcut: chỉ so với ba mảnh quanh từ đã gõ, nên sai ngay chữ đầu thì không gợi ý được; cần hơn thì làm chỉ mục riêng.
async function similar(lang: Lang, word: string): Promise<Hint[]> {
  const key = fold(word)
  if (!key) return []
  const limit = key.length > 4 ? 2 : 1
  const { first } = await load<Index>(`${lang}/index`)
  const at = chunkOf(first, key)
  const close = (await chunks(lang, Math.max(0, at - 1), Math.min(first.length - 1, at + 1)))
    .map(e => ({ e, far: Math.abs(e.w.length - word.length) > 2 ? 9 : distance(fold(e.w), key) }))
    .filter(({ far }) => far <= limit).sort((a, b) => a.far - b.far || weight(b.e) - weight(a.e))
  return close.filter(({ far }) => far === close[0]!.far).slice(0, 6).map(({ e }) => [e.w, gist(e)])
}

export type Found = {
  lang: Lang // chiều có kết quả, có thể khác chiều đang chọn
  entries: Entry[]
  base?: string // tìm thấy nhờ đưa về dạng gốc này
  also?: string // từ đã tra còn có thể là một dạng của động từ này ("running": run)
  near: Hint[] // từ khác dấu, hoặc từ gần giống khi không có kết quả
}

async function searchOne(lang: Lang, query: string): Promise<Found> {
  let { same, near } = await find(lang, query)
  let base: string | undefined
  let also: string | undefined
  if (!same.length && !near.length) {
    for (const form of baseForms(lang, query)) {
      ({ same } = await find(lang, form))
      if (same.length) { base = form; break }
    }
  } else if (lang === 'en' && /(ing|ed)$/i.test(query.trim())) {
    for (const form of baseForms(lang, query)) {
      const verb = (await find(lang, form)).same.find(e => e.g?.some(([name]) => name.includes('động từ')))
      if (verb) { also = verb.w; break }
    }
  }
  // Chỉ một từ khác dấu: chắc là nó.
  if (!same.length && near.length === 1) [same, near] = [near, []]
  const targets = await Promise.all([...new Set(same.flatMap(e => e.x ?? []))].map(async word => (await find(lang, word)).same))
  const entries = [...new Set([...same, ...targets.flat().filter(e => !e.x)])]
  return { lang, entries, base, also, near: near.map(e => [e.w, gist(e)]) }
}

export async function search(lang: Lang, query: string): Promise<Found> {
  const found = await searchOne(lang, query)
  if (found.entries.length || found.near.length) return found
  const other = await searchOne(lang === 'en' ? 'vi' : 'en', query)
  // Từ khác dấu ở chiều kia thường là trùng hợp ("recieve" không phải tiếng Việt), chỉ nhận khi đúng hẳn.
  if (other.entries.length) return other
  return { ...found, near: await similar(lang, query) }
}

export type Recording = { file: string; author: string; license: string; source: string }

// Bản ghi giọng người thật trên Wikimedia Commons, theo vùng.
export async function recordings(word: string): Promise<{ us?: Recording; uk?: Recording }> {
  const titles = { us: `File:En-us-${word}.ogg`, uk: `File:En-uk-${word}.ogg` }
  const query = new URLSearchParams({
    action: 'query', format: 'json', formatversion: '2', origin: '*', prop: 'videoinfo',
    viprop: 'url|extmetadata|derivatives', titles: Object.values(titles).join('|'),
  })
  const response = await fetch(`https://commons.wikimedia.org/w/api.php?${query}`, { signal: AbortSignal.timeout(8000) })
  const pages: any[] = (await response.json()).query?.pages ?? []
  const pick = (title: string): Recording | undefined => {
    const info = pages.find(page => page.title === title)?.videoinfo?.[0]
    const file = info?.derivatives?.find((d: any) => d.transcodekey === 'mp3')?.src
    // Địa chỉ đến từ bên ngoài: chỉ nhận đúng máy chủ của Wikimedia.
    if (!file?.startsWith('https://upload.wikimedia.org/') || !info.descriptionurl?.startsWith('https://commons.wikimedia.org/')) return undefined
    const text = (html = '') => new DOMParser().parseFromString(html, 'text/html').body.textContent!.trim()
    return {
      file, source: info.descriptionurl,
      // Commons chèn câu này khi tên người đọc chỉ được suy ra: chỉ giữ lại tên.
      author: text(info.extmetadata?.Artist?.value).replace(/^No machine-readable author provided\. (.+?)(~commonswiki)? assumed.*$/, '$1') || 'không rõ', license: text(info.extmetadata?.LicenseShortName?.value) || 'xem trang nguồn',
    }
  }
  return { us: pick(titles.us), uk: pick(titles.uk) }
}
