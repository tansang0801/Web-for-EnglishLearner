import { createClient, isAuthRetryableFetchError, type SupabaseClient } from '@supabase/supabase-js'
import type { NewCard } from './importList.ts'
import type { Progress } from './schedule.ts'
import { type Choice, masteryLevel, type SessionCard, weekOf } from './session.ts'

export type Learner = { id: string; email: string }
export type Deck = { id: string; name: string; description: string; isSample: boolean; enrolled: boolean; cardCount: number }
export type Card = NewCard & { id: string; position: number; level: number } // level: độ thuộc, 0 là chưa học
export type HomeSummary = {
  streak: number; levels: number[]; due: number; fresh: number
  decks: { id: string; name: string; isSample: boolean; waiting: number }[]
  studied: string[] // những ngày đã học trong tuần này
  upcoming: Date[] // giờ đến hạn của các thẻ sắp tới trong 7 ngày kể từ đầu hôm nay, xếp theo giờ
}

type ErrorCode = 'limit_decks' | 'limit_cards' | 'bad_day' | 'not_enrolled' | 'signed_out' | 'unknown'

export class StoreError extends Error {
  code: ErrorCode
  unexpected: boolean // lỗi cần người viết web xem, khác với mất mạng hay chạm giới hạn
  constructor(message: string, { code = 'unknown', cause, unexpected = false }:
    { code?: ErrorCode; cause?: unknown; unexpected?: boolean } = {}) {
    super(message, { cause })
    this.code = code
    this.unexpected = unexpected
  }
}

const OFFLINE = 'Chưa kết nối được. Kiểm tra mạng rồi thử lại.'
const ENDED = 'Phiên đăng nhập đã hết. Đăng nhập lại để tiếp tục.'
const PAGE = 1000 // Supabase trả tối đa 1.000 dòng mỗi lần.

let client: SupabaseClient | undefined

// Tạo khi dùng lần đầu, không phải lúc import, để lỗi thiếu biến hiện được trên trang.
function connect(): SupabaseClient {
  if (client) return client
  const { VITE_SUPABASE_URL: url, VITE_SUPABASE_KEY: key } = import.meta.env
  if (!url || !key) {
    throw new StoreError(`Thiếu biến môi trường ${url ? 'VITE_SUPABASE_KEY' : 'VITE_SUPABASE_URL'}. Thêm vào file .env.local rồi chạy lại web.`)
  }
  return client = createClient(url, key, { auth: { flowType: 'pkce' } })
}

type Failure = { message: string; code?: string; details?: string | null }

async function toStoreError(cause: Failure, status: number): Promise<StoreError> {
  const { message, code, details } = cause
  if (message === 'limit_decks') {
    return new StoreError(`Mỗi người có tối đa 50 bộ riêng, bạn đang có ${details}.`, { code: message, cause })
  }
  if (message === 'limit_cards') {
    const total = Number(details).toLocaleString('vi-VN')
    return new StoreError(`Mỗi người có tối đa 3.000 thẻ tự tạo, bạn đang có ${total}.`, { code: message, cause })
  }
  if (message === 'bad_day') {
    return new StoreError('Ngày giờ trên thiết bị đang sai. Chỉnh lại rồi thử tiếp.', { code: message, cause })
  }
  if (status === 0) return new StoreError(OFFLINE, { cause })
  if (status === 401) return sessionError(cause)
  // Bộ từ hoặc thẻ vừa bị xóa ở nơi khác: 42501 do quyền truy cập, 23503 do khóa ngoại.
  if (code === '42501' || code === '23503') return new StoreError('Bộ từ hoặc thẻ này không còn nữa.', { cause })
  if (code === '23514') return new StoreError('Nội dung bị trống hoặc quá dài. Sửa lại rồi lưu.', { cause })
  return new StoreError('Máy chủ đang gặp lỗi. Đợi một lát rồi thử lại.', { cause, unexpected: true })
}

