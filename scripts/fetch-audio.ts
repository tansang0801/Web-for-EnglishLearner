// Tải phát âm mẫu của bộ mẫu từ Wikimedia Commons. Chạy: npm run audio
import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readDecks, type Credit } from './samples.ts'

const HOSTS = ['commons.wikimedia.org', 'upload.wikimedia.org']
const LICENSE = /^(CC BY(-SA)? \d\.\d( [a-z]{2})?|CC0|Public domain)$/
const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: ' ' }

type Sleep = (ms: number) => Promise<unknown>
type Info = {
  descriptionurl: string
  extmetadata: Partial<Record<'Artist' | 'LicenseShortName' | 'LicenseUrl', { value: string }>>
  derivatives?: { transcodekey?: string; src: string }[]
}

const plain = (html = '') => html.replace(/<[^>]*>/g, '')
  .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, name: string) => ENTITIES[name]!)
  .replace(/\s+/g, ' ').trim()

async function get(address: string, sleep: Sleep): Promise<Response> {
  const { protocol, hostname } = new URL(address)
  if (protocol !== 'https:' || !HOSTS.includes(hostname)) throw new Error(`Địa chỉ không phải của Wikimedia: ${address}`)
  for (let attempt = 1; ; attempt++) {
    // redirect 'error': chuyển hướng có thể đưa sang máy chủ chưa được kiểm ở trên.
    const response = await fetch(address, { headers: { 'User-Agent': 'vocab-audio-fetch/1.0' }, redirect: 'error' })
    if (response.status === 429 && attempt < 5) {
      const after = response.headers.get('retry-after') ?? ''
      const seconds = /^\d+$/.test(after) ? Number(after) : (Date.parse(after) - Date.now()) / 1000
      await sleep(seconds >= 0 ? seconds * 1000 : 60_000)
      continue
    }
    if (!response.ok) throw new Error(`HTTP ${response.status}: ${address}`)
    return response
  }
}

async function lookUp(words: string[], sleep: Sleep) {
  const found = new Map<string, { mp3: string; credit: Credit }>()
  const problems: string[] = []
  for (let i = 0; i < words.length; i += 50) {
    const batch = words.slice(i, i + 50)
    const query = new URLSearchParams({
      action: 'query', format: 'json', formatversion: '2', prop: 'videoinfo', viprop: 'url|extmetadata|derivatives',
      titles: batch.map(word => `File:En-us-${word}.ogg`).join('|'),
    })
    const body = await (await get(`https://commons.wikimedia.org/w/api.php?${query}`, sleep)).json() as
      { query: { pages: { title: string; videoinfo?: Info[] }[] }; continue?: unknown }
    if (body.continue) throw new Error('Commons trả thiếu dữ liệu, cần chia danh sách từ nhỏ hơn')
    for (const word of batch) {
      const info = body.query.pages.find(page => page.title === `File:En-us-${word}.ogg`)?.videoinfo?.[0]
      if (!info) {
        problems.push(`${word}: Commons không có bản ghi`)
        continue
      }
      const license = info.extmetadata.LicenseShortName?.value ?? ''
      if (!LICENSE.test(license)) {
        problems.push(`${word}: giấy phép không nhận: ${license}`)
        continue
      }
      const mp3 = info.derivatives?.find(d => d.transcodekey === 'mp3')?.src
      const author = plain(info.extmetadata.Artist?.value)
      const licenseUrl = info.extmetadata.LicenseUrl?.value.replace(/^http:/, 'https:')
        || (license === 'Public domain' ? info.descriptionurl : '')
      if (!mp3 || !author || !licenseUrl.startsWith('https://')) {
        problems.push(`${word}: thiếu bản MP3, tác giả hoặc địa chỉ giấy phép`)
        continue
      }
      found.set(word, { mp3, credit: { word, author, license, licenseUrl, source: info.descriptionurl } })
    }
  }
  if (problems.length) throw new Error(problems.join('\n'))
  return found
}

const isMp3 = (data: Buffer) => data.toString('latin1', 0, 3) === 'ID3' || (data[0] === 0xff && (data[1]! & 0xe0) === 0xe0)

export async function fetchAudio(root: string, sleep: Sleep = ms => new Promise(done => setTimeout(done, ms))) {
  const cards = readDecks(root).flatMap(deck => deck.cards)
  const found = await lookUp([...new Set(cards.map(card => card.word))], sleep)
  const dir = join(root, 'public/audio')
  mkdirSync(dir, { recursive: true })
  // Ghi nguồn trước khi tải, để không file nào nằm đó mà thiếu ghi công.
  writeFileSync(join(dir, 'credits.json'), JSON.stringify([...found.values()].map(f => f.credit), null, 2) + '\n')
  let downloaded = 0
  for (const card of cards) {
    const file = join(dir, `${card.id}.mp3`)
    if (existsSync(file)) continue
    await sleep(500)
    const data = Buffer.from(await (await get(found.get(card.word)!.mp3, sleep)).arrayBuffer())
    if (data.length <= 1024 || !isMp3(data)) throw new Error(`${card.word}: file tải về không phải âm thanh MP3`)
    writeFileSync(`${file}.part`, data)
    renameSync(`${file}.part`, file)
    downloaded++
  }
  return { downloaded, skipped: cards.length - downloaded }
}

if (import.meta.main) {
  try {
    const { downloaded, skipped } = await fetchAudio(fileURLToPath(new URL('..', import.meta.url)))
    console.log(`Tải mới ${downloaded} file, bỏ qua ${skipped} file đã có.`)
  } catch (error) {
    console.error((error as Error).message)
    process.exitCode = 1
  }
}
