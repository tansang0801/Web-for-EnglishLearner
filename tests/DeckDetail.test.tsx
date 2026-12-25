// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { DeckDetail } from '../src/screens/DeckDetail.tsx'
import { Decks } from '../src/screens/Decks.tsx'
import * as store from '../src/store.ts'

vi.mock('../src/store.ts', { spy: true })

const deck: store.Deck = { id: 'd1', name: 'Từ ở lớp', description: '', isSample: false, enrolled: true, cardCount: 0 }
const card = (word: string, i = 0): store.Card => ({ id: `c${i}`, word, meaning: 'nghĩa', ipa: '', example: '', word_class: '', position: i, level: 0 })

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
const statuses = () => screen.getAllByRole('status').map(s => s.textContent)
const DOG = 'dog | con chó'

// Lời gọi chờ tới khi test cho trả lời.
function held<T>() {
  let done!: (value: T) => void
  const promise = new Promise<T>(resolve => { done = resolve })
  return { promise, done }
}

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
  vi.unstubAllGlobals()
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
  expect(store.addCards).toHaveBeenCalledExactlyOnceWith('d1', [{ word: 'dog', meaning: 'con chó', ipa: '', example: '', word_class: '' }], 1)
  expect(statuses()).toContain('Đã thêm 1 thẻ.')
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
  expect(screen.queryByText(/đã có trong bộ/)).toBeNull() // chưa lưu gì thì không nhắc
  expect(store.addCards).not.toHaveBeenCalled()
  type('Nghĩa', 'con mèo')
  await click('Thêm thẻ')
  expect(store.addCards).toHaveBeenCalledExactlyOnceWith('d1', [{ word: 'cat', meaning: 'con mèo', ipa: '', example: '', word_class: '' }], 1)
  expect(field('Từ').value).toBe('')
  expect(statuses()).toContain('Đã thêm “cat”.')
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
  expect(screen.getByText(/đã có trong bộ/).getAttribute('role')).toBe('status')
})

test('sửa thẻ rồi lưu', async () => {
  serve([card('cat')])
  await open()
  await click('Sửa thẻ cat')
  const meaning = screen.getAllByLabelText('Nghĩa').at(-1) as HTMLInputElement
  fireEvent.change(meaning, { target: { value: 'mèo' } })
  await click('Lưu thẻ')
  expect(store.updateCard).toHaveBeenCalledExactlyOnceWith('c0', { word: 'cat', meaning: 'mèo', ipa: '', example: '', word_class: '' })
  expect(document.activeElement).toBe(button('Sửa thẻ cat'))
  expect(statuses()).toContain('Đã sửa thẻ “cat”.')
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
  expect(statuses()).toContain('Đã xóa thẻ “cat”.')
  expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Thẻ' }))
})

test('xóa thẻ lỗi: không báo là đã xóa', async () => {
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  vi.mocked(store.deleteCard).mockRejectedValue(new store.StoreError('Chưa kết nối được.'))
  serve([card('cat')])
  await open()
  await click('Xóa thẻ cat')
  expect(screen.getByRole('alert').textContent).toBe('Chưa kết nối được.')
  expect(screen.queryByText(/Đã xóa/)).toBeNull()
})

