import { Link } from 'react-router'
import { Icon } from '../Icon.tsx'
import { Meadow } from '../Meadow.tsx'
import { Plant } from '../Plant.tsx'
import { forecast, formatInterval, localDay, nextReview, weekOf } from '../session.ts'
import { homeSummary } from '../store.ts'
import { useLoad, useReloadOnReturn } from '../useLoad.tsx'
import { DeckCover } from './Decks.tsx'

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']

export function Home() {
  const { data, view, reloadError, reload } = useLoad(() => homeSummary(localDay(new Date())), [])
  useReloadOnReturn(reload)
  if (view) return view
  const { streak, levels, due, fresh, decks, studied, upcoming } = data!
  const biggest = Math.max(...levels, 1) // 1 để mọi mức bằng 0 không chia cho 0
  const now = new Date()
  const today = localDay(now)
  const next = nextReview(upcoming)
  const links = (
    <div className="actions">
      <Link className="button" to="/decks">Tạo bộ từ</Link>
      <Link className="button" to="/decks">Xem bộ mẫu</Link>
    </div>
  )
  return (
    <>
      <Meadow />
      {reloadError}
      <section className="today">
        <div>
          {decks.length === 0 ? (
            <>
              <h1>Bạn đang không học bộ nào. Chọn một bộ để bắt đầu.</h1>
              <div data-horizon>{links}</div>
            </>
          ) : (
            <>
              {due + fresh === 0 ? (
                <>
                  <h1>Hiện không còn thẻ nào cần học.</h1>
                  <span data-horizon />
                  {next && <p>Lượt ôn tiếp theo: {formatInterval(now, next.at)} nữa, {next.count} thẻ.</p>}
                  <div className="actions"><Link className="button primary" to="/practice">Luyện thêm</Link></div>
                </>
              ) : (
                <>
                  <h1>{due} thẻ đến hạn, {fresh} thẻ mới</h1>
                  <div className="actions" data-horizon>
                    <Link className="button primary" to="/study/ladder">Học theo bậc</Link>
                    <Link className="button" to="/study/flip">Lật thẻ</Link>
                    <Link className="button" to="/study/type">Gõ từ</Link>
                  </div>
                </>
              )}
              <p>Mỗi ngày học tối đa 10 thẻ mới, chia đều cho các bộ đang học.</p>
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
          {decks.length > 0 && <Forecast counts={forecast(due, upcoming, now)} weekday={now.getDay()} />}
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

function Forecast({ counts, weekday }: { counts: number[]; weekday: number }) {
  const most = Math.max(...counts, 1)
  return (
    <section className="panel forecast">
      <h2 id="forecast">Thẻ đến hạn trong 7 ngày tới</h2>
      <ul aria-labelledby="forecast">
        {counts.map((count, i) => (
          <li key={i}>
            <span>{i === 0 ? 'Hôm nay' : WEEKDAYS[(weekday + i + 6) % 7]}</span>{' '}
            <strong>{count}<span className="hidden"> thẻ</span></strong>
            <span className="column" aria-hidden="true" style={{ height: `${(count / most) * 7}rem` }} />
          </li>
        ))}
      </ul>
    </section>
  )
}
