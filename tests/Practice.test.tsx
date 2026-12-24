// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { Match, Practice, Quiz } from '../src/screens/Practice.tsx'
import * as store from '../src/store.ts'

vi.mock('../src/store.ts', { spy: true })

const deck: store.Deck = { id: 'd1', name: 'Con vật', description: '', isSample: false, enrolled: true, cardCount: 4 }
const WORDS = [['cat', 'con mèo'], ['dog', 'con chó'], ['bird', 'con chim'], ['fish', 'con cá']]
const cards: store.Card[] = WORDS.map(([word, meaning], i) => ({ id: word, word, meaning, ipa: '', example: `A ${word}.`, position: i, level: 1 }))
const serve = (served = cards, over: Partial<store.Deck> = {}) =>
  vi.mocked(store.getDeck).mockResolvedValue({ deck: { ...deck, ...over }, cards: served })

async function open(path: string) {
  await act(async () => {
    render(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/practice" element={<Practice />} />
          <Route path="/decks/:id/match" element={<Match />} />
          <Route path="/decks/:id/quiz" element={<Quiz />} />
        </Routes>
      </MemoryRouter>,
    )
  })
}
const click = (name: string | RegExp) => act(async () => { fireEvent.click(screen.getByRole('button', { name })) })
const asked = () => WORDS.find(([word]) => screen.queryByText(word))!

beforeEach(() => {
  serve()
  vi.stubGlobal('fetch', vi.fn(async () => new Response('mp3', { headers: { 'content-type': 'audio/mpeg' } })))
  URL.createObjectURL = vi.fn(() => 'blob:sample')
  URL.revokeObjectURL = vi.fn()
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.resetAllMocks()
  vi.unstubAllGlobals()
})

test('ghép cặp: nối hết thì xong, đếm số lần sai, không lưu lượt ôn nào', async () => {
  await open('/decks/d1/match')
  await click('cat')
  await click('con chó')
  expect(screen.getByRole('status').textContent).toBe('Chưa đúng, thử lại.')
  await click('con chó') // chọn nghĩa trước cũng được
  await click('dog')
  expect(screen.getByRole('status').textContent).toBe('Đúng: dog, con chó')
  await click('dog') // cặp đã nối thì bấm không làm gì
  for (const [word, meaning] of WORDS.filter(([w]) => w !== 'dog')) { await click(word); await click(meaning) }
  expect(screen.getByRole('heading', { name: 'Đã ghép hết' })).toBeTruthy()
  expect(screen.getByText(/^4 cặp trong \d+ giây, nối sai 1 lần\.$/)).toBeTruthy()
  await click('Luyện lại')
  expect(screen.getByRole('button', { name: 'cat' })).toBeTruthy()
  expect(store.saveReview).not.toHaveBeenCalled()
})

test('ghép cặp: bấm hai từ liên tiếp thì đổi sang từ sau, bấm lại thì bỏ chọn', async () => {
  await open('/decks/d1/match')
  const pressed = (name: string) => screen.getByRole('button', { name }).getAttribute('aria-pressed')
  await click('cat')
  await click('dog')
  expect([pressed('cat'), pressed('dog')]).toEqual(['false', 'true'])
  await click('dog')
  expect(pressed('dog')).toBe('false')
})

test('trắc nghiệm: báo đúng sai, cuối lượt liệt kê từ sai, không lưu lượt ôn nào', async () => {
  await open('/decks/d1/quiz')
  const [missed, meaning] = asked()
  const wrong = WORDS.find(([word]) => word !== missed)![1]
  await click(wrong)
  expect(screen.getByRole('status').textContent).toContain(`Chưa đúng. ${missed}: ${meaning}`)
  await click(meaning) // đã trả lời thì không đổi được
  for (let i = 0; i < 3; i++) {
    await click('Câu tiếp')
    await click(asked()[1])
    expect(screen.getByRole('status').textContent).toContain('Đúng rồi.')
  }
  await click('Xem kết quả')
  expect(screen.getByRole('heading', { name: 'Đúng 3 / 4 câu' })).toBeTruthy()
  const list = within(screen.getByRole('list', { name: 'Từ cần xem lại' })).getAllByRole('listitem')
  expect(list.map(li => li.textContent)).toEqual([expect.stringContaining(missed)])
  expect(store.saveReview).not.toHaveBeenCalled()
})

test('nghe từ: giấu từ tới khi trả lời; bộ riêng mà máy không có giọng đọc thì không có lựa chọn này', async () => {
  await open('/decks/d1/quiz')
  expect(screen.queryByRole('radio', { name: 'Nghe từ' })).toBeNull()
  cleanup()
  serve(cards, { isSample: true })
  await open('/decks/d1/quiz')
  const [word, meaning] = asked()
  fireEvent.click(screen.getByRole('radio', { name: 'Nghe từ' }))
  expect(document.body.textContent).not.toContain(word)
  await click(meaning)
  expect(document.body.textContent).toContain(word)
})

test('bộ dưới 4 thẻ, hoặc không còn bộ: nói rõ, không vào luyện', async () => {
  serve(cards.slice(0, 3))
  await open('/decks/d1/quiz')
  expect(screen.getByText(/ít nhất 4 thẻ/)).toBeTruthy()
  cleanup()
  vi.mocked(store.getDeck).mockResolvedValue(null)
  await open('/decks/d1/match')
  expect(screen.getByText('Không tìm thấy bộ từ')).toBeTruthy()
})

test('trang luyện thêm: chỉ các bộ đang học đủ thẻ, không có bộ nào thì dẫn tới danh sách', async () => {
  vi.mocked(store.listDecks).mockResolvedValue([deck, { ...deck, id: 'd2', name: 'Ngừng', enrolled: false }, { ...deck, id: 'd3', name: 'Ít thẻ', cardCount: 3 }])
  await open('/practice')
  expect(screen.getAllByRole('heading', { level: 2 }).map(h => h.textContent)).toEqual(['Con vật'])
  expect(screen.getByRole('link', { name: /Trắc nghiệm/ }).getAttribute('href')).toBe('/decks/d1/quiz')
  cleanup()
  vi.mocked(store.listDecks).mockResolvedValue([])
  await open('/practice')
  expect(screen.getByRole('link', { name: 'Chọn bộ từ' }).getAttribute('href')).toBe('/decks')
})
