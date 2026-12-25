// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { App } from '../src/App.tsx'
import { narrationPath } from '../src/narration.ts'
import { type Progress, review } from '../src/schedule.ts'
import { localDay, type SessionCard } from '../src/session.ts'
import * as store from '../src/store.ts'

vi.mock('../src/store.ts', { spy: true })

const DAY = 86_400_000
const MEANINGS: Record<string, string> = { achieve: 'đạt được', tree: 'cái cây', dog: 'con chó' }
const fresh = (word: string, over: Partial<SessionCard> = {}): SessionCard =>
  ({ id: `id-${word}`, word, meaning: MEANINGS[word], ipa: '/ipa/', example: `Example with ${word}.`, word_class: '', cloze_example: '', isSample: true, progress: null, ...over })
// Đã ôn 10 ngày trước, đến hạn khoảng 2 ngày trước. Trả lời đúng thì hẹn nhiều ngày sau, Quên thì quay lại trong buổi.
const learned = (word: string, over: Partial<SessionCard> = {}) =>
  fresh(word, { progress: review(null, 'easy', new Date(Date.now() - 10 * DAY)), ...over })

async function open(mode: string, cards: SessionCard[] = []) {
  vi.mocked(store.sessionCards).mockResolvedValue(cards)
  history.replaceState(null, '', `/study/${mode}`)
  await act(async () => { render(<App />) })
  await waitFor(() => expect(screen.queryByText('Đang tải…')).toBeNull()) // màn hình học tải riêng
}

const button = (name: string | RegExp) => screen.getByRole('button', { name }) as HTMLButtonElement
const click = (name: string | RegExp) => act(async () => { fireEvent.click(button(name)) })
const input = () => screen.getByLabelText('Từ tiếng Anh') as HTMLInputElement
const type = (value: string) => fireEvent.change(input(), { target: { value } })
const answer = async (value: string) => { type(value); await click('Trả lời') }
const page = () => document.querySelector('main')!
const saves = () => vi.mocked(store.saveReview).mock.calls
const OFFLINE = new store.StoreError('Chưa kết nối được.')
const STALE = 'Thẻ này đã được ôn ở nơi khác, nên web lấy tiến độ mới và đi tiếp.'
const LOST = 'Lượt ôn vừa rồi có thể chưa lưu được. Nếu chưa, thẻ sẽ hiện lại ở buổi học sau.'
const SILENT = 'Chưa phát được âm thanh trên thiết bị này.'

function held<T>() {
  let done!: (value: T) => void
  let fail!: (reason: Error) => void
  const promise = new Promise<T>((resolve, reject) => { done = resolve; fail = reject })
  return { promise, done, fail }
}

// jsdom không có giọng đọc, và Audio của nó không phát được.
function stubVoices(...langs: string[]) {
  const target = new EventTarget()
  const synth = Object.assign(target, {
    voices: langs.map(lang => ({ lang })), getVoices: () => synth.voices, cancel: vi.fn(), speak: vi.fn(),
  }) as EventTarget & { voices: { lang: string }[]; getVoices(): { lang: string }[]; cancel: any; speak: any }
  vi.stubGlobal('speechSynthesis', synth)
  vi.stubGlobal('SpeechSynthesisUtterance', class { lang = ''; constructor(public text: string) {} })
  return synth
}
type Voice = { onstart(): void; onerror(event: { error: string }): void }
const voice = (synth: { speak: any }, call = 0): Voice => synth.speak.mock.calls[call][0]
const mp3 = () => new Response('mp3', { headers: { 'content-type': 'audio/mpeg' } })
const serveSample = (answer: () => Promise<Response>) => vi.stubGlobal('fetch', vi.fn(answer))
function stubAudio(play: () => Promise<void>) {
  const made: { src: string; pause: ReturnType<typeof vi.fn> }[] = []
  vi.stubGlobal('Audio', class { play = play; pause = vi.fn(); constructor(public src: string) { made.push(this) } })
  return made
}

const scrolled = vi.fn()
const alerted = vi.fn()

beforeEach(() => {
  // jsdom không có hai hàm này.
  Element.prototype.scrollIntoView = function (options) { scrolled(this.textContent, options) }
  URL.createObjectURL = vi.fn(() => 'blob:sample')
  URL.revokeObjectURL = vi.fn()
  serveSample(async () => mp3())
  vi.stubGlobal('alert', alerted)
  vi.mocked(store.onLearnerChange).mockImplementation(cb => { cb({ id: 'u1', email: 'an@example.com' }); return () => {} })
  vi.mocked(store.saveReview).mockResolvedValue('saved')
  vi.mocked(store.loadProgress).mockResolvedValue(null)
  vi.mocked(store.homeSummary).mockResolvedValue({ streak: 0, levels: [0, 0, 0, 0, 0], due: 0, fresh: 0, decks: [], studied: [], upcoming: [] }) // thoát buổi học về trang chính
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.resetAllMocks()
  vi.unstubAllGlobals()
})

