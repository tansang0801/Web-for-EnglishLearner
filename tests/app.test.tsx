// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react'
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
  history.replaceState(null, '', '/decks')
})
afterEach(() => {
  cleanup()
  vi.resetAllMocks()
  vi.unstubAllEnvs()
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
