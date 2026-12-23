import { Link } from 'react-router'
import { localDay } from '../session.ts'
import { homeSummary } from '../store.ts'
import { useLoad, useReloadOnReturn } from '../useLoad.tsx'

export function Home() {
  const { data, view, reloadError, reload } = useLoad(() => homeSummary(localDay(new Date())), [])
  useReloadOnReturn(reload)
  if (view) return view
  const { streak, levels, due, fresh, decks } = data!
  const biggest = Math.max(...levels, 1) // 1 để mọi mức bằng 0 không chia cho 0
  return (
    <>
      <h1>Trang chính</h1>
      {reloadError}
      {decks.length === 0 && <p>Bạn đang không học bộ nào. Chọn một bộ để bắt đầu.</p>}
      {/* Ngừng học vẫn giữ tiến độ, nên chuỗi và các mức vẫn hiện. */}
      {(decks.length > 0 || levels.some(Boolean)) && (
        <>
          <p>Chuỗi: {streak} ngày</p>
          <h2>Độ thuộc</h2>
          <ul className="list">
            {levels.map((count, i) => (
              <li key={i} className="level">
                <span>Mức {i + 1}: {count} thẻ</span>
                <span className="bar" aria-hidden="true"><span style={{ width: `${(count / biggest) * 100}%` }} /></span>
              </li>
            ))}
          </ul>
          {decks.length === 0 ? null : due + fresh === 0 ? (
            <p>Hiện không còn thẻ nào cần học.</p>
          ) : (
            <>
              <p>{due} thẻ đến hạn · {fresh} thẻ mới</p>
              <div className="actions">
                <Link className="button primary" to="/study/flip">Lật thẻ</Link>
                <Link className="button primary" to="/study/type">Gõ từ</Link>
              </div>
            </>
          )}
          {decks.length > 0 && <p className="muted">Mỗi ngày học tối đa 10 thẻ mới, chia đều cho các bộ đang học.</p>}
        </>
      )}
      {decks.length > 0 && (
        <>
          <h2>Đang học</h2>
          <ul className="list">
            {decks.map(deck => (
              <li key={deck.id}>
                <p><Link to={`/decks/${deck.id}`}>{deck.name}</Link></p>
                <p className="muted">{deck.isSample ? 'Bộ mẫu' : 'Bộ riêng'} · {deck.waiting} thẻ cần học hôm nay</p>
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="actions">
        <Link className="button" to="/decks">Tạo bộ từ</Link>
        <Link className="button" to="/decks">Xem bộ mẫu</Link>
      </div>
    </>
  )
}