test('đường dẫn có cách học lạ: trang không tìm thấy', async () => {
  await open('khac')
  expect(screen.getByRole('heading', { name: 'Không tìm thấy trang' })).toBeTruthy()
  expect(store.sessionCards).not.toHaveBeenCalled()
})

test('lật thẻ: nghĩa và ví dụ chỉ hiện sau khi lật, bấm Nhớ thì lưu rồi sang thẻ sau', async () => {
  const card = learned('achieve')
  await open('flip', [card, learned('dog')])
  expect(screen.getByText('1 / 2')).toBeTruthy()
  expect(screen.getByText('achieve').lang).toBe('en')
  expect(document.activeElement).toBe(button('Lật thẻ'))
  expect(page().textContent).not.toContain('đạt được')
  expect(page().textContent).not.toContain('Example')
  await click('Lật thẻ')
  expect(document.activeElement).toBe(screen.getByText('đạt được'))
  expect(screen.getByText('Example with achieve.').lang).toBe('en')
  expect(button(/^Nhớ/).textContent).toMatch(/^Nhớ \d+ (ngày|tháng)$/)
  await click(/^Nhớ/)
  expect(saves()).toHaveLength(1)
  const [id, before, after, forgot, day] = saves()[0]
  expect([id, before, after.reviews, forgot, day]).toEqual([card.id, card.progress, 2, false, localDay(new Date())])
  expect(screen.getByText('dog')).toBeTruthy()
  expect(screen.getByText('2 / 2')).toBeTruthy()
  expect(page().textContent).not.toContain('con chó')
  expect(document.activeElement).toBe(button('Lật thẻ'))
})

test('bấm hai lần liên tiếp: chỉ một lượt ôn, chỉ qua một thẻ', async () => {
  await open('flip', [learned('achieve'), learned('dog'), learned('tree')])
  await click('Lật thẻ')
  const good = button(/^Nhớ/)
  await act(async () => { fireEvent.click(good); fireEvent.click(good); fireEvent.click(button(/^Quên/)) })
  expect(saves()).toHaveLength(1)
  expect(saves()[0][3]).toBe(false)
  expect(screen.getByText('dog')).toBeTruthy()
})

test('lưu lỗi: ở lại thẻ, Thử lại gửi đúng kết quả cũ dù đã qua ngày khác', async () => {
  await open('flip', [learned('achieve'), learned('dog')])
  await click('Lật thẻ')
  vi.mocked(store.saveReview).mockRejectedValueOnce(OFFLINE)
  await click(/^Quên/)
  expect(screen.getByRole('alert').textContent).toContain('Chưa lưu được')
  expect(screen.getByText('achieve')).toBeTruthy()
  expect(button(/^Nhớ/).disabled).toBe(true)
  expect(document.activeElement).toBe(button('Thử lại'))
  vi.useFakeTimers({ now: Date.now() + DAY, toFake: ['Date'] })
  const retry = button('Thử lại')
  await act(async () => { fireEvent.click(retry); fireEvent.click(retry) })
  expect(saves()).toHaveLength(2)
  expect(saves()[1]).toEqual(saves()[0])
  expect(saves()[1][2]).toBe(saves()[0][2])
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.getByText('dog')).toBeTruthy()
})

test('lưu lỗi: Bỏ qua thẻ này thì sang thẻ sau, không tính là đã ôn', async () => {
  await open('flip', [learned('achieve'), learned('dog')])
  await click('Lật thẻ')
  vi.mocked(store.saveReview).mockRejectedValueOnce(OFFLINE)
  await click(/^Nhớ/)
  await click('Bỏ qua thẻ này')
  expect(saves()).toHaveLength(1)
  expect(screen.getByText('dog')).toBeTruthy()
  expect(screen.getByText('1 / 1')).toBeTruthy()
  await click('Lật thẻ')
  await click(/^Nhớ/)
  expect(screen.getByText('Bạn đã ôn 1 thẻ.')).toBeTruthy()
})

test('stale: báo và đi tiếp; thẻ còn lâu mới đến hạn thì rời buổi học', async () => {
  await open('flip', [learned('achieve'), learned('dog')])
  vi.mocked(store.saveReview).mockResolvedValueOnce('stale')
  vi.mocked(store.loadProgress).mockResolvedValue(review(null, 'easy', new Date()))
  await click('Lật thẻ')
  await click(/^Nhớ/)
  expect(store.loadProgress).toHaveBeenCalledExactlyOnceWith('id-achieve')
  expect(screen.getByText(STALE).getAttribute('role')).toBe('status')
  expect(screen.getByText('dog')).toBeTruthy()
  await click('Lật thẻ')
  await click(/^Nhớ/)
  expect(screen.queryByText(STALE)).toBeNull()
  expect(screen.getByRole('heading', { name: 'Xong buổi học' })).toBeTruthy()
})

