import { useState } from 'react'
import { deleteAccount, type Learner, signOut } from '../store.ts'
import { currentTheme, setTheme, type Theme } from '../theme.ts'
import { Alert, useAction } from '../useLoad.tsx'

const THEMES: [Theme, string][] = [['light', 'Sáng'], ['dark', 'Tối'], [null, 'Theo máy']]

export function Account({ learner }: { learner: Learner }) {
  const { busy, error, run } = useAction()
  const [theme, pickTheme] = useState(currentTheme)
  // Xong thì onLearnerChange đưa về trang giới thiệu, không cần chuyển trang ở đây.
  const remove = () => {
    if (!confirm('Xóa tài khoản sẽ mất toàn bộ bộ riêng và toàn bộ tiến độ học của bạn. Không thể khôi phục. Xóa?')) return
    run(deleteAccount)
  }
  return (
    <>
      <h1>Tài khoản</h1>
      <fieldset className="chips panel">
        <legend>Nền trên thiết bị này</legend>
        {THEMES.map(([value, label]) => (
          <label key={label}>
            <input type="radio" name="theme" checked={value === theme} onChange={() => { setTheme(value); pickTheme(value) }} />
            {label}
          </label>
        ))}
      </fieldset>
      <p>Đăng nhập bằng <strong>{learner.email}</strong></p>
      <Alert error={error} />
      <div className="actions">
        <button className="button" disabled={busy} onClick={() => run(signOut)}>Đăng xuất</button>
        <button className="button danger" disabled={busy} onClick={remove}>Xóa tài khoản</button>
      </div>
    </>
  )
}
