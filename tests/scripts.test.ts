import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, expect, test, vi } from 'vitest'
import { backup } from '../scripts/backup.ts'
import { fetchAudio } from '../scripts/fetch-audio.ts'
import { loadSamples } from '../scripts/load-samples.ts'
import { checkAudio, readDecks } from '../scripts/samples.ts'
import { as, createDb } from './db.ts'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const DECK = 'dddddddd-0000-4000-8000-000000000000'
const ONE = '11111111-0000-4000-8000-000000000000'
const TWO = '22222222-0000-4000-8000-000000000000'
const OLD = '33333333-0000-4000-8000-000000000000'
const MP3 = Buffer.concat([Buffer.from('ID3'), Buffer.alloc(2000)])

const roots: string[] = []
afterEach(() => {
  vi.unstubAllGlobals()
  roots.splice(0).forEach(r => rmSync(r, { recursive: true, force: true }))
})

function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'scripts-'))
  roots.push(root)
  mkdirSync(join(root, 'samples'))
  writeFileSync(join(root, 'samples/decks.json'), JSON.stringify([{ id: DECK, name: 'Bộ', description: 'Mô tả', file: 'a.tsv' }]))
  writeFileSync(join(root, 'samples/a.tsv'), `id\tword\tmeaning\tipa\texample\tword_class\tcloze_example\n${ONE}\tcat\tcon mèo\t\t\n${TWO}\tdog\tcon chó\t\t\n`)
  return root
}

// fetch-audio

type Info = { license?: string; licenseUrl?: string; author?: string; mp3?: string }
function commons(infos: Record<string, Info>, media: (url: string) => Response = () => new Response(MP3)) {
  const requested: string[] = []
  vi.stubGlobal('fetch', async (input: string, init: RequestInit) => {
    requested.push(input)
    expect(init.redirect).toBe('error')
    expect(new Headers(init.headers).get('user-agent')).toBe('vocab-audio-fetch/1.0')
    const url = new URL(input)
    if (url.pathname !== '/w/api.php') return media(input)
    expect(url.searchParams.get('prop')).toBe('videoinfo')
    const pages = url.searchParams.get('titles')!.split('|').map(title => {
      const word = title.slice('File:En-us-'.length, -'.ogg'.length)
      const info = infos[word]
      if (!info) return { title, missing: true }
      const { license = 'CC BY-SA 3.0', licenseUrl, author = 'An', mp3 = `https://upload.wikimedia.org/${word}.mp3` } = info
      return { title, videoinfo: [{
        descriptionurl: `https://commons.wikimedia.org/wiki/${title}`,
        extmetadata: {
          LicenseShortName: { value: license }, Artist: { value: author },
          ...(licenseUrl && { LicenseUrl: { value: licenseUrl } }),
        },
        derivatives: [{ transcodekey: 'mp3', src: mp3 }],
      }] }
    })
    return Response.json({ query: { pages } })
  })
  return { requested, downloads: () => requested.filter(u => !u.includes('/w/api.php')) }
}
const noWait = async () => {}
const cc = { licenseUrl: 'http://creativecommons.org/licenses/by-sa/3.0/' }
const audioDir = (root: string) => existsSync(join(root, 'public/audio')) ? readdirSync(join(root, 'public/audio')).sort() : []
const credits = (root: string) => readFileSync(join(root, 'public/audio/credits.json'), 'utf8')