test('stale do thiết bị khác ôn cùng lúc: trùng số lượt ôn nhưng khác ngày đến hạn thì lấy tiến độ đã lưu', async () => {
  const card = learned('achieve')
  const other = review(card.progress, 'again', new Date()) // cùng là lượt thứ hai, máy kia chọn Quên
  await open('flip', [card])
  vi.mocked(store.saveReview).mockResolvedValueOnce('stale')
  vi.mocked(store.loadProgress).mockResolvedValue(other)
  await click('Lật thẻ')
  await click(/^Dễ/)
  expect(saves()[0][2].reviews).toBe(other.reviews)
  expect(screen.getByText(STALE)).toBeTruthy()
  await click('Lật thẻ')
  await click(/^Dễ/)
  expect(saves()[1][1]).toBe(other)
})

test('stale: thẻ sắp đến hạn quay lại với tiến độ vừa tải', async () => {
  const newer: Progress = review(null, 'again', new Date())
  await open('flip', [learned('achieve')])
  vi.mocked(store.saveReview).mockResolvedValueOnce('stale')
  vi.mocked(store.loadProgress).mockResolvedValue(newer)
  await click('Lật thẻ')
  await click(/^Nhớ/)
  expect(screen.getByText('achieve')).toBeTruthy()
  expect(page().textContent).not.toContain('đạt được')
  await click('Lật thẻ')
  await click(/^Dễ/)
  expect(saves()[1][1]).toBe(newer)
})

test('stale mà thẻ đã bị xóa: bỏ khỏi buổi học, không báo là ôn ở nơi khác', async () => {
  await open('flip', [learned('achieve')])
  vi.mocked(store.saveReview).mockResolvedValueOnce('stale')
  await click('Lật thẻ')
  await click(/^Quên/)
  expect(screen.queryByText(STALE)).toBeNull()
  expect(screen.getByText(/Thẻ này không còn nữa/)).toBeTruthy()
  expect(screen.getByText('Bạn đã ôn 0 thẻ.')).toBeTruthy()
})

test('stale mà không tải được tiến độ: ở lại thẻ, thử lại được', async () => {
  await open('flip', [learned('achieve'), learned('dog')])
  vi.mocked(store.saveReview).mockResolvedValue('stale')
  vi.mocked(store.loadProgress).mockRejectedValueOnce(OFFLINE).mockResolvedValueOnce(review(null, 'easy', new Date()))
  await click('Lật thẻ')
  await click(/^Nhớ/)
  expect(screen.getByRole('alert').textContent).toContain('Chưa lưu được')
  expect(screen.getByText('achieve')).toBeTruthy()
  await click('Thử lại')
  expect(saves()[1]).toEqual(saves()[0])
  expect(screen.getByText('dog')).toBeTruthy()
})

