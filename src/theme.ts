export type Theme = 'light' | 'dusk' | 'dark' | null // null: theo giờ
export type Sky = 'day' | 'dusk' | 'night'
export type Hours = { day: string; dusk: string; night: string } // giờ bắt đầu, dạng HH:MM

export const DEFAULT_HOURS: Hours = { day: '05:00', dusk: '16:00', night: '18:30' }

// Trình duyệt có thể chặn lưu: đọc không được thì coi như chưa chọn, ghi không được thì thôi.
const read = (key: string) => { try { return localStorage.getItem(key) } catch { return null } }
function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch { /* vẫn đổi cho lần mở này */ }
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/
const valid = (h: Hours) =>
  [h.day, h.dusk, h.night].every(t => typeof t === 'string' && TIME.test(t)) && h.day < h.dusk && h.dusk < h.night

export function currentHours(): Hours {
  try {
    const hours = JSON.parse(read('hours')!)
    if (valid(hours)) return hours
  } catch { /* hỏng thì dùng mặc định */ }
  return DEFAULT_HOURS
}

export function setHours(hours: Hours | null): boolean {
  if (hours && !valid(hours)) return false
  write('hours', hours && JSON.stringify(hours))
  applyTheme()
  return true
}

export function skyAt(date: Date, { day, dusk, night } = currentHours()): Sky {
  const now = date.toTimeString().slice(0, 5)
  return now >= day && now < dusk ? 'day' : now >= dusk && now < night ? 'dusk' : 'night'
}

export const currentTheme = () => read('theme') as Theme

// index.html làm y vậy trước khi vẽ, để trang không chớp sai cảnh.
export function applyTheme(theme = currentTheme()) {
  const sky: Sky = theme === 'light' ? 'day' : theme === 'dark' ? 'night' : theme === 'dusk' ? 'dusk' : skyAt(new Date())
  const { dataset } = document.documentElement
  dataset.sky = sky
  dataset.theme = sky === 'night' ? 'dark' : 'light'
}

export function setTheme(theme: Theme) {
  write('theme', theme)
  applyTheme(theme)
}

// Đang mở mà qua mốc giờ thì đổi cảnh.
export function followClock() {
  applyTheme()
  setInterval(() => applyTheme(), 30_000)
}

export const effectsOn = () => read('effects') !== 'off'
export const setEffects = (on: boolean) => write('effects', on ? null : 'off')
