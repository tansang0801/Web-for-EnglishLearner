// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

type Call = { method: string; path: string; params: URLSearchParams; body: any }
let calls: Call[]
let store: typeof import('../src/store.ts')

const json = (body: unknown, status = 200) => new Response(status === 204 ? null : JSON.stringify(body), { status })

function serve(answer: (call: Call) => Response) {
  vi.stubGlobal('fetch', async (input: string | URL, init: RequestInit = {}) => {
    const url = new URL(input)
    const call = { method: init.method ?? 'GET', path: url.pathname, params: url.searchParams, body: init.body ? JSON.parse(String(init.body)) : null }
    calls.push(call)
    return answer(call)
  })
}

function saveSession(secondsLeft: number) {
  localStorage.setItem('sb-demo-auth-token', JSON.stringify({
    access_token: 'a', refresh_token: 'r', token_type: 'bearer', expires_in: 3600,
    expires_at: Math.round(Date.now() / 1000) + secondsLeft, user: { id: 'u1', email: 'an@example.com' },
  }))
}

beforeEach(async () => {
  calls = []
  localStorage.clear()
  history.replaceState(null, '', '/decks')
  vi.stubEnv('VITE_SUPABASE_URL', 'https://demo.supabase.co')
  vi.stubEnv('VITE_SUPABASE_KEY', 'sb_publishable_test')
  vi.resetModules()
  store = await import('../src/store.ts')
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

const deckRow = { id: 'd1', name: 'Từ ở lớp', description: '', owner_id: 'u1', enrollments: [{ deck_id: 'd1' }], cards: [{ count: 7 }] }
const after = { reviews: 3, dueAt: new Date('2026-12-24T01:00:00Z'), strengthDays: 2.5, fsrs: { s: 1 } }
const card = { word: 'cat', meaning: 'con mèo', ipa: '', example: '', word_class: '' }

test('getDeck: tải đủ 1.500 thẻ dù máy chủ chỉ trả 1.000 dòng mỗi lần', async () => {
  const rows = Array.from({ length: 1500 }, (_, i) => ({ id: `c${i}`, ...card, position: i, card_progress: i === 1 ? [{ strength_days: 8 }] : [] }))
  serve(({ path, params }) => {
    if (path.endsWith('/decks')) return json([deckRow])
    const from = Number(params.get('offset'))
    return json(rows.slice(from, from + Math.min(1000, Number(params.get('limit')))))
  })
  const result = await store.getDeck('d1')
  expect(result?.deck).toEqual({ id: 'd1', name: 'Từ ở lớp', description: '', isSample: false, enrolled: true, cardCount: 7 })
  expect(new Set(result?.cards.map(c => c.id)).size).toBe(1500)
  expect(result?.cards.slice(0, 2)).toEqual([{ id: 'c0', ...card, position: 0, level: 0 }, { id: 'c1', ...card, position: 1, level: 3 }])
  expect(calls.at(-1)!.params.get('select')!.split(',')).toContain('position')
})

test('getDeck: giới hạn thời gian tính riêng cho từng trang, và trang nào treo cũng báo mất mạng', async () => {
  const timers: AbortController[] = []
  vi.spyOn(AbortSignal, 'timeout').mockImplementation(() => { timers.push(new AbortController()); return timers.at(-1)!.signal })
  const rows = Array.from({ length: 1000 }, (_, i) => ({ id: `c${i}`, ...card, position: i, card_progress: [] }))
  const answers = [json([deckRow]), json(rows)]
  let requests = 0
  vi.stubGlobal('fetch', async () => {
    requests++
    timers.slice(0, -1).forEach(timer => timer.abort()) // hạn của các trang trước đã qua
    return answers.shift() ?? new Promise(() => {})
  })
  const result = store.getDeck('d1').catch(e => e)
  await vi.waitFor(() => expect(requests).toBe(3))
  expect(timers).toHaveLength(3)
  timers[2].abort()
  expect(await result).toMatchObject({ message: 'Chưa kết nối được. Kiểm tra mạng rồi thử lại.' })
})

test('getDeck: không có bộ từ hoặc mã trong URL không hợp lệ thì trả null', async () => {
  serve(() => json([]))
  expect(await store.getDeck('d1')).toBeNull()
  serve(() => json({ code: '22P02', message: 'invalid input syntax for type uuid', details: null, hint: null }, 400))
  expect(await store.getDeck('abc')).toBeNull()
})

test('saveReview: gửi số lượt ôn đang thấy, trả saved hoặc stale', async () => {
  serve(() => json(true))
  const before = { ...after, reviews: 2 }
  expect(await store.saveReview('c1', before, after, true, '2026-12-23')).toBe('saved')
  expect(calls[0].body).toEqual({
    p_card_id: 'c1', p_expected_reviews: 2, p_due_at: '2026-12-24T01:00:00.000Z',
    p_strength_days: 2.5, p_fsrs: { s: 1 }, p_forgot: true, p_day: '2026-12-23',
  })
  serve(() => json(false))
  expect(await store.saveReview('c1', null, after, false, '2026-12-23')).toBe('stale')
  expect(calls[1].body.p_expected_reviews).toBe(0)
})

test('saveReview: mạng lỗi thì ném StoreError', async () => {
  serve(() => { throw new TypeError('Failed to fetch') })
  const error = await store.saveReview('c1', null, after, false, '2026-12-23').catch(e => e)
  expect(error).toBeInstanceOf(store.StoreError)
  expect(error).toMatchObject({ code: 'unknown', message: 'Chưa kết nối được. Kiểm tra mạng rồi thử lại.', unexpected: false })
  expect(error.cause.message).toContain('Failed to fetch')
})

test.each([['đang gửi', 3600], ['đang làm mới phiên', -10]])('kết nối treo lúc %s: sau 15 giây thì báo mất mạng', async (_when, secondsLeft) => {
  saveSession(secondsLeft)
  const signals: (AbortSignal | null | undefined)[] = []
  vi.stubGlobal('fetch', (_url: string, init: RequestInit) => { signals.push(init.signal); return new Promise(() => {}) })
  for (const send of [
    () => store.saveReview('c1', null, after, false, '2026-12-23'), () => store.loadProgress('c1'),
    () => store.homeSummary('2026-12-23'), () => store.sessionCards('2026-12-23'), () => store.listDecks(), () => store.getDeck('d1'),
  ]) {
    const timer = new AbortController()
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(timer.signal)
    const result = send().catch(e => e)
    await new Promise(resolve => setTimeout(resolve, 20))
    expect(timeout).toHaveBeenLastCalledWith(15_000)
    if (secondsLeft > 0) expect(signals.at(-1)).toBe(timer.signal)
    timer.abort()
    expect(await result).toMatchObject({ message: 'Chưa kết nối được. Kiểm tra mạng rồi thử lại.', unexpected: false })
  }
})

test('lỗi lạ của máy chủ: giữ lỗi gốc trong cause và đánh dấu unexpected', async () => {
  serve(() => json({ code: 'XX000', message: 'boom', details: null, hint: null }, 500))
  await expect(store.listDecks()).rejects.toMatchObject({ code: 'unknown', unexpected: true, cause: { code: 'XX000', message: 'boom' } })
})

test('database chặn nội dung trống hoặc quá dài thì nói đúng như vậy', async () => {
  serve(() => json({ code: '23514', message: 'violates check constraint', details: null, hint: null }, 400))
  await expect(store.updateCard('c1', card)).rejects.toMatchObject({
    message: 'Nội dung bị trống hoặc quá dài. Sửa lại rồi lưu.', unexpected: false,
  })
})

test('lỗi do database báo thành câu tiếng Việt', async () => {
  const raised = (message: string, details: string | null) => json({ code: 'P0001', message, details, hint: null }, 400)
  serve(() => raised('limit_cards', '2999'))
  await expect(store.addCards('d1', [card], 1)).rejects.toMatchObject({
    code: 'limit_cards', message: 'Mỗi người có tối đa 3.000 thẻ tự tạo, bạn đang có 2.999.',
  })
  serve(() => raised('limit_decks', '50'))
  await expect(store.createDeck('Bộ', '')).rejects.toMatchObject({
    code: 'limit_decks', message: 'Mỗi người có tối đa 50 bộ riêng, bạn đang có 50.',
  })
  serve(() => raised('bad_day', null))
  await expect(store.saveReview('c1', null, after, false, '2020-01-01')).rejects.toMatchObject({
    code: 'bad_day', message: 'Ngày giờ trên thiết bị đang sai. Chỉnh lại rồi thử tiếp.',
  })
})

test('addCards: một lệnh insert, cắt khoảng trắng, thứ tự nối tiếp', async () => {
  serve(() => json(null, 201))
  await store.addCards('d1', [{ ...card, word: '  cat ' }, { ...card, word: 'dog', example: ' Hi. ' }], 7)
  expect(calls).toHaveLength(1)
  expect(calls[0].body).toEqual([
    { deck_id: 'd1', word: 'cat', meaning: 'con mèo', ipa: '', example: '', word_class: '', position: 7 },
    { deck_id: 'd1', word: 'dog', meaning: 'con mèo', ipa: '', example: 'Hi.', word_class: '', position: 8 },
  ])
})

test('sửa hoặc xóa mà không trúng dòng nào thì báo lỗi, không báo thành công', async () => {
  serve(() => json([]))
  for (const run of [
    () => store.updateDeck('d1', 'Bộ', ''), () => store.deleteDeck('d1'),
    () => store.updateCard('c1', card), () => store.deleteCard('c1'),
  ]) await expect(run()).rejects.toMatchObject({ code: 'unknown', message: expect.stringContaining('không còn') })
  serve(() => json([{ id: 'd1' }]))
  await store.updateDeck('d1', ' Bộ ', ' mô tả ')
  expect(calls.at(-1)?.body).toEqual({ name: 'Bộ', description: 'mô tả' })
})

test('createDeck: tạo được mà chọn học lỗi thì nói rõ là bộ đã có', async () => {
  serve(({ path }) => path.endsWith('/decks') ? json({ id: 'd9' }, 201) : json({ code: 'XX000', message: 'x' }, 500))
  await expect(store.createDeck('Bộ', '')).rejects.toMatchObject(
    { code: 'not_enrolled', message: expect.stringContaining('Đã tạo bộ từ nhưng chưa chọn học được') })
  serve(({ path }) => path.endsWith('/decks') ? json({ id: 'd9' }, 201) : json(null, 201))
  expect(await store.createDeck('Bộ', '')).toBe('d9')
  expect(calls.at(-1)).toMatchObject({ path: '/rest/v1/enrollments', body: { deck_id: 'd9' } })
})

test('sessionCards và homeSummary: đổi tên cột và ngày', async () => {
  serve(({ path }) => path.endsWith('card_progress') ? json([{ due_at: '2026-12-24T01:00:00+00:00' }]) : path.endsWith('daily_stats') ? json([{ day: '2026-12-21' }, { day: '2026-12-23' }]) : path.endsWith('session_cards')
    ? json([
      { id: 'c1', ...card, is_sample: true, progress: { reviews: 3, due_at: '2026-12-24T01:00:00+00:00', strength_days: 2.5, fsrs: { s: 1 } } },
      { id: 'c2', ...card, is_sample: false, progress: null },
    ])
    : json({ streak: 5, levels: [1, 0, 0, 0, 0], due: 1, fresh: 2, decks: [{ id: 'd1', name: 'Bộ', is_sample: true, waiting: 3 }] }))
  expect(await store.sessionCards('2026-12-23')).toEqual([
    { id: 'c1', ...card, isSample: true, progress: after },
    { id: 'c2', ...card, isSample: false, progress: null },
  ])
  expect(await store.homeSummary('2026-12-23')).toEqual({
    streak: 5, levels: [1, 0, 0, 0, 0], due: 1, fresh: 2, decks: [{ id: 'd1', name: 'Bộ', isSample: true, waiting: 3 }],
    studied: ['2026-12-21', '2026-12-23'], upcoming: [new Date('2026-12-24T01:00:00Z')],
  })
  expect(calls.find(c => c.path.endsWith('daily_stats'))!.params.getAll('day')).toEqual(['gte.2026-12-21', 'lte.2026-12-23'])
  // Hết ngày thứ 7 theo giờ trên thiết bị (Asia/Saigon).
  expect(calls.find(c => c.path.endsWith('card_progress'))!.params.getAll('due_at')[1]).toBe('lt.2026-12-29T17:00:00.000Z')
})

test('listDecks: phân biệt bộ mẫu và bộ đang học', async () => {
  serve(() => json([{ ...deckRow, id: 's1', owner_id: null, enrollments: [] }, deckRow]))
  expect(await store.listDecks()).toMatchObject([
    { id: 's1', isSample: true, enrolled: false, cardCount: 7 }, { id: 'd1', isSample: false, enrolled: true, cardCount: 7 },
  ])
})

test('loadProgress: đổi tên cột, chưa có tiến độ thì trả null', async () => {
  serve(() => json([{ reviews: 3, due_at: '2026-12-24T01:00:00+00:00', strength_days: 2.5, fsrs: { s: 1 } }]))
  expect(await store.loadProgress('c1')).toEqual(after)
  expect(calls[0].params.get('card_id')).toBe('eq.c1')
  serve(() => json([]))
  expect(await store.loadProgress('c1')).toBeNull()
})

test('setEnrolled(false): chỉ xóa dòng của đúng bộ từ', async () => {
  serve(() => json(null, 204))
  await store.setEnrolled('d1', false)
  expect(calls).toHaveLength(1)
  expect(calls[0]).toMatchObject({ method: 'DELETE', path: '/rest/v1/enrollments' })
  expect(calls[0].params.get('deck_id')).toBe('eq.d1')
})

test('countProgress: đọc số đếm của máy chủ', async () => {
  serve(() => new Response(null, { status: 200, headers: { 'content-range': '0-11/12' } }))
  expect(await store.countProgress('d1')).toBe(12)
  expect(calls[0].params.get('cards.deck_id')).toBe('eq.d1')
})

test('còn phiên thì báo người học; phiên bị thu hồi giữa chừng thì báo null', async () => {
  saveSession(3600)
  serve(({ path }) => path.includes('/auth/')
    ? json({ code: 'refresh_token_not_found', message: 'Invalid Refresh Token' }, 400)
    : json({ code: 'PGRST303', message: 'JWT expired' }, 401))
  const seen = vi.fn()
  const stop = store.onLearnerChange(seen)
  await vi.waitFor(() => expect(seen).toHaveBeenLastCalledWith({ id: 'u1', email: 'an@example.com' }))
  await expect(store.saveReview('c1', null, after, false, '2026-12-23')).rejects.toThrow('Phiên đăng nhập đã hết')
  expect(seen).toHaveBeenLastCalledWith(null)
  expect(localStorage.getItem('sb-demo-auth-token')).toBeNull()
  stop()
})

const ENDED = 'Phiên đăng nhập đã hết. Đăng nhập lại để tiếp tục.'
const refuse = ({ path }: Call) => path.includes('/auth/')
  ? json({ code: 'refresh_token_not_found', message: 'Invalid Refresh Token' }, 400)
  : json({ code: 'PGRST303', message: 'JWT expired' }, 401)
async function signedIn() {
  saveSession(3600)
  const seen = vi.fn()
  store.onLearnerChange(seen)
  await vi.waitFor(() => expect(seen).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'u1' })))
  return seen
}

