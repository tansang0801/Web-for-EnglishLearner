// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { DeckDetail } from '../src/screens/DeckDetail.tsx'
import { Decks } from '../src/screens/Decks.tsx'
import * as store from '../src/store.ts'

vi.mock('../src/store.ts', { spy: true })

const deck: store.Deck = { id: 'd1', name: 'Từ ở lớp', description: '', isSample: false, enrolled: true }
const card = (word: string, i = 0): store.Card => ({ id: `c${i}`, word, meaning: 'nghĩa', ipa: '', example: '' })

// Mỗi lần tải trả mảng mới, như getDeck thật.
const serve = (cards: store.Card[], over: Partial<store.Deck> = {}) =>
  vi.mocked(store.getDeck).mockImplementation(async () => ({ deck: { ...deck, ...over }, cards: [...cards] }))

async function open(path = '/decks/d1') {
  await act(async () => {
    render(
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/decks" element={<Decks />} />
          <Route path="/decks/:id" element={<DeckDetail />} />
        </Routes>
      </MemoryRouter>,
    )
  })
}

const button = (name: string | RegExp) => screen.getByRole('button', { name }) as HTMLButtonElement
const click = (name: string | RegExp) => act(async () => { fireEvent.click(button(name)) })
const field = (label: string) => screen.getByLabelText(label) as HTMLInputElement
const type = (label: string, value: string) => fireEvent.change(field(label), { target: { value } })
const PASTE = 'Danh sách từ'

beforeEach(() => {
  vi.mocked(store.addCards).mockResolvedValue()
  vi.mocked(store.updateCard).mockResolvedValue()
  vi.mocked(store.deleteCard).mockResolvedValue()
  vi.mocked(store.deleteDeck).mockResolvedValue()
  vi.mocked(store.updateDeck).mockResolvedValue()
  vi.mocked(store.setEnrolled).mockResolvedValue()
  vi.mocked(store.countProgress).mockResolvedValue(5)
  vi.mocked(store.listDecks).mockResolvedValue([])
})
afterEach(() => {
  cleanup()
  vi.resetAllMocks()
  vi.restoreAllMocks()
})

test('dán danh sách: xem trước, chỉ lưu khi bấm Lưu', async () => {
  serve([card('cat')])
  await open()
  expect(button('Lưu').disabled).toBe(true)
  type(PASTE, 'dog | con chó\nbird\ncat | con mèo')
  expect(screen.getByText('1 thẻ sẽ được thêm')).toBeTruthy()
  expect(screen.getByText('Dòng 2: Thiếu nghĩa')).toBeTruthy()
  expect(screen.getByText('Bỏ qua 1 từ đã có')).toBeTruthy()
  expect(store.addCards).not.toHaveBeenCalled()
  await click('Lưu')
  expect(store.addCards).toHaveBeenCalledExactlyOnceWith('d1', [{ word: 'dog', meaning: 'con chó', ipa: '', example: '' }], 1)
  expect(screen.getByRole('status').textContent).toBe('Đã thêm 1 thẻ.')
  expect(field(PASTE).value).toContain('bird') // còn dòng lỗi thì giữ đoạn đã dán để sửa
})

test('dán không có dòng lỗi: lưu xong thì ô trống', async () => {
  serve([])
  await open()
  type(PASTE, 'dog | con chó')
  await click('Lưu')
  expect(field(PASTE).value).toBe('')
})

test('addCards lỗi: hiện lỗi, giữ đoạn đã dán, tải lại rồi mới cho lưu tiếp', async () => {
  const cards = [card('cat')]
  serve(cards)
  vi.mocked(store.addCards).mockImplementation(async () => {
    cards.push(card('dog', 1)) // đã lưu nhưng mất câu trả lời
    throw new store.StoreError('Chưa kết nối được.')
  })
  await open()
  type(PASTE, 'dog | con chó\nfish | con cá')
  await click('Lưu')
  expect(screen.getByRole('alert').textContent).toBe('Chưa kết nối được.')
  expect(field(PASTE).value).toBe('dog | con chó\nfish | con cá')
  expect(store.getDeck).toHaveBeenCalledTimes(2)
  expect(screen.getByText('1 thẻ sẽ được thêm')).toBeTruthy()
  expect(screen.getByText('Bỏ qua 1 từ đã có')).toBeTruthy()
  expect(button('Lưu').disabled).toBe(false)
})

