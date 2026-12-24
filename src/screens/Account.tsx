import { useState } from 'react'
import { deleteAccount, type Learner, signOut } from '../store.ts'
import { currentHours, currentTheme, effectsOn, type Hours, setEffects, setHours, setTheme, type Theme } from '../theme.ts'
import { Alert, useAction } from '../useLoad.tsx'

const THEMES: [Theme, string][] = [[null, 'Theo giờ'], ['light', 'Sáng'], ['dusk', 'Hoàng hôn'], ['dark', 'Tối']]
const PERIODS: [keyof Hours, string][] = [['day', 'Sáng từ'], ['dusk', 'Hoàng hôn từ'], ['night', 'Đêm từ']]

export function Account({ learner }: { learner: Learner }) {
  const { busy, error, run } = useAction()
  // Xong thì onLearnerChange đưa về trang giới thiệu, không cần chuyển trang ở đây.
  const remove = () => {
    if (!confirm('Xóa tài khoản sẽ mất toàn bộ bộ riêng và toàn bộ tiến độ học của bạn. Không thể khôi phục. Xóa?')) return
    run(deleteAccount)
  }
  return (
    <>
      <h1>Tài khoản</h1>
      <Scenery />
      <p>Đăng nhập bằng <strong>{learner.email}</strong></p>
      <Alert error={error} />
      <div className="actions">
        <button className="button" disabled={busy} onClick={() => run(signOut)}>Đăng xuất</button>
        <button className="button danger" disabled={busy} onClick={remove}>Xóa tài khoản</button>
      </div>
    </>
  )
}

// Cảnh nền và hiệu ứng, lưu trên từng thiết bị.
function Scenery() {
  const [theme, pickTheme] = useState(currentTheme)
  const [hours, setDraft] = useState(currentHours)
  const [wrong, setWrong] = useState(false)
  const [effects, pickEffects] = useState(effectsOn)
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  function save(next: Hours) {
    setDraft(next)
    setWrong(!setHours(next))
  }
  function reset() {
    setHours(null)
    setDraft(currentHours())
    setWrong(false)
  }

  return (
    <div className="panel settings">
      <fieldset className="chips">
        <legend>Nền trên thiết bị này</legend>
        {THEMES.map(([value, label]) => (
          <label key={label}>
            <input type="radio" name="theme" checked={value === theme} onChange={() => { setTheme(value); pickTheme(value) }} />
            {label}
          </label>
        ))}
      </fieldset>
      {theme === null && (
        <fieldset className="hours">
          <legend>Giờ đổi cảnh</legend>
          {PERIODS.map(([period, label]) => (
            <label key={period} className="field">
              {label}
              <input className="input" type="time" value={hours[period]} onChange={e => save({ ...hours, [period]: e.target.value })} />
            </label>
          ))}
          <button className="button" type="button" onClick={reset}>Dùng giờ mặc định</button>
          <Alert error={wrong ? 'Chưa lưu. Giờ phải điền đủ và tăng dần: sáng, hoàng hôn, rồi đêm.' : undefined} />
        </fieldset>
      )}
      <fieldset className="chips">
        <legend>Gió, mây và chim</legend>
        {([[true, 'Bật'], [false, 'Tắt']] as const).map(([value, label]) => (
          <label key={label}>
            <input type="radio" name="effects" checked={value === effects} onChange={() => { setEffects(value); pickEffects(value) }} />
            {label}
          </label>
        ))}
      </fieldset>
      {still && <p className="muted">Máy đang bật giảm chuyển động nên cảnh đứng yên.</p>}
    </div>
  )
}