test('bộ mẫu: chỉ xem, học hoặc ngừng học', async () => {
  serve([card('cat')], { isSample: true, enrolled: false })
  await open()
  expect(screen.getByText('cat')).toBeTruthy()
  expect(screen.queryByRole('button', { name: /Sửa|Xóa|Thêm|Lưu/ })).toBeNull()
  expect(screen.queryByLabelText(PASTE)).toBeNull()
  expect(screen.getAllByRole('button').map(b => b.textContent)).toEqual(['Học bộ này', '']) // nút trống là nút nghe
  expect(button('Nghe cat')).toBeTruthy()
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

test('tiến độ của bộ và lọc theo độ thuộc, tìm theo nghĩa không dấu', async () => {
  serve([
    { ...card('cat', 0), meaning: 'con mèo' }, { ...card('dog', 1), meaning: 'con chó', level: 1 }, { ...card('tree', 2), meaning: 'cái cây', level: 5 },
  ], { isSample: true })
  await open()
  const shown = () => ['cat', 'dog', 'tree'].filter(word => !screen.getByText(word).closest('li')!.hidden)
  expect(screen.getByText('Đã học 2 / 3 thẻ')).toBeTruthy()
  expect(shown()).toEqual(['cat', 'dog', 'tree'])
  expect(screen.getAllByRole('radio').map(r => r.parentElement!.textContent)).toEqual(['Tất cả 3', 'Chưa học 1', 'Mức 1 1', 'Mức 5 1'])
  await act(async () => { fireEvent.click(screen.getByRole('radio', { name: /^Mức 5/ })) })
  expect(shown()).toEqual(['tree'])
  expect(statuses()).toContain('1 thẻ khớp')
  await act(async () => { type('Tìm thẻ', 'cho') })
  expect(shown()).toEqual([])
  expect(statuses()).toContain('Không có thẻ nào khớp.')
  await act(async () => { fireEvent.click(screen.getByRole('radio', { name: /^Tất cả/ })) })
  expect(shown()).toEqual(['dog'])
})

test('đang sửa thẻ mà tìm thẻ khác: chữ đang sửa không mất', async () => {
  serve([card('cat', 0), card('dog', 1)])
  await open()
  await click('Sửa thẻ cat')
  const meaning = () => screen.getAllByLabelText('Nghĩa').at(-1) as HTMLInputElement
  fireEvent.change(meaning(), { target: { value: 'đang sửa dở' } })
  await act(async () => { type('Tìm thẻ', 'dog') })
  expect(meaning().closest('li')!.hidden).toBe(true)
  await act(async () => { type('Tìm thẻ', '') })
  expect(meaning().closest('li')!.hidden).toBe(false)
  expect(meaning().value).toBe('đang sửa dở')
})

test('bộ chưa có thẻ: không có ô tìm và tiến độ', async () => {
  serve([])
  await open()
  expect(screen.queryByLabelText('Tìm thẻ')).toBeNull()
  expect(screen.queryByText(/^Đã học/)).toBeNull()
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
    new store.StoreError('Đã tạo bộ từ nhưng chưa chọn học được.', { code: 'not_enrolled' }))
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

test('thẻ mới nối sau vị trí lớn nhất, không theo số thẻ', async () => {
  serve([card('a', 1), card('b', 2)])
  await open()
  type(PASTE, DOG)
  await click('Lưu')
  expect(vi.mocked(store.addCards).mock.lastCall![2]).toBe(3)
  type('Từ', 'fish')
  type('Nghĩa', 'con cá')
  await click('Thêm thẻ')
  expect(vi.mocked(store.addCards).mock.lastCall![2]).toBe(3)
})

const preview = () => within(screen.getByRole('list', { name: 'Xem trước' })).getAllByRole('listitem')
  .map(li => [...li.querySelectorAll('p')].map(p => p.textContent))

test('xem trước ghi rõ từng cột, để thấy câu ví dụ lọt vào phiên âm', async () => {
  serve([])
  await open()
  type(PASTE, 'achieve | đạt được | She achieved her goal.')
  expect(preview()).toEqual([['Từ: achieve', 'Nghĩa: đạt được', 'Phiên âm: She achieved her goal.']])
})

test('xem trước: chỉ hiện 20 thẻ và 20 dòng lỗi đầu', async () => {
  serve([])
  await open()
  const lines = (n: number, line: (i: number) => string) => Array.from({ length: n }, (_, i) => line(i)).join('\n')
  type(PASTE, lines(23, i => `w${i} | nghĩa`) + '\n' + lines(25, i => `bad${i}`))
  expect(screen.getByText('23 thẻ sẽ được thêm')).toBeTruthy()
  expect(preview()).toHaveLength(20)
  expect(screen.getByText('và 3 thẻ nữa')).toBeTruthy()
  expect(screen.getAllByText(/^Dòng \d+: /)).toHaveLength(20)
  expect(screen.getByText('và 5 dòng nữa')).toBeTruthy()
})

test('xem trước chưa kịp theo chữ đang gõ thì chưa cho lưu', async () => {
  serve([])
  await open()
  type(PASTE, DOG)
  expect(button('Lưu').disabled).toBe(false)
  // Ngoài act, để thấy lần vẽ gấp trước khi React đọc lại danh sách.
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', false)
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(field(PASTE), DOG + '\ncat | mèo')
  field(PASTE).dispatchEvent(new Event('input', { bubbles: true }))
  expect(screen.getByText('1 thẻ sẽ được thêm')).toBeTruthy()
  expect(button('Lưu').disabled).toBe(true)
  await waitFor(() => expect(screen.getByText('2 thẻ sẽ được thêm')).toBeTruthy())
  expect(button('Lưu').disabled).toBe(false)
})

test.each([['Lưu', 'Thêm thẻ'], ['Thêm thẻ', 'Lưu']])('đang lưu bằng "%s" thì "%s" chờ', async (first, other) => {
  const save = held<void>()
  vi.mocked(store.addCards).mockReturnValue(save.promise)
  serve([])
  await open()
  type(PASTE, DOG)
  type('Từ', 'fish')
  type('Nghĩa', 'con cá')
  await click(first)
  expect(button(other).disabled).toBe(true)
  await act(async () => save.done())
})

test('lần tải khác xong trong lúc đang lưu thẻ: vẫn chờ danh sách sau khi lưu', async () => {
  const save = held<void>()
  vi.mocked(store.addCards).mockReturnValue(save.promise)
  serve([])
  await open()
  type('Từ', 'fish')
  type('Nghĩa', 'con cá')
  type(PASTE, DOG)
  await click('Lưu')
  await click('Ngừng học') // tải lại xong khi addCards còn chạy
  const list = held<Awaited<ReturnType<typeof store.getDeck>>>()
  vi.mocked(store.getDeck).mockReturnValue(list.promise)
  await act(async () => save.done())
  expect(button('Thêm thẻ').disabled).toBe(true)
  await act(async () => list.done({ deck, cards: [card('dog')] }))
  expect(button('Thêm thẻ').disabled).toBe(false)
})

test('lần tải khác xong trong lúc đang tạo bộ: lỗi thì vẫn chờ danh sách mới', async () => {
  let fail = (_: unknown) => {}
  vi.mocked(store.createDeck).mockReturnValue(new Promise((_, reject) => { fail = reject }))
  vi.mocked(store.listDecks).mockImplementation(async () => [{ ...deck }])
  await open('/decks')
  type('Tên bộ từ', 'Bộ mới')
  await click('Tạo')
  await click('Ngừng học')
  const list = held<store.Deck[]>()
  vi.mocked(store.listDecks).mockReturnValue(list.promise)
  await act(async () => fail(new store.StoreError('Chưa kết nối được.')))
  expect(button('Tạo').disabled).toBe(true)
  await act(async () => list.done([]))
  expect(button('Tạo').disabled).toBe(false)
})

test('luyện thêm: có nút khi bộ đủ 4 thẻ khác nghĩa', async () => {
  serve(['a', 'b', 'c', 'd'].map((word, i) => ({ ...card(word, i), meaning: `nghĩa ${word}` })))
  await open()
  expect(screen.getByRole('link', { name: 'Ghép cặp' }).getAttribute('href')).toBe('/decks/d1/match')
  expect(screen.getByRole('link', { name: 'Trắc nghiệm' }).getAttribute('href')).toBe('/decks/d1/quiz')
  cleanup()
  serve(['a', 'b', 'c', 'd'].map(card)) // cùng một nghĩa
  await open()
  expect(screen.queryByRole('link', { name: 'Ghép cặp' })).toBeNull()
})