// Máy chủ không nhận phiên hiện tại. Chỉ đăng xuất khi chắc chắn không làm mới được, không phải vì mất mạng.
async function sessionError(cause: Failure): Promise<StoreError> {
  const { auth } = connect()
  const { error } = await auth.refreshSession()
  if (!error) return new StoreError('Phiên đăng nhập vừa được làm mới. Bấm thử lại.', { cause })
  if (isAuthRetryableFetchError(error)) return new StoreError(OFFLINE, { cause: error })
  await auth.signOut({ scope: 'local' })
  return new StoreError(ENDED, { code: 'signed_out', cause: error })
}

async function run<T>(request: PromiseLike<{ data: T; error: Failure | null; status: number }>): Promise<T> {
  const { data, error, status } = await request
  if (error) throw await toStoreError(error, status)
  return data
}

// Kết nối treo thì sau 15 giây coi như mất mạng, kể cả khi đang chờ làm mới phiên. Chỉ dùng cho lệnh gửi lại được.
function orTimeout<T>(send: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const signal = AbortSignal.timeout(15_000)
  return Promise.race([send(signal), new Promise<never>((_resolve, reject) => {
    signal.addEventListener('abort', () => reject(new StoreError(OFFLINE, { cause: signal.reason })))
  })])
}

// Dòng đã bị xóa hoặc không thuộc về người học thì lệnh ghi trúng 0 dòng mà không báo lỗi.
async function mustChange(request: Parameters<typeof run<unknown[] | null>>[0], what: string): Promise<void> {
  if (!(await run(request))?.length) throw new StoreError(`${what} này không còn nữa hoặc bạn không sửa được.`)
}

const trimDeck = (name: string, description: string) => ({ name: name.trim(), description: description.trim() })
const trimCard = ({ word, meaning, ipa, example, word_class }: NewCard): NewCard =>
  ({ word: word.trim(), meaning: meaning.trim(), ipa: ipa.trim(), example: example.trim(), word_class: word_class.trim() })

const toProgress = (row: any): Progress | null =>
  row && { reviews: row.reviews, dueAt: new Date(row.due_at), strengthDays: row.strength_days, fsrs: row.fsrs }

const DECK_COLUMNS = 'id, name, description, owner_id, enrollments(deck_id), cards(count)'
const toDeck = (row: any): Deck => ({
  id: row.id, name: row.name, description: row.description,
  isSample: row.owner_id === null, enrolled: row.enrollments.length > 0, cardCount: row.cards[0].count,
})

// Đăng nhập

let signedIn = false // người học đang dùng web
let leaving = false // đang tự đăng xuất: phiên mất lúc này không cần giải thích
let saving = 0 // số lượt ôn đang gửi
let ended: string | null = null // phiên mất giữa chừng: câu để trang giới thiệu nói một lần

export function onLearnerChange(cb: (learner: Learner | null) => void): () => void {
  const { data } = connect().auth.onAuthStateChange((_event, session) => {
    if (session) ended = null
    else if (signedIn && !leaving) ended = saving ? `${ENDED} Lượt ôn vừa rồi có thể chưa lưu được.` : ENDED
    signedIn = !!session
    cb(session && { id: session.user.id, email: session.user.email ?? '' })
  })
  return () => data.subscription.unsubscribe()
}

// Còn tham số cũ trong URL thì lần đăng nhập sau quay về cũng bị coi là lỗi.
function cleanUrl(): string {
  const url = new URL(location.href)
  for (const name of ['code', 'error', 'error_code', 'error_description']) url.searchParams.delete(name)
  if (new URLSearchParams(url.hash.slice(1)).has('error')) url.hash = ''
  return url.href
}