test.each([['máy chủ từ chối', 3600], ['token vừa hết hạn', -10]])('hết phiên lúc lưu lượt ôn, %s: trang giới thiệu nói một lần', async (_when, secondsLeft) => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  serve(refuse)
  const seen = await signedIn()
  saveSession(secondsLeft)
  let told: Promise<string | null> | undefined
  seen.mockImplementation(learner => { if (!learner) told ??= store.signInProblem() }) // như trang giới thiệu: hỏi ngay khi hiện ra
  await expect(store.saveReview('c1', null, after, false, '2026-12-23')).rejects.toMatchObject({ code: 'signed_out' })
  expect(await told).toBe(`${ENDED} Lượt ôn vừa rồi có thể chưa lưu được.`)
  expect(await store.signInProblem()).toBeNull()
})

test('hết phiên lúc tải trang: không nhắc tới lượt ôn', async () => {
  serve(refuse)
  await signedIn()
  await expect(store.homeSummary('2026-12-23')).rejects.toMatchObject({ code: 'signed_out' })
  expect(await store.signInProblem()).toBe(ENDED)
})

const fresh = { access_token: 'b', refresh_token: 'r2', token_type: 'bearer', expires_in: 3600, user: { id: 'u1', email: 'an@example.com' } }
test.each([
  ['signOut', 3600], ['signOut', 60], ['signOut', -10],
  ['deleteAccount', 3600], ['deleteAccount', 60], ['deleteAccount', -10],
] as const)('%s khi token còn %i giây: trang giới thiệu không báo gì', async (leave, secondsLeft) => {
  serve(({ path }) => path === '/auth/v1/token' ? json(fresh) : json(null, 204))
  const seen = await signedIn()
  saveSession(secondsLeft)
  await store[leave]()
  expect(calls.some(c => c.path === '/auth/v1/token')).toBe(secondsLeft < 90)
  expect(seen).toHaveBeenLastCalledWith(null)
  expect(await store.signInProblem()).toBeNull()
})

