export type Theme = 'light' | 'dark' | null // null: theo máy

const stored = () => { try { return localStorage.getItem('theme') as Theme } catch { return null } } // trình duyệt có thể chặn lưu
const system = () => matchMedia('(prefers-color-scheme: dark)')

// index.html làm y vậy trước khi vẽ, để trang không chớp nền sáng.
export function applyTheme(theme = stored()) {
  document.documentElement.dataset.theme = theme ?? (system().matches ? 'dark' : 'light')
}

export function setTheme(theme: Theme) {
  try {
    if (theme) localStorage.setItem('theme', theme)
    else localStorage.removeItem('theme')
  } catch { /* không lưu được thì vẫn đổi cho lần mở này */ }
  applyTheme(theme)
}

export const currentTheme = stored
export const followSystem = () => system().addEventListener('change', () => applyTheme())