// Vì sao trang giới thiệu đang hiện, nếu là do lỗi: hết phiên giữa chừng, Google báo lỗi hay người học bấm hủy,
// hoặc còn phiên nhưng mất mạng nên chưa làm mới được. Hết phiên và lỗi trong URL chỉ báo một lần.
export async function signInProblem(): Promise<string | null> {
  const lost = ended
  ended = null
  if (lost) return lost
  const { auth } = connect()
  const { error: failed } = await auth.initialize()
  const clean = cleanUrl()
  if (failed && clean !== location.href) {
    history.replaceState(history.state, '', clean)
    return 'Chưa đăng nhập được. Bấm nút để thử lại.'
  }
  const { error } = await auth.getSession()
  return isAuthRetryableFetchError(error) ? OFFLINE : null
}

export async function signIn(): Promise<void> {
  const { error } = await connect().auth.signInWithOAuth({ provider: 'google', options: { redirectTo: cleanUrl() } })
  if (error) throw new StoreError('Chưa mở được trang đăng nhập Google. Thử lại.', { cause: error })
}

// Chỉ thiết bị này. Phiên trên máy bị xóa trước khi gọi mạng, nên mất mạng vẫn đăng xuất được.
export async function signOut(): Promise<void> {
  // Cờ riêng, vì token sắp hết hạn thì thư viện làm mới trước khi đăng xuất và báo có phiên trở lại.
  leaving = true
  try {
    await connect().auth.signOut({ scope: 'local' })
  } finally {
    leaving = false
  }
}

export async function deleteAccount(): Promise<void> {
  await run(connect().rpc('delete_account'))
  await signOut()
}

// Học

export async function homeSummary(day: string): Promise<HomeSummary> {
  const end = new Date(`${day}T00:00`) // 0 giờ trên thiết bị
  end.setDate(end.getDate() + 7)
  const [{ decks, ...rest }, days, upcoming] = await orTimeout(signal => Promise.all([
    run(connect().rpc('home_summary', { p_day: day }).abortSignal(signal)),
    run(connect().from('daily_stats').select('day').gte('day', weekOf(day)[0]).lte('day', day).abortSignal(signal)),
    // shortcut: tối đa 1.000 thẻ (giới hạn mỗi lần của Supabase), đếm bằng SQL nếu có người cần ôn hơn thế trong một tuần
    run(connect().from('card_progress').select('due_at, cards!inner(decks!inner(enrollments!inner(deck_id)))')
      .gt('due_at', new Date().toISOString()).lt('due_at', end.toISOString()).order('due_at').abortSignal(signal)),
  ]))
  return {
    ...rest,
    decks: decks.map(({ is_sample, ...deck }: any) => ({ ...deck, isSample: is_sample })),
    studied: days!.map(row => row.day),
    upcoming: upcoming!.map(row => new Date(row.due_at)),
  }
}

export async function sessionCards(day: string): Promise<SessionCard[]> {
  const rows: any[] = await orTimeout(signal => run(connect().rpc('session_cards', { p_day: day }).abortSignal(signal)))
  return rows.map(({ is_sample, progress, ...card }) => ({ ...card, isSample: is_sample, progress: toProgress(progress) }))
}

// Đáp án nhiễu cho bài chọn: mỗi thẻ vài thẻ khác cùng bộ.
export async function choices(cardIds: string[]): Promise<Record<string, Choice[]>> {
  return await orTimeout(signal => run(connect().rpc('choices', { p_ids: cardIds }).abortSignal(signal))) as Record<string, Choice[]>
}

export async function saveReview(
  cardId: string, before: Progress | null, after: Progress, forgot: boolean, day: string,
): Promise<'saved' | 'stale'> {
  const saved = await orTimeout(async signal => {
    saving++
    try {
      return await run(connect().rpc('save_review', {
        p_card_id: cardId, p_expected_reviews: before?.reviews ?? 0, p_due_at: after.dueAt.toISOString(),
        p_strength_days: after.strengthDays, p_fsrs: after.fsrs, p_forgot: forgot, p_day: day,
      }).abortSignal(signal))
    } finally {
      saving--
    }
  })
  return saved ? 'saved' : 'stale'
}

