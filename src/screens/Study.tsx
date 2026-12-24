import { type FormEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { checkAnswer, hint } from '../answer.ts'
import { Confetti } from '../Confetti.tsx'
import { Listen } from '../Listen.tsx'
import { Meadow } from '../Meadow.tsx'
import { Plant } from '../Plant.tsx'
import { previewDue, type Progress, type Rating, review } from '../schedule.ts'
import { advance, formatInterval, localDay, type SessionCard } from '../session.ts'
import { homeSummary, loadProgress, saveReview, sessionCards, StoreError } from '../store.ts'
import { Alert, focus, useAction, useLoad, useReloadOnReturn } from '../useLoad.tsx'

const LABELS: Record<Rating, string> = { again: 'Quên', hard: 'Khó', good: 'Nhớ', easy: 'Dễ' }
const RATINGS = Object.keys(LABELS) as Rating[]

// Sau một thẻ dài, trang còn đang cuộn xuống: đưa phần cần đọc của thẻ mới vào màn hình nếu chưa thấy.
function useInView() {
  const element = useRef<HTMLParagraphElement>(null)
  useEffect(() => { element.current!.scrollIntoView({ block: 'nearest' }) }, [])
  return element
}

export function Study({ mode }: { mode: 'flip' | 'type' }) {
  const { data, view, reloadError, reload } = useLoad(() => sessionCards(localDay(new Date())), [mode])
  if (view) return view
  if (!data!.length) return <Empty reloadError={reloadError} reload={reload} />
  return <Session cards={data!} mode={mode} />
}

// Tách riêng để chỉ màn hình này tự tải lại, không bao giờ tải lại giữa buổi học.
function Empty({ reloadError, reload }: { reloadError: ReactNode; reload(): void }) {
  useReloadOnReturn(reload)
  return (
    <>
      {reloadError}
      <h1>Hiện không còn thẻ nào cần học.</h1>
      <p>Mỗi ngày học tối đa 10 thẻ mới, chia đều cho các bộ đang học.</p>
      <p>Thẻ đã học sẽ quay lại khi đến hạn. Nếu chưa chọn bộ nào, <Link to="/decks">chọn bộ từ để học</Link>.</p>
    </>
  )
}

function Session({ cards, mode }: { cards: SessionCard[]; mode: 'flip' | 'type' }) {
  const [{ queue, answered, step }, setSession] = useState({ queue: cards, answered: [] as { id: string; rating: Rating }[], step: 0 })
  const [notice, setNotice] = useState('')
  const card = queue[0]

  // progress là null khi bỏ qua hoặc thẻ đã bị xóa: rời buổi học, không tính là đã ôn.
  function next(progress: Progress | null, { rating, now }: Answer) {
    setSession({
      queue: advance(queue, progress, now),
      answered: progress ? [...answered, { id: card.id, rating }] : answered,
      step: step + 1,
    })
  }

  return (
    <>
      <Meadow calm />
      {card && (
        <div className="actions">
          <span className="muted">{answered.length + 1} / {answered.length + queue.length}</span>
          <progress value={answered.length} max={answered.length + queue.length} aria-hidden="true" />
          <Link className="button" to="/" aria-label="Thoát buổi học">✕</Link>
        </div>
      )}
      <p className="message" role="status">{notice}</p>
      {card ? (
        <Review key={step} card={card} typing={mode === 'type' && card.progress !== null} setNotice={setNotice} next={next} />
      ) : (
        <div className="finish">
          {answered.length > 0 && <Confetti />}
          <h1 tabIndex={-1} ref={focus}>Xong buổi học</h1>
          <span data-horizon />
          <p>Bạn đã ôn {new Set(answered.map(a => a.id)).size} thẻ.</p>
          {answered.length > 0 && (
            <>
              <ul className="counts" aria-label="Số lượt ôn theo mức nhớ">
                {RATINGS.map(rating => (
                  <li key={rating} className={rating}>{LABELS[rating]} <strong>{answered.filter(a => a.rating === rating).length}</strong></li>
                ))}
              </ul>
              <GrownPlant />
            </>
          )}
          <Link className="button primary" to="/">Về trang chính</Link>
        </div>
      )}
    </>
  )
}

// Chỉ để khích lệ: mọi lượt ôn đã lưu xong, nên không tải được cây thì bỏ qua.
function GrownPlant() {
  const { data } = useLoad(() => homeSummary(localDay(new Date())), [])
  return data ? <Plant levels={data.levels} /> : null
}

type Answer = { rating: Rating; after: Progress; now: Date; day: string }

// Một lượt ôn. Kết quả chỉ tính một lần, thử lại thì gửi đúng kết quả đó.
function Review({ card, typing, setNotice, next }: {
  card: SessionCard; typing: boolean; setNotice(notice: string): void; next(progress: Progress | null, answer: Answer): void
}) {
  const { error, run } = useAction()
  const [answer, setAnswer] = useState<Answer>()
  const [settled, setSettled] = useState<{ progress: Progress | null }>()
  const sending = useRef(false) // hai lần bấm nhanh có thể tới trước khi React vẽ lại
  const wrongDay = useRef(false)
  const left = useRef(false)

  useEffect(() => {
    left.current = false // StrictMode chạy effect hai lần
    return () => { left.current = true }
  }, [])

  function rate(rating: Rating) {
    if (sending.current) return
    const now = new Date()
    setNotice('')
    send({ rating, after: review(card.progress, rating, now), now, day: localDay(now) })
  }

  function send(answer: Answer) {
    if (sending.current) return
    sending.current = true
    setAnswer(answer)
    run(async () => {
      try {
        const { after } = answer
        const result = await saveReview(card.id, card.progress, after, answer.rating === 'again', answer.day).catch(e => {
          // Hết phiên thì trang giới thiệu đã nói.
          if (left.current && !(e instanceof StoreError && e.code === 'signed_out')) {
            window.alert('Lượt ôn vừa rồi có thể chưa lưu được. Nếu chưa, thẻ sẽ hiện lại ở buổi học sau.')
          }
          throw e
        })
        let progress: Progress | null = after
        if (result === 'stale') {
          progress = await loadProgress(card.id)
          // Trùng với kết quả vừa gửi: lần gửi trước đã lưu được, chỉ mất câu trả lời.
          const ours = progress?.reviews === after.reviews && progress.dueAt.getTime() === after.dueAt.getTime()
          if (!progress) setNotice('Thẻ này không còn nữa, nên web bỏ qua và đi tiếp.')
          else if (!ours) setNotice('Thẻ này đã được ôn ở nơi khác, nên web lấy tiến độ mới và đi tiếp.')
        }
        if (typing) setSettled({ progress })
        else next(progress, answer)
      } catch (e) {
        wrongDay.current = e instanceof StoreError && e.code === 'bad_day'
        throw e
      } finally {
        sending.current = false
      }
    })
  }

  // Sai ngày thì chưa lưu gì, và kết quả cũ tính theo giờ sai: tính lại theo giờ đã chỉnh.
  const retry = (answer: Answer) => wrongDay.current ? rate(answer.rating) : send(answer)

  return (
    <>
      {typing
        ? <TypeCard card={card} answer={answer} rate={rate} />
        : <FlipCard card={card} answered={!!answer} rate={rate} />}
      {answer && error && (
        <div className="message error" role="alert">
          <p>Chưa lưu được. {error}</p>
          <div className="actions">
            <button className="button" ref={focus} onClick={() => retry(answer)}>Thử lại</button>
            <button className="button" onClick={() => next(null, answer)}>Bỏ qua thẻ này</button>
          </div>
        </div>
      )}
      {typing && answer && (
        <button
          className="button primary" disabled={!settled} ref={settled && focus}
          onClick={() => { setNotice(''); next(settled!.progress, answer) }}
        >
          Tiếp tục
        </button>
      )}
    </>
  )
}

function FlipCard({ card, answered, rate }: { card: SessionCard; answered: boolean; rate(rating: Rating): void }) {
  const [flippedAt, setFlippedAt] = useState<Date>()
  const wordId = useId()
  const word = useInView()
  const due = flippedAt && previewDue(card.progress, flippedAt)

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (answered || event.repeat || event.ctrlKey || event.altKey || event.metaKey) return
      const rating = RATINGS[Number(event.key) - 1]
      if (flippedAt && rating) rate(rating)
      // Nút đang có tiêu điểm thì tự nhận Space.
      if (!flippedAt && event.key === ' ' && !(event.target as Element).closest('button')) {
        event.preventDefault()
        setFlippedAt(new Date())
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <>
      <div className={flippedAt ? 'flashcard flipped' : 'flashcard'} data-word={card.word}>
        <p className="word" lang="en" id={wordId} ref={word}>{card.word}</p>
        {card.ipa && <p className="ipa">{card.ipa}</p>}
        <Listen card={card} />
        {flippedAt && <p className="meaning" tabIndex={-1} ref={focus}>{card.meaning}</p>}
        {flippedAt && card.example && <p lang="en">{card.example}</p>}
      </div>
      {due ? (
        <div className="ratings">
          {RATINGS.map(rating => (
            <button key={rating} className={`button ${rating}`} disabled={answered} onClick={() => rate(rating)}>
              {LABELS[rating]} <small>{formatInterval(flippedAt, due[rating])}</small>
            </button>
          ))}
        </div>
      ) : (
        <button className="button primary" ref={focus} aria-describedby={wordId} onClick={() => setFlippedAt(new Date())}>
          Lật thẻ
        </button>
      )}
      <p className="keys muted">Phím tắt: Space để lật, 1 đến 4 để chọn mức nhớ.</p>
    </>
  )
}

function TypeCard({ card, answer, rate }: { card: SessionCard; answer?: Answer; rate(rating: Rating): void }) {
  const [typed, setTyped] = useState('')
  const [wrong, setWrong] = useState(false)
  const [reminders, setReminders] = useState(0) // số lần nhắc tắt bộ gõ tiếng Việt
  const input = useRef<HTMLInputElement>(null)
  const meaning = useInView()
  const shown = hint(card.word)
  const letters = [...shown].filter(c => /[\p{L}_]/u.test(c)).length

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!typed.trim()) return
    const result = checkAnswer(typed, card.word)
    setWrong(result === 'wrong')
    if (result !== 'vietnamese') return rate(result === 'correct' ? 'good' : 'again')
    setReminders(reminders + 1)
    input.current!.focus()
    input.current!.select()
  }

  return (
    <>
      <div className="flashcard">
        <p className="meaning" ref={meaning}>{card.meaning}</p>
        {!answer && <p className="hint" role="img" aria-label={`Bắt đầu bằng ${shown[0]}, ${letters} chữ cái`}>{shown}</p>}
        <div role="status">
          {answer && (
            <>
              {answer.rating === 'again' && <p>{wrong && 'Sai. '}Bạn gõ: {typed.trim() ? <span lang="en">{typed}</span> : '(để trống)'}</p>}
              <p>
                {answer.rating === 'again' ? 'Đúng: ' : 'Đúng rồi: '}
                <span className="word" lang="en">{card.word}</span> <span className="ipa">{card.ipa}</span>
              </p>
              {card.example && <p lang="en">{card.example}</p>}
            </>
          )}
        </div>
        <Listen card={card} hidden={!answer} />
      </div>
      {!answer && (
        <form onSubmit={submit}>
          {/* key: nhắc lần nữa thì là phần tử mới, để trình đọc màn hình đọc lại */}
          <Alert key={reminders} error={reminders ? 'Có vẻ bộ gõ tiếng Việt đang bật. Tắt bộ gõ rồi gõ lại.' : undefined} />
          <label className="field">
            Từ tiếng Anh
            {/* Tắt mọi gợi ý để bàn phím không nhắc đáp án. */}
            <input
              className="input" ref={input} autoFocus required value={typed} onChange={e => setTyped(e.target.value)}
              lang="en" autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false}
            />
          </label>
          <div className="actions">
            <button className="button primary">Trả lời</button>
            <button className="button" type="button" onClick={() => rate('again')}>Không nhớ</button>
          </div>
        </form>
      )}
    </>
  )
}