test('tự đăng xuất rồi đăng nhập lại: mất phiên giữa chừng vẫn được giải thích', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  serve(() => json(null, 204))
  await signedIn()
  await store.signOut()
  serve(refuse)
  await signedIn()
  await expect(store.saveReview('c1', null, after, false, '2026-12-23')).rejects.toMatchObject({ code: 'signed_out' })
  expect(await store.signInProblem()).toContain(ENDED)
})

test('mất mạng lúc làm mới phiên thì không đăng xuất, trang giới thiệu nói rõ là do mạng', async () => {
  saveSession(-60)
  vi.useFakeTimers() // thư viện thử lại nhiều lần, cách nhau hàng giây
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  serve(({ path }) => {
    if (path.includes('/auth/')) throw new TypeError('Failed to fetch')
    return json({ code: '42501', message: 'permission denied' }, 401)
  })
  const review = store.saveReview('c1', null, after, false, '2026-12-23').catch(e => e.message)
  await vi.advanceTimersByTimeAsync(120_000)
  expect(await review).toBe('Chưa kết nối được. Kiểm tra mạng rồi thử lại.')
  expect(localStorage.getItem('sb-demo-auth-token')).not.toBeNull()
  const problem = store.signInProblem()
  await vi.advanceTimersByTimeAsync(120_000)
  expect(await problem).toBe('Chưa kết nối được. Kiểm tra mạng rồi thử lại.')
})

