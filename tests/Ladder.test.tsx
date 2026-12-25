// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { App } from '../src/App.tsx'
import { review } from '../src/schedule.ts'
import type { SessionCard } from '../src/session.ts'
import * as store from '../src/store.ts'

vi.mock('../src/store.ts', { spy: true })

const DAY = 86_400_000
const others = [['meat', 'thịt'], ['egg', 'trứng'], ['milk', 'sữa']].map(([word, meaning]) => ({ word: word!, meaning: meaning! }))
// Đã qua giai đoạn học đầu, độ bền theo ý.
const card = (strengthDays: number | null, over: Partial<SessionCard> = {}): SessionCard => ({
  id: 'id-rice', word: 'rice', meaning: 'gạo', ipa: '/raɪs/', example: 'We eat rice.', word_class: 'danh từ',
  cloze_example: 'Farmers grow rice in wet fields.', isSample: true,
  progress: strengthDays === null ? null : { ...review(null, 'easy', new Date(Date.now() - 10 * DAY)), strengthDays },
  ...over,
})

async function open(cards: SessionCard[]) {
  vi.mocked(store.sessionCards).mockResolvedValue(cards)
  vi.mocked(store.choices).mockResolvedValue({ 'id-rice': others })
  history.replaceState(null, '', '/study/ladder')
  await act(async () => { render(<App />) })
  await waitFor(() => expect(screen.queryByText('Đang tải…')).toBeNull())
}
const click = (name: string | RegExp) => act(async () => { fireEvent.click(screen.getByRole('button', { name })) })
const page = () => document.querySelector('main')!
const saved = () => vi.mocked(store.saveReview).mock.calls
const rating = () => saved()[0]![3] // forgot

beforeEach(() => {
  Element.prototype.scrollIntoView = () => {}
  URL.createObjectURL = vi.fn(() => 'blob:sample')
  URL.revokeObjectURL = vi.fn()
  vi.stubGlobal('fetch', vi.fn(async () => new Response('mp3', { headers: { 'content-type': 'audio/mpeg' } })))
  vi.mocked(store.onLearnerChange).mockImplementation(cb => { cb({ id: 'u1', email: 'an@example.com' }); return () => {} })
  vi.mocked(store.saveReview).mockResolvedValue('saved')
})
afterEach(() => {
  cleanup()
  vi.resetAllMocks()
  vi.unstubAllGlobals()
})

test('thẻ mới: lật thẻ, có loại từ', async () => {
  await open([card(null)])
  expect(screen.getByRole('button', { name: 'Lật thẻ' })).toBeTruthy()
  expect(screen.getByText('(n)')).toBeTruthy()
})

test('bậc 1: nghe rồi chọn nghĩa, không lộ từ; chọn đúng thì lưu Khó và ở lại để xem đáp án', async () => {
  await open([card(1)])
  expect(screen.getByText('Nghe rồi chọn nghĩa đúng')).toBeTruthy()
  expect(page().textContent).not.toContain('rice')
  await click('gạo')
  expect(saved()).toHaveLength(1)
  expect(rating()).toBe(false)
  expect(page().textContent).toContain('Đúng rồi.')
  expect(page().textContent).toContain('rice')
  await click('Tiếp tục')
  expect(screen.getByRole('heading', { name: 'Xong buổi học' })).toBeTruthy()
  expect(page().textContent).toContain('Khó 1')
})

test('bậc 3: chọn từ vào câu; chọn sai thì Quên, bấm thêm không lưu thêm', async () => {
  await open([card(7)])
  expect(page().textContent).toContain('Farmers grow chỗ trống in wet fields.')
  expect(page().textContent).not.toContain('gạo')
  await click('egg')
  await click('rice')
  expect(saved()).toHaveLength(1)
  expect(rating()).toBe(true)
  expect(page().textContent).toContain('Chưa đúng.')
  expect(page().textContent).toContain('Farmers grow rice in wet fields.')
})

test('bậc 4: gõ từ còn thiếu trong câu; không có giọng đọc thì cho thấy nghĩa', async () => {
  await open([card(30, { isSample: false })])
  expect(page().textContent).toContain('Farmers grow chỗ trống in wet fields.')
  expect(page().textContent).toContain('gạo')
  fireEvent.change(screen.getByLabelText('Từ tiếng Anh'), { target: { value: 'Rice' } })
  await click('Trả lời')
  expect(rating()).toBe(false)
  expect(page().textContent).toContain('Đúng rồi:')
})

test('bậc 4, bộ mẫu: nghe được câu nhờ bản đọc sẵn, không cần giọng trình duyệt', async () => {
  await open([card(30)])
  expect(screen.getByRole('button', { name: 'Nghe câu' })).toBeTruthy()
  expect(page().textContent).not.toContain('gạo')
})

test('không tải được đáp án nhiễu: báo lỗi, không vào buổi học thiếu bài', async () => {
  vi.mocked(store.sessionCards).mockResolvedValue([card(1)])
  vi.mocked(store.choices).mockRejectedValue(new store.StoreError('Chưa kết nối được.'))
  history.replaceState(null, '', '/study/ladder')
  await act(async () => { render(<App />) })
  await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Chưa kết nối được.'))
})