test('gõ từ: trước khi trả lời không lộ từ, ví dụ hay nút nghe', async () => {
  await open('type', [learned('achieve')])
  expect(screen.getByText('đạt được')).toBeTruthy()
  expect(page().innerHTML).not.toMatch(/achieve|Example|ipa/)
  expect(screen.queryByRole('button', { name: 'Nghe' })).toBeNull()
  expect(screen.getByRole('img', { name: 'Bắt đầu bằng a, 7 chữ cái' }).textContent).toBe('a _ _ _ _ _ _')
  expect(document.activeElement).toBe(input())
  const attributes = Object.fromEntries([...input().attributes].map(a => [a.name, a.value]))
  expect(attributes).toMatchObject({ lang: 'en', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false' })
})

test('gõ từ: gợi ý của cụm từ chỉ đếm chữ cái', async () => {
  await open('type', [learned('tree', { word: "don't give-up" })])
  expect(screen.getByRole('img', { name: 'Bắt đầu bằng d, 10 chữ cái' })).toBeTruthy()
})

test('gõ đúng: lưu Nhớ ngay, Tiếp tục chỉ bấm được khi đã lưu xong', async () => {
  const saving = held<'saved'>()
  vi.mocked(store.saveReview).mockReturnValueOnce(saving.promise)
  await open('type', [learned('achieve'), learned('dog')])
  await answer(' Achieve ')
  expect(saves()).toHaveLength(1)
  expect(saves()[0][3]).toBe(false)
  expect(saves()[0][2].dueAt.getTime()).toBeGreaterThan(Date.now() + DAY)
  expect(screen.getByText(/Đúng rồi/).closest('[role=status]')).not.toBeNull()
  expect(screen.getByText('Example with achieve.')).toBeTruthy()
  expect(button('Nghe')).toBeTruthy()
  expect(button('Tiếp tục').disabled).toBe(true)
  await act(async () => saving.done('saved'))
  expect(button('Tiếp tục').disabled).toBe(false)
  expect(document.activeElement).toBe(button('Tiếp tục'))
  const next = button('Tiếp tục')
  await act(async () => { fireEvent.click(next); fireEvent.click(next) })
  expect(screen.getByText('con chó')).toBeTruthy()
  expect(input().value).toBe('')
  expect(document.activeElement).toBe(input())
})

test('gõ sai: lưu Quên, hiện từ đã gõ và từ đúng, thẻ quay lại cuối buổi', async () => {
  await open('type', [learned('achieve'), learned('dog')])
  type('acheive')
  const form = input().form!
  await act(async () => { fireEvent.submit(form); fireEvent.submit(form) })
  expect(saves()).toHaveLength(1)
  expect(saves()[0][3]).toBe(true)
  expect(page().textContent).toContain('Sai. Bạn gõ: acheive')
  expect(page().textContent).toContain('Đúng: achieve')
  await click('Tiếp tục')
  expect(screen.getByText('2 / 3')).toBeTruthy()
  await answer('dog')
  await click('Tiếp tục')
  expect(screen.getByText('đạt được')).toBeTruthy()
  await answer('achieve')
  await click('Tiếp tục')
  expect(screen.getByText('Bạn đã ôn 2 thẻ.')).toBeTruthy() // ba lượt ôn, hai thẻ
  const counts = screen.getByRole('list', { name: 'Số lượt ôn theo mức nhớ' })
  expect([...counts.children].map(li => li.textContent)).toEqual(['Quên 1', 'Khó 0', 'Nhớ 2', 'Dễ 0'])
})

test('Không nhớ: lưu Quên; để trống mà bấm Trả lời thì không chấm', async () => {
  await open('type', [learned('achieve')])
  await answer('  ')
  expect(saves()).toHaveLength(0)
  await click('Không nhớ')
  expect(saves()[0][3]).toBe(true)
  expect(page().textContent).toContain('Bạn gõ: ')
  expect(page().textContent).not.toContain('Sai.')
  expect(page().textContent).toContain('Đúng: achieve')
})

test('gõ từ, stale: báo ngay ở kết quả, qua thẻ sau thì hết báo', async () => {
  vi.mocked(store.saveReview).mockResolvedValueOnce('stale')
  vi.mocked(store.loadProgress).mockResolvedValue(review(null, 'easy', new Date()))
  await open('type', [learned('achieve'), learned('dog')])
  await answer('achieve')
  expect(screen.getByText(STALE)).toBeTruthy()
  await click('Tiếp tục')
  expect(screen.queryByText(STALE)).toBeNull()
  expect(screen.getByText('con chó')).toBeTruthy()
})

test('bộ gõ tiếng Việt đang bật: nhắc, không chấm, gõ lại được', async () => {
  await open('type', [learned('tree')])
  await answer('trê')
  const first = screen.getByRole('alert')
  await answer('trê')
  expect(screen.getByRole('alert')).not.toBe(first) // phần tử mới thì trình đọc màn hình mới đọc lại
  expect(screen.getByRole('alert').textContent).toContain('Có vẻ bộ gõ tiếng Việt đang bật')
  expect(saves()).toHaveLength(0)
  expect(document.activeElement).toBe(input())
  await answer('tree')
  expect(screen.queryByRole('alert')).toBeNull()
  expect(saves()).toHaveLength(1)
})

test('gõ từ, thẻ mới: lật thẻ trước, quay lại thì gõ', async () => {
  await open('type', [fresh('dog')])
  expect(screen.queryByLabelText('Từ tiếng Anh')).toBeNull()
  await click('Lật thẻ')
  await click(/^Nhớ/)
  expect(saves()[0][1]).toBeNull()
  expect(input()).toBeTruthy()
  expect(page().innerHTML).not.toContain('dog')
})

test('qua nửa đêm: lượt ôn sau ghi vào ngày mới', async () => {
  await open('flip', [learned('achieve'), learned('dog')])
  vi.useFakeTimers({ now: new Date(2026, 11, 23, 23, 59), toFake: ['Date'] })
  await click('Lật thẻ')
  await click(/^Nhớ/)
  vi.setSystemTime(new Date(2026, 11, 24, 0, 1))
  await click('Lật thẻ')
  await click(/^Nhớ/)
  expect(saves().map(call => call[4])).toEqual(['2026-12-23', '2026-12-24'])
})

test('học xong mà không tải được cây: vẫn hiện kết quả, không báo lỗi', async () => {
  vi.mocked(store.homeSummary).mockRejectedValue(OFFLINE)
  await open('flip', [learned('achieve')])
  await click('Lật thẻ')
  await click(/^Nhớ/)
  expect(screen.getByText('Bạn đã ôn 1 thẻ.')).toBeTruthy()
  expect(screen.queryByRole('alert')).toBeNull()
})

test('hết thẻ và không có thẻ nào', async () => {
  await open('flip', [learned('achieve')])
  expect(screen.getByRole('link', { name: 'Thoát buổi học' }).getAttribute('href')).toBe('/')
  await click('Lật thẻ')
  await click(/^Nhớ/)
  expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Xong buổi học' }))
  expect(screen.getByText('Bạn đã ôn 1 thẻ.')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Về trang chính' }).getAttribute('href')).toBe('/')
  cleanup()
  await open('flip', [])
  expect(screen.getByRole('heading', { name: 'Hiện không còn thẻ nào cần học.' })).toBeTruthy()
  expect(screen.getByText('Mỗi ngày học tối đa 10 thẻ mới, chia đều cho các bộ đang học.')).toBeTruthy()
  expect(page().textContent).toContain('Thẻ đã học sẽ quay lại khi đến hạn.')
  expect(page().querySelector('a')!.getAttribute('href')).toBe('/decks')
})

test('nghe bộ mẫu: phát file, bấm lại thì dừng bản cũ và không chen giọng trình duyệt', async () => {
  const synth = stubVoices('en-US')
  let abort!: (reason: Error) => void
  const plays = [new Promise<void>((_, reject) => { abort = reject }), Promise.resolve()]
  const made = stubAudio(() => plays.shift()!)
  await open('flip', [learned('achieve')])
  expect(fetch).toHaveBeenCalledExactlyOnceWith('/audio/id-achieve.mp3', expect.anything())
  expect(made).toHaveLength(0) // không tự phát
  fireEvent.click(button('Nghe'))
  expect(made).toHaveLength(1) // phát ngay trong lần bấm, không chờ gì: iPhone chặn tiếng phát muộn
  await click('Nghe')
  expect(made.map(a => a.src)).toEqual(['blob:sample', 'blob:sample'])
  expect(made[0].pause).toHaveBeenCalled()
  await act(async () => abort(new Error('AbortError')))
  expect(synth.speak).not.toHaveBeenCalled()
  expect(screen.queryByRole('alert')).toBeNull()
})

test.each([
  ['không có file, máy chủ trả trang HTML', async () => new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } })],
  ['máy chủ báo lỗi', async () => new Response('', { status: 500, headers: { 'content-type': 'audio/mpeg' } })],
  ['mất mạng', () => Promise.reject(new TypeError('Failed to fetch'))],
])('nghe bộ mẫu, %s: giọng trình duyệt đọc ngay trong lần bấm', async (_why, answer) => {
  serveSample(answer)
  const made = stubAudio(() => Promise.resolve())
  const synth = stubVoices('en-US')
  await open('flip', [learned('achieve')])
  fireEvent.click(button('Nghe'))
  expect(synth.speak).toHaveBeenCalledTimes(1)
  expect(voice(synth)).toMatchObject({ text: 'achieve', lang: 'en-US' })
  expect(made).toHaveLength(0)
  expect(URL.createObjectURL).not.toHaveBeenCalled()
})

