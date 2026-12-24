import { Link } from 'react-router'
import { Icon } from '../Icon.tsx'
import { Plant } from '../Plant.tsx'
import { localDay, weekOf } from '../session.ts'
import { homeSummary } from '../store.ts'
import { useLoad, useReloadOnReturn } from '../useLoad.tsx'
import { DeckCover } from './Decks.tsx'

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']

export function Home() {
  const { data, view, reloadError, reload } = useLoad(() => homeSummary(localDay(new Date())), [])
  useReloadOnReturn(reload)
  if (view) return view
  const { streak, levels, due, fresh, decks, studied } = data!
  const biggest = Math.max(...levels, 1) // 1 để mọi mức bằng 0 không chia cho 0
  const today = localDay(new Date())
  const links = (
    <div className="actions">
      <Link className="button" to="/decks">Tạo bộ từ</Link>
      <Link className="button" to="/decks">Xem bộ mẫu</Link>
    </div>
  )
  return (
    <>
      {reloadError}
      <section className="hero">
        <div>
          {decks.length === 0 ? (
            <>
              <h1>Bạn đang không học bộ nào. Chọn một bộ để bắt đầu.</h1>
              {links}
            </>
          ) : (
            <>
              {due + fresh === 0 ? <h1>Hiện không còn thẻ nào cần học.</h1> : (
                <>
                  <h1>{due} thẻ đến hạn, {fresh} thẻ mới</h1>
                  <div className="actions">
                    <Link className="button primary" to="/study/flip">Lật thẻ</Link>
                    <Link className="button" to="/study/type">Gõ từ</Link>
                  </div>
                </>
              )}
              <p className="muted">Mỗi ngày học tối đa 10 thẻ mới, chia đều cho các bộ đang học.</p>
            </>
          )}
        </div>
        <Plant levels={levels} />
      </section>
      {/* Ngừng học vẫn giữ tiến độ, nên chuỗi và các mức vẫn hiện. */}
      {(decks.length > 0 || levels.some(Boolean)) && (
        <div className="stats">
          <section className="panel streak">
            <Icon name="flame" />
            <h2>Chuỗi: {streak} ngày</h2>
            <ul className="week" aria-label="Tuần này">
              {weekOf(today).map((day, i) => (
                <li key={day} className={studied.includes(day) ? 'done' : undefined} aria-current={day === today ? 'date' : undefined}>
                  {WEEKDAYS[i]}{studied.includes(day) && <><span className="hidden"> đã học</span><Icon name="check" /></>}
                </li>
              ))}
            </ul>
          </section>
          <section className="panel">
            <h2>Độ thuộc</h2>
            <ul className="levels">
              {levels.map((count, i) => (
                <li key={i} className="level">
                  <span>Mức {i + 1}: {count} thẻ</span>
                  <span className="bar" aria-hidden="true"><span style={{ width: `${(count / biggest) * 100}%` }} /></span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
      {decks.length > 0 && (
        <>
          <div className="heading">
            <h2>Đang học</h2>
            {links}
          </div>
          <ul className="decks">
            {decks.map(deck => (
              <li key={deck.id}>
                <DeckCover deck={deck} />
                <h3><Link to={`/decks/${deck.id}`}>{deck.name}</Link></h3>
                <p className="muted">{deck.isSample ? 'Bộ mẫu' : 'Bộ riêng'} · {deck.waiting} thẻ cần học hôm nay</p>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}
