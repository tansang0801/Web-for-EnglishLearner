// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { App } from '../src/App.tsx'
import * as store from '../src/store.ts'

vi.mock('../src/store.ts', { spy: true })

let online: boolean
let commons: unknown
const play = vi.fn(async () => {})
const page = (region: string, src: string) => ({
  title: `File:En-${region}-run.ogg`,
  videoinfo: [{
    descriptionurl: `https://commons.wikimedia.org/wiki/File:En-${region}-run.ogg`, derivatives: [{ transcodekey: 'mp3', src }],
    extmetadata: { Artist: { value: 'No machine-readable author provided. <a href="x">Dvortygirl~commonswiki</a> assumed (based on copyright claims).' }, LicenseShortName: { value: 'CC BY-SA 3.0' } },
  }],
})

beforeEach(() => {
  online = true
  commons = { query: { pages: [] } }
  vi.mocked(store.onLearnerChange).mockImplementation(cb => { cb({ id: 'u1', email: 'an@example.com' }); return () => {} })
  vi.stubGlobal('fetch', async (path: string) => {
    if (path.startsWith('https://commons.wikimedia.org/')) return Response.json(commons)
    if (!online) throw new TypeError('Failed to fetch')
    return new Response(readFileSync(`public${path}`, 'utf8'))
  })
  vi.stubGlobal('Audio', class { constructor(public src: string) { sources.push(src) } play = play; pause() {} })
})
const sources: string[] = []
afterEach(() => {
  cleanup()
  vi.resetAllMocks()
  vi.unstubAllGlobals()
  sources.length = 0
})

async function open(path: string) {
  history.replaceState(null, '', path)
  await act(async () => { render(<App />) })
  await waitFor(() => expect(screen.queryByText('Đang tải…')).toBeNull())
}
const box = () => screen.getByRole('combobox') as HTMLInputElement
const query = () => new URLSearchParams(location.search).get('q')

test('gõ, chọn gợi ý bằng phím, xem mục từ; Quay lại thì ô gõ theo', async () => {
  await open('/lookup')
  fireEvent.change(box(), { target: { value: 'achie' } })
  await waitFor(() => expect(screen.getAllByRole('option')[0]!.textContent).toMatch(/^achieve/))
  fireEvent.keyDown(box(), { key: 'ArrowDown' })
  expect(screen.getAllByRole('option')[0]!.getAttribute('aria-selected')).toBe('true')
  fireEvent.submit(box().form!)
  await screen.findByRole('heading', { name: 'achieve' })
  expect(query()).toBe('achieve')
  expect(box().value).toBe('achieve')
  expect(screen.queryAllByRole('option')).toEqual([])
  await act(async () => history.back())
  await waitFor(() => expect(box().value).toBe(''))
})

test('Esc đóng gợi ý mà không xóa chữ', async () => {
  await open('/lookup')
  fireEvent.change(box(), { target: { value: 'achie' } })
  await screen.findAllByRole('option')
  fireEvent.keyDown(box(), { key: 'Escape' })
  expect(screen.queryAllByRole('option')).toEqual([])
  expect(box().value).toBe('achie')
})

test('từ tương ứng bấm được, tra tiếp chiều kia', async () => {
  await open('/lookup?from=en&q=peace')
  await act(async () => { fireEvent.click(screen.getByRole('link', { name: 'hoà bình' })) })
  await screen.findByRole('heading', { name: 'hoà bình' })
  expect((screen.getByRole('radio', { name: 'Việt → Anh' }) as HTMLInputElement).checked).toBe(true)
})

test('không dấu thì hỏi lại, nhầm chiều thì nói rõ', async () => {
  await open('/lookup?from=vi&q=dep')
  expect(screen.getByRole('heading', { name: 'Bạn muốn tra từ nào?' })).toBeTruthy()
  expect(screen.getByRole('link', { name: 'đẹp' })).toBeTruthy()
  cleanup()
  await open('/lookup?from=vi&q=happy')
  expect(screen.getByText(/là từ tiếng Anh, nên đây là kết quả Anh → Việt/)).toBeTruthy()
})

test('bản ghi giọng người thật: phát đúng file, ghi công; địa chỉ lạ thì bỏ', async () => {
  commons = { query: { pages: [page('us', 'https://upload.wikimedia.org/run.mp3'), page('uk', 'https://evil.example/run.mp3')] } }
  await open('/lookup?from=en&q=run')
  await act(async () => { fireEvent.click(await screen.findByRole('button', { name: 'Anh–Mỹ: run' })) })
  expect(sources).toEqual(['https://upload.wikimedia.org/run.mp3'])
  expect(play).toHaveBeenCalledOnce()
  const source = screen.getByText('Dvortygirl').closest('details')!
  expect(source.open).toBe(false) // ẩn sẵn, nhưng vẫn phải có để ghi công
  expect(source.textContent).toContain('CC BY-SA 3.0')
  expect(screen.queryByRole('button', { name: 'Anh–Anh: run' })).toBeNull()
})

test('giọng ưu tiên của tiếng Anh-Mỹ không đọc tiếng Việt', async () => {
  const spoken: { lang?: string; voice?: unknown; onend?(): void }[] = []
  vi.stubGlobal('SpeechSynthesisUtterance', class { constructor(public text: string) {} })
  vi.stubGlobal('speechSynthesis', {
    getVoices: () => [{ lang: 'en-US', name: 'Google US English' }, { lang: 'vi-VN', name: 'An' }],
    speak: (speech: typeof spoken[0]) => { spoken.push(speech); speech.onend?.() }, cancel() {},
  })
  await open('/lookup?from=vi&q=học')
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Nghe: học' })) })
  expect(spoken).toMatchObject([{ lang: 'vi-VN' }])
  expect(spoken[0]!.voice).toBeUndefined()
})

test('mất mạng: báo lỗi, bấm Thử lại thì được', async () => {
  online = false
  await open('/lookup?from=en&q=quixotic')
  expect(screen.getByRole('alert').textContent).toContain('Chưa tải được từ điển')
  online = true
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Thử lại' })) })
  await screen.findByRole('heading', { name: 'quixotic' })
})

test('nhiều loại từ: mỗi lần chỉ hiện một loại, bấm nút để đổi', async () => {
  await open('/lookup?from=en&q=go')
  const names = () => screen.getAllByRole('heading', { level: 3 }).map(h => h.textContent)
  expect(names()).toEqual([expect.stringMatching(/^danh từ/)])
  fireEvent.click(screen.getByRole('radio', { name: 'nội động từ' }))
  expect(names()).toEqual([expect.stringMatching(/^nội động từ/)])
})