test('nghe bộ mẫu lúc file còn đang tải: phát thẳng từ đường dẫn ngay trong lần bấm', async () => {
  const loading = held<Response>()
  serveSample(() => loading.promise)
  const made = stubAudio(() => Promise.resolve())
  await open('flip', [learned('achieve')])
  fireEvent.click(button('Nghe'))
  expect(made[0].src).toBe('/audio/id-achieve.mp3')
  await act(async () => loading.done(mp3()))
  await click('Nghe')
  expect(made[1].src).toBe('blob:sample')
})

test('file phát âm mẫu tải từ lúc thẻ gõ từ hiện ra, và được giải phóng khi thẻ đi', async () => {
  const late = held<Response>()
  await open('type', [learned('achieve'), learned('dog')])
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(screen.queryByRole('button', { name: 'Nghe' })).toBeNull()
  await answer('achieve')
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(URL.revokeObjectURL).not.toHaveBeenCalled()
  serveSample(() => late.promise)
  await click('Tiếp tục')
  expect(URL.revokeObjectURL).toHaveBeenCalledExactlyOnceWith('blob:sample')
  cleanup()
  await act(async () => late.done(mp3()))
  expect(URL.createObjectURL).toHaveBeenCalledTimes(1) // tải xong sau khi thẻ đã đi thì không giữ lại
})