test('phiên lưu sẵn đã hết hạn và không làm mới được thì báo null', async () => {
  saveSession(-60)
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  serve(() => json({ code: 'refresh_token_not_found', message: 'Invalid Refresh Token' }, 400))
  const seen = vi.fn()
  store.onLearnerChange(seen)
  await vi.waitFor(() => expect(seen).toHaveBeenCalledWith(null))
})

test('signOut: ra được cả khi mất mạng', async () => {
  saveSession(3600)
  serve(() => { throw new TypeError('Failed to fetch') })
  await store.signOut()
  expect(localStorage.getItem('sb-demo-auth-token')).toBeNull()
})

test('deleteAccount: xóa xong thì xóa phiên; xóa lỗi thì giữ phiên', async () => {
  saveSession(3600)
  serve(({ path }) => path.endsWith('delete_account') ? json({ code: 'XX000', message: 'boom' }, 500) : json(null, 204))
  await expect(store.deleteAccount()).rejects.toBeInstanceOf(store.StoreError)
  expect(localStorage.getItem('sb-demo-auth-token')).not.toBeNull()
  serve(() => json(null, 204))
  await store.deleteAccount()
  expect(calls.filter(c => c.path === '/rest/v1/rpc/delete_account')).toHaveLength(2)
  expect(localStorage.getItem('sb-demo-auth-token')).toBeNull()
})

test('Google báo lỗi: báo một lần và dọn URL để lần sau đăng nhập được', async () => {
  history.replaceState(null, '', '/decks?x=1&error=access_denied&error_description=no#error=access_denied&error_description=no')
  serve(() => json({}, 500))
  expect(await store.signInProblem()).toBe('Chưa đăng nhập được. Bấm nút để thử lại.')
  expect(location.pathname + location.search + location.hash).toBe('/decks?x=1')
  expect(await store.signInProblem()).toBeNull()
})

test('không có lỗi trong URL thì không báo gì và URL giữ nguyên', async () => {
  history.replaceState(null, '', '/decks?x=1#y')
  serve(() => json({}, 500))
  expect(await store.signInProblem()).toBeNull()
  expect(location.search + location.hash).toBe('?x=1#y')
})

test('thiếu biến môi trường thì lỗi nêu tên biến', async () => {
  vi.stubEnv('VITE_SUPABASE_KEY', '')
  expect(() => store.onLearnerChange(() => {})).toThrow('VITE_SUPABASE_KEY')
  await expect(store.listDecks()).rejects.toThrow('VITE_SUPABASE_KEY')
})
