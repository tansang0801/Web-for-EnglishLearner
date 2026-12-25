// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { App } from '../src/App.tsx'
import { narrationPath } from '../src/narration.ts'
import { PASSAGES, plainText } from '../src/reading.ts'
import * as store from '../src/store.ts'

vi.mock('../src/store.ts', { spy: true })

const passage = PASSAGES[0]!
const card: store.Card = { id: 'c1', word: 'early', meaning: 'sớm', ipa: '/ˈɜrli/', example: '', word_class: 'tính từ', position: 0, level: 0 }
const deck: store.Deck = { id: passage.deckId, name: 'Giao tiếp cơ bản', description: '', isSample: true, enrolled: true, cardCount: 1 }

async function open(path: string) {
  history.replaceState(null, '', path)
  await act(async () => { render(<App />) })
  await waitFor(() => expect(screen.queryByText('Đang tải…')).toBeNull())
}
const click = (name: string | RegExp) => act(async () => { fireEvent.click(screen.getByRole('button', { name })) })
const page = () => document.querySelector('main')!

beforeEach(() => {
  vi.mocked(store.onLearnerChange).mockImplementation(cb => { cb({ id: 'u1', email: 'an@example.com' }); return () => {} })
  vi.mocked(store.listDecks).mockResolvedValue([deck])
  vi.mocked(store.getDeck).mockResolvedValue({ deck, cards: [card] })
})
afterEach(() => {
  cleanup()
  vi.resetAllMocks()
})

test('danh sách: hai bài của bộ, có liên kết', async () => {
  await open('/reading')
  expect(screen.getByRole('link', { name: 'A busy morning' }).getAttribute('href')).toBe('/reading/basic-1')
  expect(screen.getByRole('link', { name: 'Learning from mistakes' })).toBeTruthy()
})

test('nghe cả bài: phát bản đọc sẵn, máy không có giọng vẫn nghe được và giấu được chữ', async () => {
  const made: string[] = []
  vi.stubGlobal('speechSynthesis', undefined)
  vi.stubGlobal('Audio', class { play = () => Promise.resolve(); pause() {} constructor(src: string) { made.push(src) } })
  vi.stubGlobal('fetch', vi.fn(async () => new Response('mp3', { headers: { 'content-type': 'audio/mpeg' } })))
  URL.createObjectURL = vi.fn(() => 'blob:narration')
  URL.revokeObjectURL = vi.fn()
  await open('/reading/basic-1')
  await click('Nghe cả bài')
  expect(fetch).toHaveBeenCalledWith(narrationPath(plainText(passage.text)), expect.anything())
  expect(made).toEqual(['blob:narration'])
  fireEvent.click(screen.getByLabelText('Nghe trước, giấu chữ'))
  expect(page().textContent).not.toContain('Lan gets up')
  cleanup()
  vi.unstubAllGlobals()
})

test('chạm vào từ thì hiện loại từ và nghĩa', async () => {
  await open('/reading/basic-1')
  expect(page().textContent).not.toContain('sớm')
  await click('early')
  expect(page().textContent).toContain('sớm')
  expect(page().textContent).toContain('(a)')
})

test('chưa trả lời đủ thì không chấm; trả lời hết thì chấm và giải thích', async () => {
  await open('/reading/basic-1')
  const [first, ...rest] = passage.questions
  fireEvent.click(screen.getByLabelText(first!.options[1]!))
  await click('Chấm bài')
  expect(page().textContent).not.toContain(first!.why)
  for (const question of rest) fireEvent.click(screen.getByLabelText(question.options[0]!))
  await click('Chấm bài')
  expect(page().textContent).toContain('Đúng 3 / 4 câu')
  expect(page().textContent).toContain(first!.why)
  await click('Làm lại')
  expect(page().textContent).not.toContain(first!.why)
})

test('bài theo chủ đề: có trong danh sách, hiện nghĩa mà không cần bộ từ', async () => {
  await open('/reading')
  expect(screen.getByRole('heading', { name: 'Thời gian (Time)' })).toBeTruthy()
  await act(async () => { fireEvent.click(screen.getByRole('link', { name: 'Grandfather’s clock' })) })
  await click('antique')
  expect(page().textContent).toContain('đồ cổ')
  expect(store.getDeck).not.toHaveBeenCalled()
})

test('dấu câu dính liền từ gạch chân nằm chung một khối không ngắt dòng', async () => {
  await open('/reading/time-1')
  const term = screen.getByRole('button', { name: 'lifetime' })
  expect(term.parentElement!.className).toBe('nobreak')
  expect(term.parentElement!.textContent).toBe('lifetime.')
})

test('đường dẫn bài lạ: báo không tìm thấy', async () => {
  await open('/reading/khong-co')
  expect(screen.getByRole('heading', { name: 'Không tìm thấy bài đọc' })).toBeTruthy()
})