test('nghe: không cách nào bắt đầu phát thì sau vài giây báo, không im lặng', async () => {
  const synth = stubVoices('en-US')
  const made = stubAudio(() => new Promise(() => {}))
  await open('flip', [learned('achieve')])
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  await click('Nghe')
  await act(async () => { await vi.advanceTimersByTimeAsync(4000) })
  expect(made[0].pause).toHaveBeenCalled() // không để hai tiếng chồng nhau nếu file phát muộn
  expect(synth.speak).toHaveBeenCalledTimes(1)
  expect(screen.queryByRole('alert')).toBeNull()
  await act(async () => { await vi.advanceTimersByTimeAsync(4000) })
  expect(screen.getByRole('alert').textContent).toBe(SILENT)
})

test('nghe: giọng đã bắt đầu đọc thì không báo dù đọc lâu; đang đọc mà hỏng thì báo', async () => {
  const synth = stubVoices('en-US')
  await open('flip', [learned('achieve', { isSample: false })])
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  await click('Nghe')
  voice(synth).onstart()
  await act(async () => { await vi.advanceTimersByTimeAsync(20_000) })
  expect(screen.queryByRole('alert')).toBeNull()
  await act(async () => voice(synth).onerror({ error: 'synthesis-failed' }))
  expect(screen.getByRole('alert').textContent).toBe(SILENT)
})

test('nghe: bấm lại hoặc qua thẻ khác là chủ động dừng, không phải lỗi', async () => {
  const synth = stubVoices('en-US')
  await open('flip', [learned('achieve', { isSample: false }), learned('dog', { isSample: false })])
  await click('Lật thẻ')
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  await click('Nghe')
  await act(async () => { await vi.advanceTimersByTimeAsync(3000) })
  await click('Nghe')
  voice(synth, 1).onstart()
  synth.cancel.mockClear()
  await act(async () => { await vi.advanceTimersByTimeAsync(3000) }) // quá hạn của lần bấm đầu
  expect(synth.cancel).not.toHaveBeenCalled()
  await act(async () => voice(synth).onerror({ error: 'canceled' }))
  expect(screen.queryByRole('alert')).toBeNull()
  await click('Nghe')
  await click(/^Nhớ/)
  await act(async () => { await vi.advanceTimersByTimeAsync(10_000) })
  expect(screen.getByText('dog')).toBeTruthy()
  expect(screen.queryByRole('alert')).toBeNull()
})

test('nghe bộ mẫu: file lỗi thì dùng giọng trình duyệt, không có giọng thì báo', async () => {
  stubAudio(() => Promise.reject(new Error('NotSupportedError')))
  const synth = stubVoices('vi-VN', 'en_GB')
  await open('flip', [learned('achieve')])
  await click('Nghe')
  expect(synth.speak.mock.calls[0][0]).toMatchObject({ text: 'achieve', lang: 'en-GB' })
  vi.stubGlobal('speechSynthesis', undefined)
  await click('Nghe')
  expect(screen.getByRole('alert').textContent).toContain('Chưa phát được')
})

test('nghe bộ riêng: ẩn nút tới khi trình duyệt tải xong giọng tiếng Anh', async () => {
  const made = stubAudio(() => Promise.resolve())
  const synth = stubVoices('vi-VN')
  await open('flip', [learned('dog', { isSample: false })])
  expect(screen.queryByRole('button', { name: 'Nghe' })).toBeNull()
  synth.voices = [{ lang: 'en-AU' }, { lang: 'en-US' }]
  act(() => { synth.dispatchEvent(new Event('voiceschanged')) })
  await click('Nghe')
  expect(synth.speak.mock.calls[0][0]).toMatchObject({ text: 'dog', lang: 'en-US' })
  expect(made).toHaveLength(0)
})

const DAVID = { name: 'Microsoft David - English (United States)', lang: 'en-US' }
const GOOGLE = { name: 'Google US English', lang: 'en-US' }
const ARIA = { name: 'Microsoft Aria Online (Natural) - English (United States)', lang: 'en-US' }
const SAMANTHA = { name: 'Samantha', lang: 'en-US' }
test.each([
  ['Natural trước Google', [DAVID, GOOGLE, ARIA], ARIA],
  ['Google trước Samantha', [DAVID, SAMANTHA, GOOGLE], GOOGLE],
  ['Samantha trên máy Apple', [DAVID, SAMANTHA], SAMANTHA],
  ['không có giọng hay hơn thì để trình duyệt chọn', [DAVID], undefined],
])('chọn giọng đọc: %s', async (_case, voices, chosen) => {
  const synth = stubVoices()
  synth.voices = voices
  await open('flip', [learned('dog', { isSample: false })])
  await click('Nghe')
  expect(synth.speak.mock.calls[0][0].voice).toBe(chosen)
})