test('addCards lỗi mà chưa tải lại được: chưa cho lưu, ở cả hai ô', async () => {
  serve([])
  await open()
  vi.mocked(store.addCards).mockRejectedValue(new store.StoreError('Chưa kết nối được.'))
  vi.mocked(store.getDeck).mockRejectedValue(new store.StoreError('Chưa tải được.'))
  type(PASTE, 'dog | con chó')
  await click('Lưu')
  expect(button('Lưu').disabled).toBe(true)
  expect(button('Thêm thẻ').disabled).toBe(true)
  serve([])
  await click('Thử lại')
  expect(button('Lưu').disabled).toBe(false)
  expect(button('Thêm thẻ').disabled).toBe(false)
})

test('thêm một thẻ: kiểm tra bằng cardError, từ trùng vẫn lưu', async () => {
  serve([card('cat')])
  await open()
  type('Từ', 'cat')
  await click('Thêm thẻ')
  expect(screen.getByRole('alert').textContent).toBe('Thiếu nghĩa')
  expect(store.addCards).not.toHaveBeenCalled()
  type('Nghĩa', 'con mèo')
  await click('Thêm thẻ')
  expect(store.addCards).toHaveBeenCalledExactlyOnceWith('d1', [{ word: 'cat', meaning: 'con mèo', ipa: '', example: '' }], 1)
  expect(field('Từ').value).toBe('')
  expect(screen.getByRole('status').textContent).toBe('Đã thêm “cat”.')
})

test('thêm một thẻ bị mất câu trả lời: nhắc là từ đã có trong bộ', async () => {
  const cards: store.Card[] = []
  serve(cards)
  vi.mocked(store.addCards).mockImplementation(async () => {
    cards.push(card('cat'))
    throw new store.StoreError('Chưa kết nối được.')
  })
  await open()
  type('Từ', 'Cat')
  type('Nghĩa', 'con mèo')
  await click('Thêm thẻ')
  expect(field('Từ').value).toBe('Cat')
  expect(screen.getByRole('status').textContent).toContain('đã có trong bộ')
})

test('sửa thẻ rồi lưu', async () => {
  serve([card('cat')])
  await open()
  await click('Sửa thẻ cat')
  const meaning = screen.getAllByLabelText('Nghĩa').at(-1) as HTMLInputElement
  fireEvent.change(meaning, { target: { value: 'mèo' } })
  await click('Lưu thẻ')
  expect(store.updateCard).toHaveBeenCalledExactlyOnceWith('c0', { word: 'cat', meaning: 'mèo', ipa: '', example: '' })
  expect(document.activeElement).toBe(button('Sửa thẻ cat'))
})

test('xóa thẻ: phải xác nhận', async () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  serve([card('cat')])
  await open()
  await click('Xóa thẻ cat')
  expect(confirm.mock.lastCall![0]).toContain('tiến độ')
  expect(store.deleteCard).not.toHaveBeenCalled()
  confirm.mockReturnValue(true)
  await click('Xóa thẻ cat')
  expect(store.deleteCard).toHaveBeenCalledExactlyOnceWith('c0')
})

test('bộ mẫu: chỉ xem, học hoặc ngừng học', async () => {
  serve([card('cat')], { isSample: true, enrolled: false })
  await open()
  expect(screen.getByText('cat')).toBeTruthy()
  expect(screen.queryByRole('button', { name: /Sửa|Xóa|Thêm|Lưu/ })).toBeNull()
  expect(screen.queryByLabelText(PASTE)).toBeNull()
  expect(screen.getAllByRole('button')).toHaveLength(1)
  await click('Học bộ này')
  expect(store.setEnrolled).toHaveBeenCalledExactlyOnceWith('d1', true)
})