test('fetchAudio: tải theo id thẻ, ghi nguồn đủ 5 trường, chạy lại không tải thêm', async () => {
  const root = fixture()
  const net = commons({
    cat: { ...cc, author: '<a href="//x">An &amp; Bình</a>\n  assumed' },
    dog: { license: 'Public domain' },
  })
  expect(await fetchAudio(root, noWait)).toEqual({ downloaded: 2, skipped: 0 })
  expect(audioDir(root)).toEqual([`${ONE}.mp3`, `${TWO}.mp3`, 'credits.json'])
  expect(JSON.parse(credits(root))).toEqual([
    { word: 'cat', author: 'An & Bình assumed', license: 'CC BY-SA 3.0',
      licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/', source: 'https://commons.wikimedia.org/wiki/File:En-us-cat.ogg' },
    { word: 'dog', author: 'An', license: 'Public domain',
      licenseUrl: 'https://commons.wikimedia.org/wiki/File:En-us-dog.ogg', source: 'https://commons.wikimedia.org/wiki/File:En-us-dog.ogg' },
  ])
  expect(() => checkAudio(root, readDecks(root))).not.toThrow()

  const first = credits(root)
  expect(await fetchAudio(root, noWait)).toEqual({ downloaded: 0, skipped: 2 })
  expect(net.downloads()).toHaveLength(2)
  expect(credits(root)).toBe(first)
})

test.each([
  ['giấy phép không nhận', { ...cc, license: 'CC BY-NC 3.0' }, /dog.*CC BY-NC 3\.0/],
  ['không có trên Commons', undefined, /dog.*không có/],
  ['thiếu địa chỉ giấy phép', {}, /dog.*thiếu/],
  ['thiếu tác giả', { ...cc, author: '<span></span>' }, /dog.*thiếu/],
])('fetchAudio: %s thì dừng, chưa tải file nào', async (_, dog, message) => {
  const root = fixture()
  const net = commons({ cat: cc, ...(dog && { dog }) })
  await expect(fetchAudio(root, noWait)).rejects.toThrow(message)
  expect(net.downloads()).toEqual([])
  expect(audioDir(root)).toEqual([])
})

test.each(['http://upload.wikimedia.org/a.mp3', 'https://upload.wikimedia.org.evil.example/a.mp3'])(
  'fetchAudio: không gọi địa chỉ %s', async mp3 => {
    const net = commons({ cat: { ...cc, mp3 }, dog: cc })
    await expect(fetchAudio(fixture(), noWait)).rejects.toThrow('Wikimedia')
    expect(net.requested).not.toContain(mp3)
  })

test('fetchAudio: gặp 429 thì đợi đúng Retry-After rồi thử lại', async () => {
  let limited = true
  commons({ cat: cc, dog: cc }, () => {
    if (!limited) return new Response(MP3)
    limited = false
    return new Response('', { status: 429, headers: { 'retry-after': '7' } })
  })
  const waits: number[] = []
  expect(await fetchAudio(fixture(), async ms => { waits.push(ms) })).toEqual({ downloaded: 2, skipped: 0 })
  expect(waits).toContain(7000)
})

test.each([
  ['không phải MP3', () => new Response('<html>' + 'x'.repeat(2000))],
  ['quá nhỏ', () => new Response('ID3')],
  ['máy chủ lỗi', () => new Response('', { status: 500 })],
])('fetchAudio: file tải về %s thì không để lại file', async (_, media) => {
  const root = fixture()
  commons({ cat: cc, dog: cc }, media)
  await expect(fetchAudio(root, noWait)).rejects.toThrow()
  expect(audioDir(root).filter(f => f !== 'credits.json')).toEqual([])
})

const setWords = (root: string, ...words: [string, string][]) =>
  writeFileSync(join(root, 'samples/a.tsv'), `id\tword\tmeaning\tipa\texample\tword_class\tcloze_example\n${words.map(([id, word]) => `${id}\t${word}\tnghĩa\t\t\n`).join('')}`)

test('fetchAudio: đổi từ mà giữ id thì dừng trước khi ghi, khuyên cấp id mới', async () => {
  const root = fixture()
  const net = commons({ cat: cc, dog: cc, car: cc })
  await fetchAudio(root, noWait)
  const before = [audioDir(root), credits(root), net.requested.length]
  setWords(root, [ONE, 'car'], [TWO, 'dog'])
  await expect(fetchAudio(root, noWait)).rejects.toThrow(/car.*id mới/)
  expect([audioDir(root), credits(root), net.requested.length]).toEqual(before)
})

test('fetchAudio: đứt giữa lần chạy đầu thì chạy lại được', async () => {
  const root = fixture()
  let calls = 0
  commons({ cat: cc, dog: cc }, () => ++calls === 2 ? new Response('', { status: 500 }) : new Response(MP3))
  await expect(fetchAudio(root, noWait)).rejects.toThrow('500')
  expect(await fetchAudio(root, noWait)).toEqual({ downloaded: 1, skipped: 1 })
})

test('fetchAudio: thẻ bị bỏ khỏi file vẫn còn dòng ghi nguồn, vì bản ghi âm vẫn được đăng', async () => {
  const root = fixture()
  commons({ cat: cc, dog: cc })
  await fetchAudio(root, noWait)
  const first = credits(root)
  setWords(root, [TWO, 'dog'])
  await fetchAudio(root, noWait)
  expect(credits(root)).toBe(first)
})

// load-samples

const ENV = { VITE_SUPABASE_URL: 'https://demo.supabase.co', SUPABASE_SECRET_KEY: 'sb_secret_test' }
type Row = Record<string, unknown> & { id: string }

/** Supabase giả: upsert gộp theo id, đọc thẻ theo bộ hoặc theo id, mỗi lần trả tối đa `max` dòng. */
function supabase(max = 1000, fails: (method: string, url: URL) => boolean = () => false) {
  const tables: Record<string, Map<string, Row>> = { decks: new Map(), cards: new Map() }
  const posts: { table: string; rows: Row[] }[] = []
  const methods = new Set<string>()
  vi.stubGlobal('fetch', async (input: string | URL, init: RequestInit = {}) => {
    const url = new URL(input)
    const table = url.pathname.split('/').at(-1)!
    methods.add(init.method ?? 'GET')
    expect(new Headers(init.headers).get('apikey')).toBe(ENV.SUPABASE_SECRET_KEY)
    if (fails(init.method ?? 'GET', url)) return Response.json({ message: 'permission denied' }, { status: 403 })
    if (init.method === 'POST') {
      expect(new Headers(init.headers).get('prefer')).toContain('resolution=merge-duplicates')
      const rows: Row[] = JSON.parse(String(init.body))
      posts.push({ table, rows })
      for (const row of rows) tables[table]!.set(row.id, { ...tables[table]!.get(row.id), ...row })
      return new Response(null, { status: 201 })
    }
    const deck = url.searchParams.get('deck_id')?.replace('eq.', '')
    const ids = url.searchParams.get('id')?.replace(/^in\.\(|\)$/g, '').split(',')
    const from = Number(url.searchParams.get('offset') ?? 0)
    const rows = [...tables.cards!.values()].filter(r => ids ? ids.includes(r.id) : r.deck_id === deck)
      .sort((a, b) => a.id.localeCompare(b.id))
    const columns = url.searchParams.get('select')!.split(',')
    return Response.json(rows.slice(from, from + Math.min(max, Number(url.searchParams.get('limit') ?? max)))
      .map(row => Object.fromEntries(columns.map(column => [column, row[column]]))))
  })
  return { tables, posts, methods }
}

async function ready() {
  const root = fixture()
  commons({ cat: cc, dog: cc })
  await fetchAudio(root, noWait)
  return root
}

test('loadSamples: nạp bộ mẫu theo thứ tự dòng, chạy lần hai không đổi gì', async () => {
  const root = await ready()
  const db = supabase()
  expect(await loadSamples(root, ENV)).toEqual([])
  expect([...db.tables.decks!.values()]).toEqual([{ id: DECK, owner_id: null, name: 'Bộ', description: 'Mô tả' }])
  expect([...db.tables.cards!.values()]).toEqual([
    { id: ONE, deck_id: DECK, word: 'cat', meaning: 'con mèo', ipa: '', example: '', word_class: '', cloze_example: '', position: 0 },
    { id: TWO, deck_id: DECK, word: 'dog', meaning: 'con chó', ipa: '', example: '', word_class: '', cloze_example: '', position: 1 },
  ])
  const first = structuredClone(db.tables)
  await loadSamples(root, ENV)
  expect(db.tables).toEqual(first)
  expect([...db.methods].sort()).toEqual(['GET', 'POST'])
})

test('loadSamples: kể tên thẻ có trong database mà không có trong file, không xóa', async () => {
  const root = await ready()
  const db = supabase(1) // máy chủ trả ít hơn số xin: vẫn phải đọc hết
  db.tables.cards!.set(OLD, { id: OLD, deck_id: DECK, word: 'old' })
  expect(await loadSamples(root, ENV)).toEqual([{ id: OLD, word: 'old' }])
  expect(db.tables.cards!.has(OLD)).toBe(true)
  expect(db.methods.has('DELETE')).toBe(false)
})

test.each(['VITE_SUPABASE_URL', 'SUPABASE_SECRET_KEY'])('loadSamples: thiếu %s thì dừng, nêu tên biến', async name => {
  const db = supabase()
  const failure = await loadSamples(ROOT, { ...ENV, [name]: '' }).catch((e: Error) => e.message)
  expect(failure).toContain(name)
  expect(failure).not.toContain(ENV.SUPABASE_SECRET_KEY)
  expect(db.methods.size).toBe(0)
})

test('loadSamples: file mẫu chưa đủ âm thanh thì không gửi gì', async () => {
  const db = supabase()
  await expect(loadSamples(fixture(), ENV)).rejects.toThrow('credits.json')
  expect(db.methods.size).toBe(0)
})

test('loadSamples: đổi từ dưới cùng id thì không ghi gì, nêu cả hai từ; sửa hoa thường thì vẫn nạp', async () => {
  const root = await ready()
  const db = supabase()
  db.tables.cards!.set(ONE, { id: ONE, deck_id: DECK, word: 'car' })
  await expect(loadSamples(root, ENV)).rejects.toThrow(/"car".*"cat".*id mới/)
  expect(db.posts).toEqual([])
  db.tables.cards!.set(ONE, { id: ONE, deck_id: DECK, word: ' Cat' })
  await loadSamples(root, ENV)
  expect(db.tables.cards!.get(ONE)!.word).toBe('cat')
})

test.each([
  ['đọc thẻ đã có', (method: string, url: URL) => method === 'GET' && url.searchParams.has('id'), /chưa ghi gì/, []],
  ['nạp bộ từ', (method: string, url: URL) => method === 'POST' && url.pathname.endsWith('/decks'), /^Nạp bộ từ bị lỗi/, []],
  ['nạp thẻ', (method: string, url: URL) => method === 'POST' && url.pathname.endsWith('/cards'), /^Nạp thẻ bị lỗi/, ['decks']],
  ['liệt kê thẻ thừa', (method: string, url: URL) => method === 'GET' && url.searchParams.has('deck_id'), /^Đã nạp xong.*thẻ thừa/, ['decks', 'cards']],
])('loadSamples: lỗi ở bước %s thì nói rõ bước đó', async (_, fails, message, written) => {
  const root = await ready()
  const db = supabase(1000, fails)
  const failure = await loadSamples(root, ENV).then(() => '', (e: Error) => e.message)
  expect(failure).toMatch(message)
  expect(failure).toContain('permission denied')
  expect(db.posts.map(p => p.table)).toEqual(written)
})

test('dữ liệu gửi đi cho bộ mẫu thật vào được database bằng quyền service_role, hai lần vẫn 1.050 thẻ', async () => {
  const sent = supabase()
  await loadSamples(ROOT, ENV)
  const db = await createDb(false)
  const upsert = (table: string, rows: Row[]) => {
    const columns = Object.keys(rows[0]!)
    return db.query(
      `insert into ${table} (${columns}) select ${columns} from json_populate_recordset(null::${table}, $1)
       on conflict (id) do update set ${columns.map(c => `${c} = excluded.${c}`)}`, [JSON.stringify(rows)])
  }
  for (let run = 0; run < 2; run++) {
    await as(db, null, async () => { for (const { table, rows } of sent.posts) await upsert(table, rows) }, 'service_role')
  }
  const total = await db.query(`select count(*)::int as cards, count(distinct position)::int as positions,
    (select count(*)::int from decks where owner_id is null) as sample_decks from cards`)
  expect(total.rows).toEqual([{ cards: 1050, positions: 100, sample_decks: 11 }])
  await db.close()
}, 60_000)

// backup

// Giả lệnh ngoài: supabase ghi file tạm rồi thành công hoặc hỏng, docker info trả theo docker.
function dumping(ok: boolean, docker = true) {
  const root = mkdtempSync(join(tmpdir(), 'backup-'))
  roots.push(root)
  const commands: string[] = []
  const run = (command: string, cwd: string) => {
    commands.push(command)
    if (command === 'docker info') return docker
    writeFileSync(join(cwd, command.split(' -f ')[1]!), ok ? 'mới' : '')
    return ok
  }
  return { root, run, commands, files: () => readdirSync(join(root, 'backups')) }
}

test('backup: ghi phần dữ liệu của database trên mạng ra file mang ngày giờ máy, không đè bản cũ', () => {
  vi.useFakeTimers({ now: new Date('2026-12-23T18:00:00Z') }) // 01:00 ngày 24 giờ Việt Nam
  const { root, run, commands, files } = dumping(true)
  expect(backup(root, run)).toBe('backups/2026-12-24-010000.sql')
  expect(commands).toHaveLength(1)
  vi.advanceTimersByTime(1000)
  backup(root, run)
  vi.useRealTimers()
  expect(files()).toEqual(['2026-12-24-010000.sql', '2026-12-24-010001.sql'])
  expect(commands[0]).toContain('supabase db dump --remote --data-only --schema public,auth ')
  expect(commands[0]).toContain('auth.sessions,auth.refresh_tokens')
})

test.each([
  ['Docker đang chạy', true, /^Chưa sao lưu được(?!.*Docker Desktop chưa chạy)/],
  ['Docker không chạy', false, /Docker Desktop chưa chạy/],
])('backup: lệnh hỏng khi %s thì không để lại file dở và giữ bản cũ', (_, docker, message) => {
  const { root, run, files } = dumping(false, docker)
  mkdirSync(join(root, 'backups'))
  writeFileSync(join(root, 'backups/2026-12-24-010000.sql'), 'cũ')
  expect(() => backup(root, run)).toThrow(message)
  expect(files()).toEqual(['2026-12-24-010000.sql'])
  expect(readFileSync(join(root, 'backups/2026-12-24-010000.sql'), 'utf8')).toBe('cũ')
})