test.each([
  ['bộ mẫu phát bản đọc sẵn, không cần giọng trình duyệt', true],
  ['bộ riêng đọc bằng giọng trình duyệt', false],
])('nghe câu: %s', async (_case, isSample) => {
  const made = stubAudio(() => Promise.resolve())
  const synth = stubVoices(...(isSample ? [] : ['en-US']))
  // Đã ôn nhiều lần nên lên mức 4 trở lên: bài nghe câu (chép chính tả).
  const strong = review(null, 'easy', new Date(Date.now() - 100 * DAY))
  vi.mocked(store.choices).mockResolvedValue({})
  await open('ladder', [fresh('dog', { isSample, example: 'My dog is small.', progress: { ...strong, strengthDays: 30 } })])
  await click('Nghe câu')
  if (isSample) {
    expect(fetch).toHaveBeenCalledWith(narrationPath('My dog is small.'), expect.anything())
    expect(made[0].src).toBe('blob:sample')
    expect(synth.speak).not.toHaveBeenCalled()
  } else {
    expect(fetch).not.toHaveBeenCalled()
    expect(synth.speak.mock.calls[0][0]).toMatchObject({ text: 'My dog is small.' })
  }
})

test('nghe: qua thẻ khác thì dừng, giọng thay thế đến muộn cũng không đọc', async () => {
  const synth = stubVoices('en-US')
  const loading = held<void>()
  const made = stubAudio(() => loading.promise)
  await open('flip', [learned('achieve'), learned('dog')])
  await click('Lật thẻ')
  await click('Nghe')
  synth.cancel.mockClear()
  await click(/^Nhớ/)
  expect(screen.getByText('dog')).toBeTruthy()
  expect(made[0].pause).toHaveBeenCalled()
  expect(synth.cancel).toHaveBeenCalled()
  await act(async () => loading.fail(new Error('NotSupportedError')))
  expect(synth.speak).not.toHaveBeenCalled()
})

test('thoát lúc đang lưu rồi lưu lỗi: báo một lần', async () => {
  const saving = held<'saved'>()
  await open('flip', [learned('achieve')])
  vi.mocked(store.saveReview).mockReturnValueOnce(saving.promise)
  await click('Lật thẻ')
  await click(/^Nhớ/)
  await act(async () => { fireEvent.click(screen.getByRole('link', { name: 'Thoát buổi học' })) })
  expect(alerted).not.toHaveBeenCalled()
  await act(async () => saving.fail(OFFLINE))
  expect(alerted).toHaveBeenCalledExactlyOnceWith(LOST)
})

test('hết phiên lúc đang lưu: trang giới thiệu sẽ nói, không bật thêm hộp thoại', async () => {
  const saving = held<'saved'>()
  await open('flip', [learned('achieve')])
  vi.mocked(store.saveReview).mockReturnValueOnce(saving.promise)
  await click('Lật thẻ')
  await click(/^Nhớ/)
  await act(async () => { fireEvent.click(screen.getByRole('link', { name: 'Thoát buổi học' })) })
  await act(async () => saving.fail(new store.StoreError('Phiên đăng nhập đã hết.', { code: 'signed_out' })))
  expect(alerted).not.toHaveBeenCalled()
})

test('mở lại tab: màn hình hết thẻ tải lại, lỗi thì báo; đang học thì không tải lại', async () => {
  await open('flip', [])
  const back = () => act(async () => { document.dispatchEvent(new Event('visibilitychange')) })
  vi.mocked(store.sessionCards).mockRejectedValueOnce(OFFLINE)
  await back()
  expect(screen.getByRole('alert').textContent).toContain('Chưa kết nối được.')
  expect(screen.getByRole('heading', { name: 'Hiện không còn thẻ nào cần học.' })).toBeTruthy()
  vi.mocked(store.sessionCards).mockResolvedValue([learned('achieve')])
  await back()
  expect(screen.getByText('achieve')).toBeTruthy()
  expect(store.sessionCards).toHaveBeenCalledTimes(3)
  await back()
  expect(store.sessionCards).toHaveBeenCalledTimes(3)
})

test.each(['saved', 'stale'] as const)('thoát lúc đang lưu rồi nhận %s: không báo gì', async result => {
  const saving = held<'saved' | 'stale'>()
  await open('flip', [learned('achieve')])
  vi.mocked(store.saveReview).mockReturnValueOnce(saving.promise)
  vi.mocked(store.loadProgress).mockRejectedValue(OFFLINE)
  await click('Lật thẻ')
  await click(/^Nhớ/)
  await act(async () => { fireEvent.click(screen.getByRole('link', { name: 'Thoát buổi học' })) })
  await act(async () => saving.done(result))
  expect(alerted).not.toHaveBeenCalled()
})