export async function loadProgress(cardId: string): Promise<Progress | null> {
  return toProgress(await orTimeout(signal => run(connect().from('card_progress')
    .select('reviews, due_at, strength_days, fsrs').eq('card_id', cardId).abortSignal(signal).maybeSingle())))
}

// Bộ từ

export async function listDecks(): Promise<Deck[]> {
  const rows = await orTimeout(signal => run(connect().from('decks').select(DECK_COLUMNS)
    .order('created_at').order('id').abortSignal(signal)))
  return rows!.map(toDeck)
}

export async function getDeck(id: string): Promise<{ deck: Deck; cards: Card[] } | null> {
  const db = connect()
  const row = await orTimeout(async signal => {
    const { data, error, status } = await db.from('decks').select(DECK_COLUMNS).eq('id', id).abortSignal(signal).maybeSingle()
    if (error && error.code !== '22P02') throw await toStoreError(error, status) // 22P02: mã trong URL không phải uuid
    return data
  })
  if (!row) return null
  const cards: Card[] = []
  for (;;) {
    // Giới hạn thời gian tính cho từng trang, để mạng chậm vẫn tải hết được bộ lớn.
    const page = (await orTimeout(signal => run(db.from('cards').select('id, word, meaning, ipa, example, word_class, position, card_progress(strength_days)').eq('deck_id', id)
      .order('position').order('id').range(cards.length, cards.length + PAGE - 1).abortSignal(signal))))!
    cards.push(...page.map(({ card_progress: [progress], ...card }) => ({ ...card, level: progress ? masteryLevel(progress.strength_days) : 0 })))
    if (page.length < PAGE) return { deck: toDeck(row), cards }
  }
}

export async function createDeck(name: string, description: string): Promise<string> {
  const { id } = (await run(connect().from('decks').insert(trimDeck(name, description)).select('id').single()))!
  try {
    await setEnrolled(id, true)
  } catch (cause) {
    throw new StoreError('Đã tạo bộ từ nhưng chưa chọn học được. Mở bộ từ trong danh sách để chọn học.', { code: 'not_enrolled', cause })
  }
  return id
}

export async function updateDeck(id: string, name: string, description: string): Promise<void> {
  await mustChange(connect().from('decks').update(trimDeck(name, description)).eq('id', id).select('id'), 'Bộ từ')
}

export async function deleteDeck(id: string): Promise<void> {
  await mustChange(connect().from('decks').delete().eq('id', id).select('id'), 'Bộ từ')
}

export async function countProgress(deckId: string): Promise<number> {
  const { count, error, status } = await connect().from('card_progress')
    .select('card_id, cards!inner(deck_id)', { count: 'exact', head: true }).eq('cards.deck_id', deckId)
  // Không đoán là 0: số này hiện trong câu xác nhận xóa.
  if (error || count === null) throw await toStoreError(error ?? { message: 'máy chủ không trả số đếm' }, status)
  return count
}

export async function addCards(deckId: string, cards: NewCard[], firstPosition: number): Promise<void> {
  await run(connect().from('cards').insert(
    cards.map((card, i) => ({ deck_id: deckId, ...trimCard(card), position: firstPosition + i }))))
}

export async function updateCard(id: string, card: NewCard): Promise<void> {
  await mustChange(connect().from('cards').update(trimCard(card)).eq('id', id).select('id'), 'Thẻ')
}

export async function deleteCard(id: string): Promise<void> {
  await mustChange(connect().from('cards').delete().eq('id', id).select('id'), 'Thẻ')
}

export async function setEnrolled(deckId: string, enrolled: boolean): Promise<void> {
  const table = connect().from('enrollments')
  await run(enrolled
    ? table.upsert({ deck_id: deckId }, { onConflict: 'learner_id,deck_id', ignoreDuplicates: true })
    : table.delete().eq('deck_id', deckId))
}
