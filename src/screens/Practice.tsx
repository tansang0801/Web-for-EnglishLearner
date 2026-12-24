import { type ReactNode, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { Confetti } from '../Confetti.tsx'
import { Icon } from '../Icon.tsx'
import { Meadow } from '../Meadow.tsx'
import { Listen } from '../Listen.tsx'
import { makeQuiz, MIN_CARDS, pickCards, type Question, shuffle } from '../practice.ts'
import { useHasEnglishVoice } from '../speech.ts'
import { type Card, type Deck, getDeck, listDecks } from '../store.ts'
import { focus, useLoad } from '../useLoad.tsx'
import { DeckCover } from './Decks.tsx'

// Luyện thêm không gọi saveReview: đoán trúng không phải là nhớ, nên không được đổi lịch ôn.
export function Practice() {
  const { data, view } = useLoad(listDecks, [])
  if (view) return view
  const decks = data!.filter(deck => deck.enrolled && deck.cardCount >= MIN_CARDS)
  return (
    <>
      <h1>Luyện thêm</h1>
      <p className="muted">Luyện bao nhiêu cũng được. Kết quả không tính vào độ thuộc và lịch ôn.</p>
      {decks.length === 0 && (
        <>
          <p>Bạn chưa học bộ nào có từ {MIN_CARDS} thẻ trở lên.</p>
          <Link className="button primary" to="/decks">Chọn bộ từ</Link>
        </>
      )}
      <ul className="practice">
        {decks.map(deck => (
          <li key={deck.id}>
            <DeckCover deck={deck} />
            <div>
              <h2 id={`practice-${deck.id}`}>{deck.name}</h2>
              <PracticeLinks deckId={deck.id} describedBy={`practice-${deck.id}`} />
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}

export const PracticeLinks = ({ deckId, describedBy }: { deckId: string; describedBy?: string }) => (
  <div className="actions">
    <Link className="button" to={`/decks/${deckId}/match`} aria-describedby={describedBy}><Icon name="match" />Ghép cặp</Link>
    <Link className="button" to={`/decks/${deckId}/quiz`} aria-describedby={describedBy}><Icon name="quiz" />Trắc nghiệm</Link>
  </div>
)

type Round = { deck: Deck; cards: Card[]; again(): void }

export const Match = () => <Rounds>{round => <MatchRound {...round} />}</Rounds>
export const Quiz = () => <Rounds>{round => <QuizRound {...round} />}</Rounds>

function Rounds({ children }: { children(round: Round): ReactNode }) {
  const { id = '' } = useParams()
  const { data, view } = useLoad(() => getDeck(id), [id])
  const [round, setRound] = useState(0)
  if (view) return view
  if (!data) return <><h1>Không tìm thấy bộ từ</h1><p><Link to="/decks">Về danh sách bộ từ</Link></p></>
  if (pickCards(data.cards, MIN_CARDS).length < MIN_CARDS) {
    return (
      <>
        <h1>Chưa đủ thẻ để luyện</h1>
        <p>Bộ này cần ít nhất {MIN_CARDS} thẻ khác từ và khác nghĩa. <Link to={`/decks/${id}`}>Về bộ từ</Link></p>
      </>
    )
  }
  return <div key={round}>{children({ ...data, again: () => setRound(round + 1) })}</div>
}

function Finish({ title, deck, again, children }: Omit<Round, 'cards'> & { title: string; children: ReactNode }) {
  return (
    <>
      <Meadow calm />
      <div className="finish">
        <Confetti />
        <h1 tabIndex={-1} ref={focus}>{title}</h1>
        <span data-horizon />
        {children}
        <div className="actions">
          <button className="button primary" onClick={again}>Luyện lại</button>
          <Link className="button" to={`/decks/${deck.id}`}>Về bộ từ</Link>
        </div>
      </div>
    </>
  )
}

const Quit = ({ deck }: { deck: Deck }) => <Link className="button" to={`/decks/${deck.id}`} aria-label="Thoát luyện thêm">✕</Link>

type Tile = { side: 'word' | 'meaning'; id: string }

function MatchRound({ deck, cards, again }: Round) {
  const [{ words, meanings }] = useState(() => {
    const pairs = pickCards(cards, 6)
    return { words: shuffle(pairs), meanings: shuffle(pairs) }
  })
  const [started] = useState(Date.now)
  const [seconds, setSeconds] = useState(0)
  const [picked, setPicked] = useState<Tile>()
  const [missed, setMissed] = useState<Tile[]>([]) // hai ô vừa nối sai
  const [matched, setMatched] = useState<string[]>([])
  const [misses, setMisses] = useState(0)
  const done = matched.length === words.length
  const elapsed = () => Math.round((Date.now() - started) / 1000)

  useEffect(() => {
    if (done) return
    const timer = setInterval(() => setSeconds(elapsed()), 1000)
    return () => clearInterval(timer)
  }, [done])

  function choose(tile: Tile) {
    if (matched.includes(tile.id)) return
    setMissed([])
    if (picked?.side === tile.side) return setPicked(picked.id === tile.id ? undefined : tile)
    if (!picked) return setPicked(tile)
    setPicked(undefined)
    if (picked.id === tile.id) {
      setMatched([...matched, tile.id])
      setSeconds(elapsed())
    } else {
      setMisses(misses + 1)
      setMissed([picked, tile])
    }
  }

  if (done) {
    return (
      <Finish title="Đã ghép hết" deck={deck} again={again}>
        <p>{words.length} cặp trong {seconds} giây, {misses ? `nối sai ${misses} lần` : 'không sai lần nào'}.</p>
      </Finish>
    )
  }

  const same = (tile: Tile) => (other?: Tile) => other?.side === tile.side && other.id === tile.id
  const column = (side: Tile['side'], list: Card[]) => (
    <ul aria-label={side === 'word' ? 'Từ' : 'Nghĩa'}>
      {list.map(card => {
        const is = same({ side, id: card.id })
        return (
          <li key={card.id}>
            {/* aria-disabled chứ không disabled, để bàn phím không mất chỗ đang đứng. */}
            <button className={missed.some(is) ? 'tile missed' : 'tile'} lang={side === 'word' ? 'en' : undefined}
              aria-pressed={is(picked)} aria-disabled={matched.includes(card.id)} onClick={() => choose({ side, id: card.id })}>
              {card[side]}
            </button>
          </li>
        )
      })}
    </ul>
  )
  const last = words.find(card => card.id === matched.at(-1))
  return (
    <>
      <div className="actions">
        <h1 className="practice-title">Ghép cặp</h1>
        <span className="muted">{matched.length} / {words.length} cặp · {seconds} giây</span>
        <Quit deck={deck} />
      </div>
      <p className="message" role="status">
        {missed.length ? 'Chưa đúng, thử lại.' : last ? `Đúng: ${last.word}, ${last.meaning}` : 'Chọn một từ rồi chọn nghĩa của từ đó.'}
      </p>
      <div className="match">{column('word', words)}{column('meaning', meanings)}</div>
    </>
  )
}

function QuizRound({ deck, cards, again }: Round) {
  const [quiz] = useState(() => makeQuiz(cards))
  const [answers, setAnswers] = useState<string[]>([])
  const [at, setAt] = useState(0)
  const [byEar, setByEar] = useState(false)
  const canListen = useHasEnglishVoice() || deck.isSample
  const wrong = quiz.filter(({ card }, i) => answers[i] !== card.meaning).map(q => q.card)

  if (at === quiz.length) {
    return (
      <Finish title={`Đúng ${quiz.length - wrong.length} / ${quiz.length} câu`} deck={deck} again={again}>
        {wrong.length > 0 && (
          <>
            <p id="wrong">Từ cần xem lại</p>
            <ul className="review" aria-labelledby="wrong">
              {wrong.map(card => <li key={card.id}><strong lang="en">{card.word}</strong> {card.meaning}</li>)}
            </ul>
          </>
        )}
      </Finish>
    )
  }

  return (
    <>
      <div className="actions">
        <span className="muted">{at + 1} / {quiz.length}</span>
        <progress value={at} max={quiz.length} aria-hidden="true" />
        <Quit deck={deck} />
      </div>
      {canListen && (
        <fieldset className="chips">
          <legend className="hidden">Cách hỏi</legend>
          {[false, true].map(ear => (
            <label key={String(ear)}><input type="radio" name="ask" checked={byEar === ear} onChange={() => setByEar(ear)} />{ear ? 'Nghe từ' : 'Xem từ'}</label>
          ))}
        </fieldset>
      )}
      <Ask key={at} question={quiz[at]} deck={deck} byEar={byEar && canListen} answer={answers[at]}
        choose={meaning => { if (answers.length === at) setAnswers([...answers, meaning]) }}
        next={at + 1 === quiz.length ? 'Xem kết quả' : 'Câu tiếp'} onNext={() => setAt(at + 1)} />
    </>
  )
}

function Ask({ question: { card, options }, deck, byEar, answer, choose, next, onNext }: {
  question: Question; deck: Deck; byEar: boolean; answer?: string; choose(meaning: string): void; next: string; onNext(): void
}) {
  const right = answer === card.meaning
  return (
    <>
      <div className="flashcard ask">
        {byEar && !answer
          ? <h1 className="meaning" tabIndex={-1} ref={focus}>Nghe rồi chọn nghĩa đúng</h1>
          : <h1 className="word" lang="en" tabIndex={-1} ref={focus}>{card.word}</h1>}
        {card.ipa && !(byEar && !answer) && <p className="ipa">{card.ipa}</p>}
        <Listen card={{ ...card, isSample: deck.isSample }} />
      </div>
      <ul className="options" aria-label="Chọn nghĩa đúng">
        {options.map(meaning => (
          <li key={meaning}>
            <button className={answer && meaning === card.meaning ? 'tile right' : answer === meaning ? 'tile missed' : 'tile'}
              aria-disabled={!!answer} onClick={() => choose(meaning)}>
              {meaning}{answer && meaning === card.meaning && <Icon name="check" />}
            </button>
          </li>
        ))}
      </ul>
      <div role="status">
        {answer && <p className={right ? 'verdict good' : 'verdict again'}>{right ? 'Đúng rồi.' : <>Chưa đúng. <span lang="en">{card.word}</span>: {card.meaning}</>}</p>}
        {answer && card.example && <p lang="en">{card.example}</p>}
      </div>
      {answer && <button className="button primary wide" ref={focus} onClick={onNext}>{next}</button>}
    </>
  )
}
