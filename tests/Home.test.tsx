// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import { Account } from '../src/screens/Account.tsx'
import { AudioCredits } from '../src/screens/AudioCredits.tsx'
import { Home } from '../src/screens/Home.tsx'
import * as store from '../src/store.ts'

vi.mock('../src/store.ts', { spy: true })

const summary = (over: Partial<store.HomeSummary> = {}): store.HomeSummary => ({
  streak: 5, levels: [12, 8, 21, 34, 45], due: 18, fresh: 10, studied: [], upcoming: [],
  decks: [
    { id: 'd1', name: 'Giao tiếp cơ bản', isSample: true, waiting: 12 },
    { id: 'd2', name: 'Từ ở lớp', isSample: false, waiting: 16 },
  ],
  ...over,
})

async function show(ui: React.ReactElement) {
  await act(async () => { render(<MemoryRouter>{ui}</MemoryRouter>) })
}
const home = (over?: Partial<store.HomeSummary>) => {
  vi.mocked(store.homeSummary).mockResolvedValue(summary(over))
  return show(<Home />)
}

afterEach(() => {
  cleanup()
  vi.resetAllMocks()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

test('có dữ liệu: chuỗi ngày, 5 mức, số thẻ hôm nay, hai nút học và các bộ đang học', async () => {
  await home()
  expect(screen.getByText('Chuỗi: 5 ngày')).toBeTruthy()
  ;['Mức 1: 12 thẻ', 'Mức 2: 8 thẻ', 'Mức 3: 21 thẻ', 'Mức 4: 34 thẻ', 'Mức 5: 45 thẻ'].forEach(t => expect(screen.getByText(t)).toBeTruthy())
  expect(screen.getByText('18 thẻ đến hạn, 10 thẻ mới')).toBeTruthy()
  expect(screen.getByText('Mỗi ngày học tối đa 10 thẻ mới, chia đều cho các bộ đang học.')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Lật thẻ' }).getAttribute('href')).toBe('/study/flip')
  expect(screen.getByRole('link', { name: 'Gõ từ' }).getAttribute('href')).toBe('/study/type')
  expect(screen.getByRole('link', { name: 'Giao tiếp cơ bản' }).getAttribute('href')).toBe('/decks/d1')
  expect(screen.getByText('Bộ mẫu · 12 thẻ cần học hôm nay')).toBeTruthy()
  expect(screen.getByText('Bộ riêng · 16 thẻ cần học hôm nay')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Tạo bộ từ' }).getAttribute('href')).toBe('/decks')
  expect(screen.getByRole('link', { name: 'Xem bộ mẫu' }).getAttribute('href')).toBe('/decks')
})

test('tải bằng ngày trên thiết bị (Asia/Saigon)', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-23T18:00:00Z') })
  await home()
  vi.useRealTimers()
  expect(store.homeSummary).toHaveBeenCalledWith('2026-12-24')
})

test('lịch tuần: từ thứ Hai tới Chủ nhật, nói rõ ngày nào đã học và hôm nay là ngày nào', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-23T10:00:00Z') }) // thứ Tư
  await home({ studied: ['2026-12-21'] })
  vi.useRealTimers()
  const days = within(screen.getByRole('list', { name: 'Tuần này' })).getAllByRole('listitem')
  expect(days.map(d => d.textContent)).toEqual(['T2 đã học', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'])
  expect(days.map(d => d.getAttribute('aria-current'))).toEqual([null, null, 'date', null, null, null, null])
})

test('chưa học bộ nào: lời dẫn và link tới /decks, không có nút học', async () => {
  await home({ decks: [], due: 0, fresh: 0 })
  expect(screen.getByText('Bạn đang không học bộ nào. Chọn một bộ để bắt đầu.')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Xem bộ mẫu' }).getAttribute('href')).toBe('/decks')
  expect(screen.queryByRole('link', { name: 'Lật thẻ' })).toBeNull()
  expect(screen.queryByRole('link', { name: 'Gõ từ' })).toBeNull()
  expect(screen.queryByText('Hiện không còn thẻ nào cần học.')).toBeNull()
})

test('ngừng học hết các bộ nhưng còn tiến độ: vẫn thấy chuỗi và các mức', async () => {
  await home({ decks: [], due: 0, fresh: 0 })
  expect(screen.getByText('Chuỗi: 5 ngày')).toBeTruthy()
  expect(screen.getByText('Mức 5: 45 thẻ')).toBeTruthy()
})

test('chưa từng học: không có chuỗi và mức', async () => {
  await home({ decks: [], due: 0, fresh: 0, streak: 0, levels: [0, 0, 0, 0, 0] })
  expect(screen.queryByText(/^Chuỗi/)).toBeNull()
  expect(screen.queryByText(/^Mức/)).toBeNull()
})

test('hết thẻ hôm nay: báo, không có nút học, vẫn thấy chuỗi, mức và bộ', async () => {
  await home({ due: 0, fresh: 0 })
  expect(screen.getByText('Hiện không còn thẻ nào cần học.')).toBeTruthy()
  expect(screen.getByText('Mỗi ngày học tối đa 10 thẻ mới, chia đều cho các bộ đang học.')).toBeTruthy()
  expect(screen.queryByRole('link', { name: 'Lật thẻ' })).toBeNull()
  expect(screen.getByText('Chuỗi: 5 ngày')).toBeTruthy()
  expect(screen.getByText('Mức 5: 45 thẻ')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Từ ở lớp' })).toBeTruthy()
})

test('mọi mức bằng 0: vẫn hiện đủ, không lỗi chia cho 0', async () => {
  await home({ levels: [0, 0, 0, 0, 0] })
  expect(screen.getAllByText(/^Mức \d: 0 thẻ$/)).toHaveLength(5)
  const bars = document.querySelectorAll<HTMLElement>('.bar > span')
  expect(bars).toHaveLength(5)
  bars.forEach(b => expect(b.style.width).toBe('0%'))
})

test('thanh theo mức lớn nhất', async () => {
  await home()
  const widths = [...document.querySelectorAll<HTMLElement>('.bar > span')].map(b => b.style.width)
  expect(widths[4]).toBe('100%')
  expect(parseFloat(widths[0])).toBeCloseTo((12 / 45) * 100)
})

test('tải lỗi: báo và thử lại được', async () => {
  vi.mocked(store.homeSummary).mockRejectedValueOnce(new store.StoreError('Chưa kết nối được.')).mockResolvedValueOnce(summary())
  await show(<Home />)
  expect(screen.getByRole('alert').textContent).toContain('Chưa kết nối được.')
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Thử lại' })))
  expect(screen.getByText('Chuỗi: 5 ngày')).toBeTruthy()
})

test('để tab qua đêm: mở lại thì tải theo ngày mới, lúc tab bị ẩn thì không tải', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-23T10:00:00Z') })
  await home()
  vi.setSystemTime(new Date('2026-12-24T01:00:00Z'))
  vi.mocked(store.homeSummary).mockResolvedValue(summary({ streak: 6 }))
  const shown = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
  await act(async () => { document.dispatchEvent(new Event('visibilitychange')) })
  expect(store.homeSummary).toHaveBeenCalledTimes(1)
  shown.mockReturnValue('visible')
  await act(async () => { document.dispatchEvent(new Event('visibilitychange')) })
  vi.useRealTimers()
  expect(store.homeSummary).toHaveBeenLastCalledWith('2026-12-24')
  expect(screen.getByText('Chuỗi: 6 ngày')).toBeTruthy()
})

test('hết thẻ hôm nay: nói lượt ôn tiếp theo và mời luyện thêm', async () => {
  const at = (hours: number) => new Date(Date.now() + hours * 3_600_000)
  await home({ due: 0, fresh: 0, upcoming: [at(3), at(3.5), at(30)] })
  expect(screen.getByText('Lượt ôn tiếp theo: 3 giờ nữa, 2 thẻ.')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Luyện thêm' }).getAttribute('href')).toBe('/practice')
})

test('7 ngày tới: số thẻ đến hạn từng ngày, bắt đầu từ hôm nay', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-23T10:00:00Z') }) // thứ Tư
  await home({ upcoming: [new Date('2026-12-24T03:00:00Z')] })
  vi.useRealTimers()
  const days = within(screen.getByRole('list', { name: 'Thẻ đến hạn trong 7 ngày tới' })).getAllByRole('listitem')
  expect(days.map(d => d.textContent)).toEqual(['Hôm nay 18 thẻ', 'T5 1 thẻ', 'T6 0 thẻ', 'T7 0 thẻ', 'CN 0 thẻ', 'T2 0 thẻ', 'T3 0 thẻ'])
})

// Tài khoản

const account = () => show(<Account learner={{ id: 'u1', email: 'an@example.com' }} />)
const press = (name: string) => act(async () => { fireEvent.click(screen.getByRole('button', { name })) })

test('chọn nền: mặc định Theo giờ; chọn cảnh cố định thì áp dụng ngay và nhớ trên thiết bị', async () => {
  localStorage.clear()
  await account()
  const pick = (name: string) => fireEvent.click(screen.getByRole('radio', { name }))
  const sky = () => document.documentElement.dataset.sky
  const checked = (name: string) => (screen.getByRole('radio', { name }) as HTMLInputElement).checked
  expect(checked('Theo giờ')).toBe(true)
  pick('Hoàng hôn')
  expect([sky(), localStorage.getItem('theme')]).toEqual(['dusk', 'dusk'])
  expect(screen.queryByLabelText('Hoàng hôn từ')).toBeNull() // cảnh cố định thì không cần giờ
  cleanup()
  await account()
  expect(checked('Hoàng hôn')).toBe(true)
  pick('Theo giờ')
  expect(localStorage.getItem('theme')).toBeNull()
  expect(screen.getByLabelText('Hoàng hôn từ')).toBeTruthy()
})

test('giờ đổi cảnh: đúng thì lưu, sai thì báo và không lưu, có nút về mặc định', async () => {
  localStorage.clear()
  await account()
  const field = (name: string) => screen.getByLabelText(name) as HTMLInputElement
  const set = (name: string, value: string) => fireEvent.change(field(name), { target: { value } })
  set('Hoàng hôn từ', '17:15')
  expect(JSON.parse(localStorage.getItem('hours')!).dusk).toBe('17:15')
  set('Đêm từ', '12:00')
  expect(screen.getByRole('alert').textContent).toContain('tăng dần')
  expect(JSON.parse(localStorage.getItem('hours')!).night).toBe('18:30')
  await press('Dùng giờ mặc định')
  expect([field('Hoàng hôn từ').value, field('Đêm từ').value]).toEqual(['16:00', '18:30'])
  expect(localStorage.getItem('hours')).toBeNull()
  expect(screen.queryByRole('alert')).toBeNull()
})

test('gió, mây và chim: tắt được và nhớ', async () => {
  localStorage.clear()
  await account()
  fireEvent.click(screen.getByRole('radio', { name: 'Tắt' }))
  cleanup()
  await account()
  expect((screen.getByRole('radio', { name: 'Tắt' }) as HTMLInputElement).checked).toBe(true)
  fireEvent.click(screen.getByRole('radio', { name: 'Bật' }))
  expect(localStorage.getItem('effects')).toBeNull()
})

test('tài khoản: hiện email, đăng xuất gọi signOut', async () => {
  vi.mocked(store.signOut).mockResolvedValue()
  await account()
  expect(screen.getByText('an@example.com')).toBeTruthy()
  await press('Đăng xuất')
  expect(store.signOut).toHaveBeenCalled()
})

test('xóa tài khoản: từ chối hộp thoại thì không xóa', async () => {
  const confirm = vi.fn(() => false)
  vi.stubGlobal('confirm', confirm)
  await account()
  await press('Xóa tài khoản')
  expect(confirm).toHaveBeenCalledWith(expect.stringMatching(/bộ riêng.*tiến độ.*không (thể )?khôi phục/is))
  expect(store.deleteAccount).not.toHaveBeenCalled()
})

test('xóa tài khoản: đồng ý thì xóa', async () => {
  vi.stubGlobal('confirm', () => true)
  vi.mocked(store.deleteAccount).mockResolvedValue()
  await account()
  await press('Xóa tài khoản')
  expect(store.deleteAccount).toHaveBeenCalledTimes(1)
})

test('xóa tài khoản: lỗi thì báo, nút mở lại', async () => {
  vi.stubGlobal('confirm', () => true)
  vi.mocked(store.deleteAccount).mockRejectedValue(new store.StoreError('Chưa kết nối được.'))
  await account()
  await press('Xóa tài khoản')
  expect(screen.getByRole('alert').textContent).toBe('Chưa kết nối được.')
  expect((screen.getByRole('button', { name: 'Xóa tài khoản' }) as HTMLButtonElement).disabled).toBe(false)
})

test('đang xóa: hai nút bị khóa', async () => {
  vi.stubGlobal('confirm', () => true)
  vi.mocked(store.deleteAccount).mockReturnValue(new Promise(() => {}))
  await account()
  await press('Xóa tài khoản')
  expect((screen.getByRole('button', { name: 'Xóa tài khoản' }) as HTMLButtonElement).disabled).toBe(true)
  expect((screen.getByRole('button', { name: 'Đăng xuất' }) as HTMLButtonElement).disabled).toBe(true)
})

// Nguồn âm thanh

const credit = { word: 'apple', author: 'Người Đọc', license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/', source: 'https://commons.wikimedia.org/wiki/File:En-us-apple.ogg' }
const serveCredits = (json: () => Promise<unknown>) => vi.stubGlobal('fetch', vi.fn(async () => ({ json })))

test('nguồn âm thanh: hiện từ, người đọc, giấy phép và nguồn dưới dạng link an toàn', async () => {
  serveCredits(async () => [credit])
  await show(<AudioCredits />)
  expect(screen.getByText('apple')).toBeTruthy()
  expect(screen.getByText(/Người Đọc/)).toBeTruthy()
  const licence = screen.getByRole('link', { name: 'CC BY 4.0' })
  expect(licence.getAttribute('href')).toBe(credit.licenseUrl)
  expect(licence.getAttribute('rel')).toBe('noreferrer')
  expect(screen.getByRole('link', { name: /commons\.wikimedia\.org/ }).getAttribute('href')).toBe(credit.source)
  expect(fetch).toHaveBeenCalledWith('/audio/credits.json')
})

test('nguồn âm thanh: địa chỉ không phải http(s) chỉ hiện chữ, không thành link', async () => {
  serveCredits(async () => [{ ...credit, licenseUrl: 'javascript:alert(1)', source: 'data:text/html,x' }])
  await show(<AudioCredits />)
  expect(screen.queryByRole('link')).toBeNull()
  expect(screen.getByText(/CC BY 4.0/)).toBeTruthy()
})

test('nguồn âm thanh: máy chủ trả HTML thay vì JSON thì báo lỗi và thử lại được', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  serveCredits(async () => { throw new SyntaxError('Unexpected token <') })
  await show(<AudioCredits />)
  expect(screen.getByRole('alert')).toBeTruthy()
  serveCredits(async () => [credit])
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Thử lại' })))
  expect(screen.getByText('apple')).toBeTruthy()
})

test('nguồn âm thanh: JSON không phải danh sách thì báo lỗi, không sập', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  serveCredits(async () => ({ error: 'not found' }))
  await show(<AudioCredits />)
  expect(screen.getByRole('alert')).toBeTruthy()
})

test('hai bộ trùng từ vẫn hiện đủ hai dòng', async () => {
  serveCredits(async () => [credit, { ...credit, source: 'https://example.org/b.ogg' }])
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  await show(<AudioCredits />)
  expect(screen.getAllByText('apple')).toHaveLength(2)
  expect(error).not.toHaveBeenCalled()
})
