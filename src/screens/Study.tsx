import { type FormEvent, useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { checkAnswer, hint } from '../answer.ts'
import { formatInterval, previewDue, type Progress, type Rating, review } from '../schedule.ts'
import { advance, localDay, type SessionCard } from '../session.ts'
import { speak, useHasEnglishVoice } from '../speech.ts'
import { loadProgress, saveReview, sessionCards } from '../store.ts'
import { Alert, useAction, useLoad } from '../useLoad.tsx'

const LABELS: Record<Rating, string> = { again: 'Quên', hard: 'Khó', good: 'Nhớ', easy: 'Dễ' }
const RATINGS = Object.keys(LABELS) as Rating[]

// Dùng làm ref: đưa tiêu điểm tới phần vừa hiện ra mà không kéo trang.
const focus = (element: HTMLElement | null) => element?.focus({ preventScroll: true })

export function Study({ mode }: { mode: 'flip' | 'type' }) {
  const { data, view } = useLoad(() => sessionCards(localDay(new Date())), [mode])
  if (view) return view
  if (!data!.length) {
    return (
      <>
        <h1>Hôm nay không còn thẻ nào</h1>
        <p>Thẻ sẽ quay lại khi đến hạn. Nếu chưa chọn bộ nào, <Link to="/decks">chọn bộ từ để học</Link>.</p>
      </>
    )
  }
  return <Session cards={data!} mode={mode} />
}

function Session({ cards, mode }: { cards: SessionCard[]; mode: 'flip' | 'type' }) {
  const [{ queue, answered, turn }, setSession] = useState({ queue: cards, answered: [] as string[], turn: 0 })
  const [notice, setNotice] = useState('')
  const card = queue[0]

  // progress là null khi bỏ qua hoặc thẻ đã bị xóa: rời buổi học, không tính là đã ôn.
  function next(progress: Progress | null, now: Date) {
    setSession({
      queue: advance(queue, progress, now),
      answered: progress ? [...answered, card.id] : answered,
      turn: turn + 1,
    })
  }

  return (
    <>
      {card && (
        <div className="actions">
          <span className="muted">{answered.length + 1} / {answered.length + queue.length}</span>
          <Link className="button push" to="/" aria-label="Thoát buổi học">✕</Link>
        </div>
      )}
      <p className="message" role="status">{notice}</p>
      {card ? (
        <Turn key={turn} card={card} typing={mode === 'type' && card.progress !== null} setNotice={setNotice} next={next} />
      ) : (
        <>
          <h1 tabIndex={-1} ref={focus}>Xong buổi học</h1>
          <p>Bạn đã ôn {new Set(answered).size} thẻ.</p>
          <Link className="button primary" to="/">Về trang chính</Link>
        </>
      )}
    </>
  )
}

type Answer = { after: Progress; forgot: boolean; now: Date; day: string }

// Một lượt ôn. Kết quả chỉ tính một lần, thử lại thì gửi đúng kết quả đó.
function Turn({ card, typing, setNotice, next }: {
  card: SessionCard; typing: boolean; setNotice(notice: string): void; next(progress: Progress | null, now: Date): void
}) {
  const { error, run } = useAction()
  const [answer, setAnswer] = useState<Answer>()
  const [settled, setSettled] = useState<{ progress: Progress | null }>()
  const sending = useRef(false) // hai lần bấm nhanh có thể tới trước khi React vẽ lại

  function rate(rating: Rating) {
    if (sending.current) return
    const now = new Date()
    setNotice('')
    send({ after: review(card.progress, rating, now), forgot: rating === 'again', now, day: localDay(now) })
  }

  function send(answer: Answer) {
    if (sending.current) return
    sending.current = true
    setAnswer(answer)
    run(async () => {
      try {
        let progress: Progress | null = answer.after
        if (await saveReview(card.id, card.progress, answer.after, answer.forgot, answer.day) === 'stale') {
          progress = await loadProgress(card.id)
          setNotice(progress
            ? 'Thẻ này vừa được ôn ở thiết bị khác, nên web lấy tiến độ mới và đi tiếp.'
            : 'Thẻ này không còn nữa, nên web bỏ qua và đi tiếp.')
        }
        if (typing) setSettled({ progress })
        else next(progress, answer.now)
      } finally {
        sending.current = false
      }
    })
  }

  return (
    <>
      {typing
        ? <TypeCard card={card} answer={answer} rate={rate} />
        : <FlipCard card={card} answered={!!answer} rate={rate} />}
      {answer && error && (
        <div className="message error" role="alert">
          <p>Chưa lưu được. {error}</p>
          <div className="actions">
            <button className="button" ref={focus} onClick={() => send(answer)}>Thử lại</button>
            <button className="button" onClick={() => next(null, answer.now)}>Bỏ qua thẻ này</button>
          </div>
        </div>
      )}
      {typing && answer && (
        <button
          className="button primary" disabled={!settled} ref={settled && focus}
          onClick={() => { setNotice(''); next(settled!.progress, answer.now) }}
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
  const due = flippedAt && previewDue(card.progress, flippedAt)
  return (
    <>
      <div className="flashcard">
        <p className="word" lang="en" id={wordId}>{card.word}</p>
        {card.ipa && <p className="muted">{card.ipa}</p>}
        <Listen card={card} />
        {flippedAt && <p tabIndex={-1} ref={focus}>{card.meaning}</p>}
        {flippedAt && card.example && <p lang="en">{card.example}</p>}
      </div>
      {due ? (
        <div className="ratings">
          {RATINGS.map(rating => (
            <button key={rating} className="button" disabled={answered} onClick={() => rate(rating)}>
              {LABELS[rating]} <small>{formatInterval(flippedAt, due[rating])}</small>
            </button>
          ))}
        </div>
      ) : (
        <button className="button primary" ref={focus} aria-describedby={wordId} onClick={() => setFlippedAt(new Date())}>
          Lật thẻ
        </button>
      )}
    </>
  )
}

function TypeCard({ card, answer, rate }: { card: SessionCard; answer?: Answer; rate(rating: Rating): void }) {
  const [typed, setTyped] = useState('')
  const [vietnamese, setVietnamese] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const shown = hint(card.word)
  const letters = [...shown].filter(c => /[\p{L}_]/u.test(c)).length

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!typed.trim()) return
    const result = checkAnswer(typed, card.word)
    setVietnamese(result === 'vietnamese')
    if (result !== 'vietnamese') return rate(result === 'correct' ? 'good' : 'again')
    input.current!.focus()
    input.current!.select()
  }

  return (
    <>
      <div className="flashcard">
        <p>{card.meaning}</p>
        {!answer && <p className="hint" role="img" aria-label={`Bắt đầu bằng ${shown[0]}, ${letters} chữ cái`}>{shown}</p>}
        <div role="status">
          {answer && (
            <>
              {answer.forgot && <p>Bạn gõ: {typed.trim() ? <span lang="en">{typed}</span> : '(để trống)'}</p>}
              <p>
                {answer.forgot ? 'Đúng: ' : 'Đúng rồi: '}
                <span className="word" lang="en">{card.word}</span> <span className="muted">{card.ipa}</span>
              </p>
              {card.example && <p lang="en">{card.example}</p>}
            </>
          )}
        </div>
        {answer && <Listen card={card} />}
      </div>
      {!answer && (
        <form onSubmit={submit}>
          <Alert error={vietnamese ? 'Có vẻ bộ gõ tiếng Việt đang bật. Tắt bộ gõ rồi gõ lại.' : undefined} />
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

function Listen({ card }: { card: SessionCard }) {
  const hasVoice = useHasEnglishVoice()
  const [failed, setFailed] = useState(false)
  if (!card.isSample && !hasVoice) return null

  function listen() {
    setFailed(false)
    speak(card).catch(() => setFailed(true))
  }

  return (
    <>
      <p><button className="button" onClick={listen}>Nghe</button></p>
      <Alert error={failed ? 'Chưa phát được âm thanh trên thiết bị này.' : undefined} />
    </>
  )
}