test('xóa bộ: câu hỏi nêu số thẻ và tiến độ, hủy thì không xóa', async () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  serve(Array.from({ length: 16 }, (_, i) => card(`w${i}`, i)))
  await open()
  await click('Xóa bộ từ')
  expect(confirm.mock.lastCall![0]).toContain('16 thẻ')
  expect(confirm.mock.lastCall![0]).toContain('tiến độ của 5 thẻ')
  expect(store.deleteDeck).not.toHaveBeenCalled()
  confirm.mockReturnValue(true)
  await click('Xóa bộ từ')
  expect(store.deleteDeck).toHaveBeenCalledExactlyOnceWith('d1')
  expect(screen.getByRole('heading', { name: 'Bộ từ', level: 1 })).toBeTruthy()
})

test('xóa bộ: không đếm được tiến độ thì không hỏi, không xóa', async () => {
  const confirm = vi.spyOn(window, 'confirm')
  vi.mocked(store.countProgress).mockRejectedValue(new store.StoreError('Chưa kết nối được.'))
  serve([])
  await open()
  await click('Xóa bộ từ')
  expect(screen.getByRole('alert').textContent).toBe('Chưa kết nối được.')
  expect(confirm).not.toHaveBeenCalled()
  expect(store.deleteDeck).not.toHaveBeenCalled()
})

test('không có bộ từ: báo không tìm thấy, có đường về danh sách', async () => {
  vi.mocked(store.getDeck).mockResolvedValue(null)
  await open('/decks/abc')
  expect(screen.getByRole('heading', { name: 'Không tìm thấy bộ từ' })).toBeTruthy()
  expect(screen.getByRole('link').getAttribute('href')).toBe('/decks')
})

test('danh sách bộ: tách bộ mẫu và bộ riêng, học và ngừng học', async () => {
  vi.mocked(store.listDecks).mockResolvedValue(
    [{ ...deck, id: 's1', name: 'Giao tiếp', isSample: true, enrolled: false }, deck])
  await open('/decks')
  expect(screen.getAllByRole('heading', { level: 2 }).map(h => h.textContent)).toEqual(['Bộ mẫu', 'Bộ riêng'])
  await click('Ngừng học')
  expect(store.setEnrolled).toHaveBeenLastCalledWith('d1', false)
  await click('Học bộ này')
  expect(store.setEnrolled).toHaveBeenLastCalledWith('s1', true)
})

test('tạo bộ: cần tên, bấm hai lần chỉ tạo một, xong thì mở bộ mới', async () => {
  let done = (_id: string) => {}
  vi.mocked(store.createDeck).mockImplementation(() => new Promise(resolve => { done = resolve }))
  serve([], { name: 'Bộ mới' })
  await open('/decks')
  type('Tên bộ từ', '  ')
  await click('Tạo')
  expect(screen.getByRole('alert').textContent).toBe('Thiếu tên bộ từ')
  type('Tên bộ từ', 'Bộ mới')
  await click('Tạo')
  await click('Tạo')
  expect(store.createDeck).toHaveBeenCalledExactlyOnceWith('Bộ mới', '')
  await act(async () => done('d2'))
  expect(screen.getByRole('heading', { name: 'Bộ mới' })).toBeTruthy()
  expect(store.getDeck).toHaveBeenCalledWith('d2')
})

test('tạo bộ được nhưng chưa chọn học được: báo, tải lại danh sách, xóa ô để không tạo lần hai', async () => {
  vi.mocked(store.createDeck).mockRejectedValue(
    new store.StoreError('Đã tạo bộ từ nhưng chưa chọn học được.', { cause: new store.StoreError('Chưa kết nối được.') }))
  await open('/decks')
  type('Tên bộ từ', 'Bộ mới')
  await click('Tạo')
  expect(screen.getByRole('alert').textContent).toBe('Đã tạo bộ từ nhưng chưa chọn học được.')
  expect(field('Tên bộ từ').value).toBe('')
  expect(store.listDecks).toHaveBeenCalledTimes(2)
})

test('tạo bộ lỗi: giữ tên đã gõ', async () => {
  vi.mocked(store.createDeck).mockRejectedValue(new store.StoreError('Chưa kết nối được.'))
  await open('/decks')
  type('Tên bộ từ', 'Bộ mới')
  await click('Tạo')
  expect(screen.getByRole('alert').textContent).toBe('Chưa kết nối được.')
  expect(field('Tên bộ từ').value).toBe('Bộ mới')
})