test('StrictMode chạy effect hai lần: còn ở lại thì báo lỗi trên trang, không bật hộp thoại', async () => {
  vi.mocked(store.sessionCards).mockResolvedValue([learned('achieve')])
  history.replaceState(null, '', '/study/flip')
  await act(async () => { render(<StrictMode><App /></StrictMode>) })
  await waitFor(() => expect(screen.queryByText('Đang tải…')).toBeNull())
  vi.mocked(store.saveReview).mockRejectedValueOnce(OFFLINE)
  await click('Lật thẻ')
  await click(/^Nhớ/)
  expect(screen.getByRole('alert').textContent).toContain('Chưa lưu được')
  expect(alerted).not.toHaveBeenCalled()
})

test('đồng hồ sai ngày: Thử lại tính lại theo giờ mới, vẫn giữ mức nhớ', async () => {
  await open('flip', [learned('achieve')])
  vi.mocked(store.saveReview).mockRejectedValueOnce(new store.StoreError('Ngày giờ trên thiết bị đang sai.', { code: 'bad_day' }))
  await click('Lật thẻ')
  await click(/^Quên/)
  const now = Date.now() + 3 * DAY
  vi.useFakeTimers({ now, toFake: ['Date'] })
  await click('Thử lại')
  expect(saves()).toHaveLength(2)
  expect(saves()[1][4]).toBe(localDay(new Date(now)))
  expect(saves()[1][3]).toBe(true)
  expect(saves()[1][2].dueAt.getTime()).toBeGreaterThan(now)
})

test('mất câu trả lời rồi thử lại: nhận ra lượt ôn của chính mình, không báo là ôn ở nơi khác', async () => {
  await open('flip', [learned('achieve'), learned('dog')])
  vi.mocked(store.saveReview).mockRejectedValueOnce(OFFLINE).mockResolvedValueOnce('stale')
  vi.mocked(store.loadProgress).mockImplementation(async () => ({ ...saves()[0][2], dueAt: new Date(saves()[0][2].dueAt) }))
  await click('Lật thẻ')
  await click(/^Nhớ/)
  await click('Thử lại')
  expect(screen.getByText('dog')).toBeTruthy()
  expect(screen.queryByText(STALE)).toBeNull()
  expect(screen.getByText('2 / 2')).toBeTruthy()
})

test('gõ từ, lưu lỗi: Tiếp tục vẫn khóa tới khi Thử lại xong', async () => {
  await open('type', [learned('achieve'), learned('dog')])
  vi.mocked(store.saveReview).mockRejectedValueOnce(OFFLINE)
  await answer('achieve')
  expect(button('Tiếp tục').disabled).toBe(true)
  await click('Thử lại')
  expect(saves()[1]).toEqual(saves()[0])
  expect(button('Tiếp tục').disabled).toBe(false)
  await click('Tiếp tục')
  expect(screen.getByText('con chó')).toBeTruthy()
})

test('mỗi thẻ mới: phần cần đọc nằm trong màn hình, đang thấy rồi thì không kéo trang', async () => {
  await open('type', [learned('achieve'), fresh('dog')])
  expect(scrolled).toHaveBeenLastCalledWith('đạt được', { block: 'nearest' })
  await answer('achieve')
  expect(scrolled).toHaveBeenCalledTimes(1)
  await click('Tiếp tục')
  expect(scrolled).toHaveBeenLastCalledWith('dog', { block: 'nearest' })
})

const press = (key: string, target: Element = document.body) => act(async () => { fireEvent.keyDown(target, { key }) })

test('phím tắt: Space lật, 1 tới 4 chọn mức nhớ; chưa lật thì số không làm gì', async () => {
  await open('flip', [learned('tree'), learned('dog')])
  await press('3')
  expect(saves()).toHaveLength(0)
  await press(' ')
  expect(screen.getByText('cái cây')).toBeTruthy()
  await press('3')
  expect(saves()).toHaveLength(1)
  expect(saves()[0][0]).toBe('id-tree')
  expect(screen.getByText('dog')).toBeTruthy()
})

test('phím tắt: để nút tự xử lý Space, bỏ qua tổ hợp phím và lúc đang lưu', async () => {
  vi.mocked(store.saveReview).mockReturnValue(new Promise(() => {}))
  await open('flip', [learned('tree')])
  await press(' ', button('Lật thẻ'))
  expect(screen.queryByText('cái cây')).toBeNull()
  await press(' ')
  await act(async () => { fireEvent.keyDown(document.body, { key: '1', ctrlKey: true }) })
  expect(saves()).toHaveLength(0)
  await press('1')
  await press('4')
  expect(saves()).toHaveLength(1)
})
