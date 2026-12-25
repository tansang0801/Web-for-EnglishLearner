// Đọc hiểu: đọc hoặc nghe một đoạn dùng từ của bộ mẫu hay của một chủ đề rồi trả lời. Không đổi tiến độ, giống Luyện thêm.
import { type FormEvent, useState } from 'react'
import { Link, useParams } from 'react-router'
import { normalizeWord } from '../importList.ts'
import { Listen } from '../Listen.tsx'
import { shuffle } from '../practice.ts'
import { type Gloss, type Passage, PASSAGES, plainText, segments } from '../reading.ts'
import { stopSpeaking, useHasEnglishVoice } from '../speech.ts'
import { getDeck, listDecks } from '../store.ts'
import { focus, useLoad } from '../useLoad.tsx'
import { WordClass } from '../WordClass.tsx'

export function ReadingList() {
  const { data, view } = useLoad(listDecks, [])
  if (view) return view
  // Bộ đang học lên đầu.
  const decks = data!.filter(deck => PASSAGES.some(p => p.deckId === deck.id))
    .sort((a, b) => Number(b.enrolled) - Number(a.enrolled))
  return (
    <>
      <h1>Đọc hiểu</h1>
      <p className="muted">Đọc hoặc nghe một đoạn có từ của bộ hoặc chủ đề, rồi trả lời 4 câu. Kết quả không tính vào lịch ôn.</p>
      {decks.map(deck => (
        <section key={deck.id} className="readings">
          <h2>{deck.name}{deck.enrolled && <small className="muted"> · đang học</small>}</h2>
          <Links passages={PASSAGES.filter(p => p.deckId === deck.id)} />
        </section>
      ))}
      {[...new Set(PASSAGES.flatMap(p => p.topic ?? []))].map(topic => (
        <section key={topic} className="readings">
          <h2>{topic}</h2>
          <Links passages={PASSAGES.filter(p => p.topic === topic)} />
        </section>
      ))}
    </>
  )
}

const Links = ({ passages }: { passages: Passage[] }) => (
  <ul>{passages.map(p => <li key={p.id}><Link to={`/reading/${p.id}`} lang="en">{p.title}</Link></li>)}</ul>
)

export function ReadingPage() {
  const { id = '' } = useParams()
  const passage = PASSAGES.find(p => p.id === id)
  if (!passage) return <><h1>Không tìm thấy bài đọc</h1><p><Link to="/reading">Về danh sách bài đọc</Link></p></>
  if (passage.words) return <Read key={passage.id} passage={passage} cards={passage.words} />
  return <Loaded key={passage.id} passage={passage} />
}

function Loaded({ passage }: { passage: Passage & { deckId: string } }) {
  const { data, view } = useLoad(() => getDeck(passage.deckId), [passage.deckId])
  if (view) return view
  return <Read passage={passage} cards={data?.cards ?? []} />
}

// Trình duyệt cho xuống dòng sát trước và sau một <button>, nên gói từ cùng dấu câu dính liền để dấu không rớt dòng.
const GLUED = /([^\s[\]]*\[[^\]]+\][^\s[\]]*)/

function Read({ passage, cards }: { passage: Passage; cards: Gloss[] }) {
  const hasVoice = useHasEnglishVoice()
  const [listenFirst, setListenFirst] = useState(false)
  const [looked, setLooked] = useState<string>() // từ đang xem nghĩa
  const [round, setRound] = useState(0)
  const [graded, setGraded] = useState(false)
  const card = looked === undefined ? undefined : cards.find(c => normalizeWord(c.word) === normalizeWord(looked))
  const hidden = listenFirst && hasVoice && !graded

  return (
    <>
      <p><Link to="/reading">← Các bài đọc</Link></p>
      <h1 lang="en">{passage.title}</h1>
      {hasVoice && (
        <div className="actions">
          <Listen card={{ id: passage.id, word: plainText(passage.text), isSample: false }} label="Nghe cả bài" />
          <button className="button" onClick={stopSpeaking}>Dừng đọc</button>
          <label className="check"><input type="checkbox" checked={listenFirst} onChange={e => setListenFirst(e.target.checked)} />Nghe trước, giấu chữ</label>
        </div>
      )}
      {hidden
        ? <p className="passage muted">Bấm "Nghe cả bài", trả lời các câu dưới, rồi chữ sẽ hiện ra.</p>
        : (
          <>
            <p className="passage" lang="en">
              {passage.text.split(GLUED).map((chunk, i) => i % 2 ? (
                <span key={i} className="nobreak">
                  {segments(chunk).map((part, j) => typeof part === 'string' ? part : (
                    <button key={j} type="button" className="term" aria-pressed={looked === part.word} onClick={() => setLooked(part.word)}>{part.form}</button>
                  ))}
                </span>
              ) : chunk)}
            </p>
            <p className="looked" role="status">
              {card
                ? <><strong lang="en">{card.word}</strong> <span className="ipa">{card.ipa}</span> <WordClass value={card.word_class} /> {card.meaning}</>
                : <span className="muted">Chạm vào từ được gạch chân để xem nghĩa.</span>}
            </p>
          </>
        )}
      <Questions key={round} passage={passage} onGraded={() => setGraded(true)}
        again={() => { setRound(round + 1); setGraded(false); setLooked(undefined) }} />
    </>
  )
}

function Questions({ passage, onGraded, again }: { passage: Passage; onGraded(): void; again(): void }) {
  const [questions] = useState(() => passage.questions.map(question => ({ ...question, shuffled: shuffle(question.options) })))
  const [answers, setAnswers] = useState<string[]>([])
  const [graded, setGraded] = useState(false)
  const score = questions.filter((question, i) => answers[i] === question.options[0]).length

  function submit(event: FormEvent) {
    event.preventDefault()
    setGraded(true)
    onGraded()
  }

  return (
    <form onSubmit={submit}>
      {questions.map(({ q, options, shuffled, why }, i) => (
        <fieldset key={q} className="question">
          <legend lang="en">{i + 1}. {q}</legend>
          {shuffled.map(option => (
            <label key={option} className={!graded ? undefined : option === options[0] ? 'right' : answers[i] === option ? 'missed' : undefined}>
              <input type="radio" name={`q${i}`} required disabled={graded} checked={answers[i] === option}
                onChange={() => setAnswers(before => Object.assign([...before], { [i]: option }))} />
              <span lang="en">{option}</span>
            </label>
          ))}
          {graded && <p className={answers[i] === options[0] ? 'verdict good' : 'verdict again'}>{answers[i] === options[0] ? 'Đúng.' : 'Chưa đúng.'} {why}</p>}
        </fieldset>
      ))}
      {graded ? (
        <>
          <h2 tabIndex={-1} ref={focus}>Đúng {score} / {questions.length} câu</h2>
          <div className="actions">
            <button type="button" className="button primary" onClick={again}>Làm lại</button>
            <Link className="button" to="/reading">Bài khác</Link>
          </div>
        </>
      ) : <button className="button primary">Chấm bài</button>}
    </form>
  )
}
