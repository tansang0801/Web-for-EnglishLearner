import { type FormEvent, Fragment, type ReactNode, useEffect, useId, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { checkAnswer, hint } from '../answer.ts'
import { Confetti } from '../Confetti.tsx'
import { Icon } from '../Icon.tsx'
import { choiceRating, type Exercise, exercise } from '../ladder.ts'
import { Listen } from '../Listen.tsx'
import { Meadow } from '../Meadow.tsx'
import { Plant } from '../Plant.tsx'
import { WordClass } from '../WordClass.tsx'
import { previewDue, type Progress, type Rating, review } from '../schedule.ts'
import { advance, type Choice, formatInterval, localDay, type SessionCard } from '../session.ts'
import { useHasEnglishVoice } from '../speech.ts'
import { choices, homeSummary, loadProgress, saveReview, sessionCards, StoreError } from '../store.ts'
import { Alert, focus, useAction, useLoad, useReloadOnReturn } from '../useLoad.tsx'

const LABELS: Record<Rating, string> = { again: 'Quên', hard: 'Khó', good: 'Nhớ', easy: 'Dễ' }
const RATINGS = Object.keys(LABELS) as Rating[]

// Sau một thẻ dài, trang còn đang cuộn xuống: đưa phần cần đọc của thẻ mới vào màn hình nếu chưa thấy.
function useInView() {
  const element = useRef<HTMLParagraphElement>(null)
  useEffect(() => { element.current!.scrollIntoView({ block: 'nearest' }) }, [])
  return element
}

type Mode = 'flip' | 'type' | 'ladder'
type Others = Record<string, Choice[]>

async function load(mode: Mode) {
  const cards = await sessionCards(localDay(new Date()))
  const others: Others = mode === 'ladder' && cards.length ? await choices(cards.map(card => card.id)) : {}
  return { cards, others }
}

export function Study({ mode }: { mode: Mode }) {
  const { data, view, reloadError, reload } = useLoad(() => load(mode), [mode])
  if (view) return view
  if (!data!.cards.length) return <Empty reloadError={reloadError} reload={reload} />
  return <Session {...data!} mode={mode} />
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

function Session({ cards, others, mode }: { cards: SessionCard[]; others: Others; mode: Mode }) {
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
        <Review key={step} card={card} mode={mode} others={others[card.id] ?? []} setNotice={setNotice} next={next} />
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
function Review({ card, mode, others, setNotice, next }: {
  card: SessionCard; mode: Mode; others: Choice[]; setNotice(notice: string): void; next(progress: Progress | null, answer: Answer): void
}) {
  const hasVoice = useHasEnglishVoice()
  // Giọng tải chậm thì tính lại dạng bài, còn thì giữ nguyên đáp án đã trộn.
  const task = useMemo<Exercise>(() => {
    if (mode === 'ladder') return exercise(card, others, card.isSample || hasVoice)
    return { kind: mode === 'type' && card.progress !== null ? 'type' : 'flip' }
  }, [hasVoice])
  const stays = task.kind !== 'flip' // lật thẻ tự đi tiếp, bài khác ở lại để xem đáp án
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
        if (stays) setSettled({ progress })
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
      {task.kind === 'flip' && <FlipCard card={card} answered={!!answer} rate={rate} />}
      {(task.kind === 'type' || task.kind === 'dictation') && (
        <TypeCard card={card} sentence={task.kind === 'dictation' ? task : undefined} answer={answer} rate={rate} />
      )}
      {'options' in task && <ChoiceCard card={card} task={task} answer={answer} rate={rate} />}
      {answer && error && (
        <div className="message error" role="alert">
          <p>Chưa lưu được. {error}</p>
          <div className="actions">
            <button className="button" ref={focus} onClick={() => retry(answer)}>Thử lại</button>
            <button className="button" onClick={() => next(null, answer)}>Bỏ qua thẻ này</button>
          </div>
        </div>
      )}
      {stays && answer && (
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
        {(card.ipa || card.word_class) && <p><span className="ipa">{card.ipa}</span> <WordClass value={card.word_class} /></p>}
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

type Sentence = { sentence: string; parts: string[] }

const Gapped = ({ parts }: { parts: string[] }) => (
  <>{parts.map((part, i) => <Fragment key={i}>{i > 0 && <span className="gap"><span className="hidden">chỗ trống</span></span>}{part}</Fragment>)}</>
)

// Câu của bộ mẫu có bản đọc sẵn; câu của bộ riêng đọc bằng giọng trình duyệt.
const ListenSentence = ({ card, sentence, hidden }: { card: SessionCard; sentence: string; hidden?: boolean }) =>
  <Listen card={{ id: card.id, word: sentence, isSample: card.isSample, narrated: true }} label="Nghe câu" hidden={hidden} />

function TypeCard({ card, sentence, answer, rate }: { card: SessionCard; sentence?: Sentence; answer?: Answer; rate(rating: Rating): void }) {
  const hasVoice = useHasEnglishVoice()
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
        {sentence && !answer
          ? <>
              <p className="sentence" lang="en" ref={meaning}><Gapped parts={sentence.parts} /></p>
              {hasVoice || card.isSample ? <ListenSentence card={card} sentence={sentence.sentence} /> : <p>{card.meaning}</p>}
            </>
          : <p className="meaning" ref={meaning}>{card.meaning}</p>}
        {!answer && <p className="hint" role="img" aria-label={`Bắt đầu bằng ${shown[0]}, ${letters} chữ cái`}>{shown}</p>}
        <div role="status">
          {answer && (
            <>
              {answer.rating === 'again' && <p>{wrong && 'Sai. '}Bạn gõ: {typed.trim() ? <span lang="en">{typed}</span> : '(để trống)'}</p>}
              <p>
                {answer.rating === 'again' ? 'Đúng: ' : 'Đúng rồi: '}
                <span className="word" lang="en">{card.word}</span> <span className="ipa">{card.ipa}</span> <WordClass value={card.word_class} />
              </p>
              {(sentence?.sentence || card.example) && <p lang="en">{sentence?.sentence || card.example}</p>}
            </>
          )}
        </div>
        <Listen card={card} hidden={!answer} />
        {sentence && answer && <ListenSentence card={card} sentence={sentence.sentence} />}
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

type ChoiceTask = Extract<Exercise, { options: Choice[] }>
const PROMPTS: Record<ChoiceTask['kind'], string> = {
  'listen-meaning': 'Nghe rồi chọn nghĩa đúng',
  'listen-word': 'Nghe rồi chọn từ đúng',
  'meaning-word': 'Chọn từ đúng với nghĩa',
  cloze: 'Chọn từ điền vào chỗ trống',
}

function ChoiceCard({ card, task, answer, rate }: { card: SessionCard; task: ChoiceTask; answer?: Answer; rate(rating: Rating): void }) {
  const [picked, setPicked] = useState<Choice>()
  const prompt = useInView()
  const side = task.kind === 'listen-meaning' ? 'meaning' : 'word'
  const heard = task.kind === 'listen-meaning' || task.kind === 'listen-word'
  const right = picked?.word === card.word

  function choose(option: Choice) {
    if (picked) return
    setPicked(option)
    rate(choiceRating(card.progress, option.word === card.word, new Date()))
  }

  return (
    <>
      <div className="flashcard">
        <p className="muted" id="prompt" ref={prompt}>{PROMPTS[task.kind]}</p>
        {task.kind === 'meaning-word' && <p className="meaning">{card.meaning}</p>}
        {task.kind === 'cloze' && !answer && <p className="sentence" lang="en"><Gapped parts={task.parts} /></p>}
        {answer && (
          <>
            <p><span className="word" lang="en">{card.word}</span> <span className="ipa">{card.ipa}</span> <WordClass value={card.word_class} /></p>
            {task.kind !== 'meaning-word' && <p>{card.meaning}</p>}
            {(task.kind === 'cloze' ? task.sentence : card.example) && <p lang="en">{task.kind === 'cloze' ? task.sentence : card.example}</p>}
          </>
        )}
        <Listen card={card} hidden={!heard && !answer} />
        {task.kind === 'cloze' && answer && <ListenSentence card={card} sentence={task.sentence} />}
      </div>
      <ul className="options" aria-labelledby="prompt">
        {task.options.map(option => {
          const correct = picked && option.word === card.word
          return (
            <li key={option.word}>
              {/* aria-disabled chứ không disabled, để bàn phím không mất chỗ đang đứng. */}
              <button className={correct ? 'tile right' : option === picked ? 'tile missed' : 'tile'} lang={side === 'word' ? 'en' : undefined}
                aria-disabled={!!picked} onClick={() => choose(option)}>
                {option[side]}{correct && <Icon name="check" />}
              </button>
            </li>
          )
        })}
      </ul>
      <div role="status">
        {picked && <p className={right ? 'verdict good' : 'verdict again'}>{right ? 'Đúng rồi.' : 'Chưa đúng.'}</p>}
      </div>
    </>
  )
}
