// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { App } from '../src/App.tsx'
import * as store from '../src/store.ts'
import { useLoad } from '../src/useLoad.tsx'

vi.mock('../src/store.ts', { spy: true })

let tell: (learner: store.Learner | null) => void
const learner = { id: 'u1', email: 'an@example.com' }

beforeEach(() => {
  vi.mocked(store.onLearnerChange).mockImplementation(cb => { tell = cb; return () => {} })
  vi.mocked(store.signInProblem).mockResolvedValue(null)
  vi.mocked(store.signIn).mockResolvedValue()
  vi.mocked(store.listDecks).mockResolvedValue([])
  vi.mocked(store.homeSummary).mockResolvedValue({ streak: 3, levels: [1, 0, 0, 0, 0], due: 0, fresh: 0, decks: [], studied: [], upcoming: [] })
  history.replaceState(null, '', '/decks')
})
afterEach(() => {
  cleanup()
  vi.resetAllMocks()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

const button = () => screen.queryByRole('button', { name: 'Tiếp tục với Google' })

test('chưa đăng nhập: hiện trang giới thiệu mà không đổi URL', async () => {
  render(<App />)
  expect(button()).toBeNull()
  await act(async () => tell(null))
  expect(button()).not.toBeNull()
  expect(location.pathname).toBe('/decks')
  expect(screen.queryByRole('navigation')).toBeNull()
})

test('trang giới thiệu: thẻ mẫu lật thử được', async () => {
  render(<App />)
  await act(async () => tell(null))
  expect(screen.queryByText('đạt được')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Lật thử' }))
  expect(screen.getByText('đạt được')).toBeTruthy()
})

test('hết phiên giữa chừng: về trang giới thiệu tại chỗ', async () => {
  history.replaceState(null, '', '/khong-co')
  render(<App />)
  await act(async () => tell(learner))
  expect(screen.getByRole('heading', { name: 'Không tìm thấy trang' })).toBeTruthy()
  expect(screen.getByRole('navigation')).toBeTruthy()
  await act(async () => tell(null))
  expect(button()).not.toBeNull()
  expect(location.pathname).toBe('/khong-co')
})

test('đăng nhập không được: trang giới thiệu nói lý do', async () => {
  vi.mocked(store.signInProblem).mockResolvedValue('Chưa đăng nhập được.')
  vi.mocked(store.signIn).mockRejectedValue(new store.StoreError('Chưa mở được trang đăng nhập Google.'))
  render(<App />)
  await act(async () => tell(null))
  expect(screen.getByRole('alert').textContent).toBe('Chưa đăng nhập được.')
  await act(async () => fireEvent.click(button()!))
  expect(screen.getByRole('alert').textContent).toBe('Chưa mở được trang đăng nhập Google.')
})

test('mở trang mới thì lên đầu trang, bấm Quay lại thì không', async () => {
  render(<App />)
  await act(async () => tell(learner))
  const page = document.documentElement
  page.scrollTop = 500
  fireEvent.click(screen.getByRole('link', { name: 'Tài khoản' }))
  expect(location.pathname).toBe('/account')
  expect(page.scrollTop).toBe(0)
  page.scrollTop = 300
  await act(async () => history.back())
  await waitFor(() => expect(screen.getByRole('link', { name: 'Bộ từ' }).getAttribute('aria-current')).toBe('page'))
  expect(page.scrollTop).toBe(300)
})

test('chưa đăng nhập vẫn xem được trang nguồn âm thanh', async () => {
  vi.stubGlobal('fetch', async () => ({ json: async () => [{ word: 'apple', author: 'An', license: 'CC0', licenseUrl: '', source: '' }] }))
  history.replaceState(null, '', '/audio-credits')
  render(<App />)
  await act(async () => tell(null))
  expect(screen.getByRole('heading', { name: 'Nguồn âm thanh' })).toBeTruthy()
  expect(screen.getByText('apple')).toBeTruthy()
})

// Google đòi trang giới thiệu có link tới trang này, và cả hai xem được khi chưa đăng nhập.
test('chưa đăng nhập: trang giới thiệu dẫn tới trang quyền riêng tư', async () => {
  history.replaceState(null, '', '/')
  render(<App />)
  await act(async () => tell(null))
  fireEvent.click(screen.getByRole('link', { name: 'Quyền riêng tư' }))
  expect(location.pathname).toBe('/privacy')
  expect(screen.getByRole('heading', { level: 1, name: 'Quyền riêng tư' })).toBeTruthy()
})

test('đã đăng nhập: "/" là trang chính, "/account" là tài khoản', async () => {
  history.replaceState(null, '', '/')
  render(<App />)
  await act(async () => tell(learner))
  expect(screen.getByText('Chuỗi: 3 ngày')).toBeTruthy()
  fireEvent.click(screen.getByRole('link', { name: 'Tài khoản' }))
  expect(screen.getByText('an@example.com')).toBeTruthy()
})

test('tên tab theo màn hình; trang giới thiệu giữ tên của web', async () => {
  document.head.innerHTML = '<title>Học từ vựng</title>' // như index.html
  vi.mocked(store.getDeck).mockResolvedValue({ deck: { id: 'd1', name: 'Từ ở lớp', description: '', isSample: false, enrolled: true, cardCount: 0 }, cards: [] })
  vi.mocked(store.sessionCards).mockResolvedValue([])
  vi.stubGlobal('fetch', async () => ({ json: async () => [] }))
  for (const [path, title] of [
    ['/', 'Trang chính'], ['/account', 'Tài khoản'], ['/decks', 'Bộ từ'], ['/decks/d1', 'Từ ở lớp'],
    ['/study/flip', 'Lật thẻ'], ['/study/type', 'Gõ từ'], ['/khong-co', 'Không tìm thấy trang'], ['/audio-credits', 'Nguồn âm thanh'],
    ['/privacy', 'Quyền riêng tư'],
  ]) {
    history.replaceState(null, '', path)
    render(<App />)
    await act(async () => tell(learner))
    await waitFor(() => expect(document.title).toBe(`${title} · Học từ vựng`))
    await act(async () => tell(null))
    expect(document.title).toBe(['/audio-credits', '/privacy'].includes(path!) ? `${title} · Học từ vựng` : 'Học từ vựng')
    cleanup()
  }
})

test('thiếu biến môi trường: trang nêu tên biến', () => {
  vi.stubEnv('VITE_SUPABASE_URL', '')
  vi.mocked(store.onLearnerChange).mockRestore()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  render(<App />)
  expect(screen.getByRole('heading', { name: 'Có lỗi xảy ra' })).toBeTruthy()
  expect(screen.getByRole('alert').textContent).toContain('VITE_SUPABASE_URL')
  expect(screen.getByRole('button', { name: 'Tải lại trang' })).toBeTruthy()
})

test('useLoad: bỏ qua câu trả lời đến muộn của lần tải trước', async () => {
  const answers: Record<string, (value: string) => void> = {}
  const load = (id: string) => () => new Promise<string>(resolve => { answers[id] = resolve })
  const { result, rerender } = renderHook(({ id }) => useLoad(load(id), [id]), { initialProps: { id: 'a' } })
  rerender({ id: 'b' })
  await act(async () => answers.b('dữ liệu b'))
  await act(async () => answers.a('dữ liệu a'))
  expect(result.current).toMatchObject({ data: 'dữ liệu b', view: null })
  rerender({ id: 'c' })
  expect(result.current.data).toBeUndefined()
  expect(result.current.view).not.toBeNull()
})

test('useLoad: lỗi thì hiện câu báo và thử lại được; tải lại giữ dữ liệu cũ tới khi có dữ liệu mới', async () => {
  const load = vi.fn<() => Promise<string>>()
    .mockRejectedValueOnce(new store.StoreError('Chưa kết nối được.')).mockResolvedValueOnce('một').mockResolvedValueOnce('hai')
  let reload = () => {}
  function Screen() {
    const { data, view, reload: again } = useLoad(load, [])
    reload = again
    return view ?? <p>{data}</p>
  }
  await act(async () => { render(<Screen />) })
  expect(screen.getByRole('alert').textContent).toContain('Chưa kết nối được.')
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Thử lại' })))
  expect(screen.getByText('một')).toBeTruthy()
  act(() => reload())
  expect(screen.getByText('một')).toBeTruthy()
  await act(async () => {})
  expect(screen.getByText('hai')).toBeTruthy()
})

test('useLoad: tải lại bị lỗi thì giữ dữ liệu đang hiện, kèm lỗi và nút thử lại', async () => {
  const load = vi.fn<() => Promise<string>>()
    .mockResolvedValueOnce('một').mockRejectedValueOnce(new store.StoreError('Chưa kết nối được.')).mockResolvedValueOnce('hai')
  let reload = () => {}
  function Screen() {
    const { data, view, reloadError, reload: again } = useLoad(load, [])
    reload = again
    return view ?? <>{reloadError}<p>{data}</p></>
  }
  await act(async () => { render(<Screen />) })
  expect(screen.queryByRole('alert')).toBeNull()
  await act(async () => reload())
  expect(screen.getByText('một')).toBeTruthy()
  expect(screen.getByRole('alert').textContent).toContain('Chưa kết nối được.')
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Thử lại' })))
  expect(screen.getByText('hai')).toBeTruthy()
  expect(screen.queryByRole('alert')).toBeNull()
})

test('useLoad: chỉ ghi console với lỗi ngoài dự kiến', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  const load = async (error: Error) => { await act(async () => { renderHook(() => useLoad(() => Promise.reject(error), [])) }) }
  await load(new store.StoreError('Chưa kết nối được.'))
  expect(log).not.toHaveBeenCalled()
  const fault = new store.StoreError('Máy chủ đang gặp lỗi.', { unexpected: true })
  await load(fault)
  expect(log).toHaveBeenLastCalledWith(fault)
  const bug = new TypeError('x is undefined')
  await load(bug)
  expect(log).toHaveBeenLastCalledWith(bug)
})
