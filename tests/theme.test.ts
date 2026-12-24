// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { applyTheme, currentHours, DEFAULT_HOURS, effectsOn, setEffects, setHours, setTheme, skyAt, type Theme } from '../src/theme.ts'

const at = (time: string) => new Date(`2026-12-24T${time}:00+07:00`)
const shown = () => [document.documentElement.dataset.sky, document.documentElement.dataset.theme]

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => {
  vi.useRealTimers()
  localStorage.clear()
})

test('mốc đổi buổi mặc định', () => {
  const times = ['04:59', '05:00', '15:59', '16:00', '18:29', '18:30', '00:00']
  expect(times.map(t => skyAt(at(t)))).toEqual(['night', 'day', 'day', 'dusk', 'dusk', 'night', 'night'])
})

test('giờ tự chỉnh: lưu được và dùng để tính buổi', () => {
  expect(setHours({ day: '06:30', dusk: '17:00', night: '21:00' })).toBe(true)
  expect(currentHours()).toEqual({ day: '06:30', dusk: '17:00', night: '21:00' })
  expect(['06:29', '06:30', '17:00', '21:00'].map(t => skyAt(at(t)))).toEqual(['night', 'day', 'dusk', 'night'])
  expect(setHours(null)).toBe(true)
  expect(currentHours()).toEqual(DEFAULT_HOURS)
})

test('giờ không tăng dần hoặc bỏ trống: không lưu', () => {
  setHours({ day: '06:00', dusk: '17:00', night: '20:00' })
  for (const bad of [
    { day: '17:00', dusk: '17:00', night: '20:00' },
    { day: '06:00', dusk: '21:00', night: '20:00' },
    { day: '', dusk: '17:00', night: '20:00' },
  ]) expect(setHours(bad)).toBe(false)
  expect(currentHours().day).toBe('06:00')
})

test('dữ liệu giờ bị hỏng: dùng giờ mặc định', () => {
  for (const bad of ['{', 'null', '5', '{"day":"25:00","dusk":"26:00","night":"27:00"}', '{"day":1,"dusk":2,"night":3}']) {
    localStorage.setItem('hours', bad)
    expect(currentHours()).toEqual(DEFAULT_HOURS)
  }
})

test('lựa chọn nền đè lên đồng hồ; không chọn thì theo giờ', () => {
  vi.setSystemTime(at('12:00'))
  const seen = ([null, 'light', 'dusk', 'dark'] as Theme[]).map(theme => { setTheme(theme); return shown() })
  expect(seen).toEqual([['day', 'light'], ['day', 'light'], ['dusk', 'light'], ['night', 'dark']])
  vi.setSystemTime(at('23:00'))
  setTheme(null)
  expect(shown()).toEqual(['night', 'dark'])
})

test('hiệu ứng: mặc định bật, tắt thì nhớ', () => {
  expect(effectsOn()).toBe(true)
  setEffects(false)
  expect(effectsOn()).toBe(false)
  setEffects(true)
  expect(effectsOn()).toBe(true)
})

test('script trong index.html cho cùng cảnh với theme.ts, để trang không chớp', () => {
  const script = readFileSync('index.html', 'utf8').match(/<script>([\s\S]*?)<\/script>/)![1]
  const settings: [string | null, string | null][] = [
    [null, null], ['light', null], ['dusk', null], ['dark', null],
    [null, '{"day":"09:00","dusk":"10:00","night":"11:00"}'], [null, '{"day":"11:00","dusk":"10:00","night":"09:00"}'], [null, '{'],
  ]
  for (const [theme, hours] of settings) {
    for (const time of ['04:59', '05:00', '09:30', '16:00', '18:30']) {
      localStorage.clear()
      if (theme) localStorage.setItem('theme', theme)
      if (hours) localStorage.setItem('hours', hours)
      vi.setSystemTime(at(time))
      new Function(script)()
      const first = shown()
      applyTheme()
      expect(first, `${theme} ${hours} ${time}`).toEqual(shown())
    }
  }
})
