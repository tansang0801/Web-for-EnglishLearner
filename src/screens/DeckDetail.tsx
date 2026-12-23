import { type FormEvent, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { cardError, LIMITS, type NewCard, normalizeWord, parseList } from '../importList.ts'
import {
  addCards, type Card, countProgress, type Deck, deleteCard, deleteDeck, getDeck, updateCard, updateDeck,
} from '../store.ts'
import { Alert, useAction, useLoad } from '../useLoad.tsx'
import { DeckForm, EnrollButton } from './Decks.tsx'

export function DeckDetail() {
  const { id = '' } = useParams()
  const { data, view, reloadError, reload } = useLoad(() => getDeck(id), [id])
  if (view) return view
  if (!data) {
    return (
      <>
        {reloadError}
        <h1>Không tìm thấy bộ từ</h1>
        <p><Link to="/decks">Về danh sách bộ từ</Link></p>
      </>
    )
  }
  const { deck, cards } = data
  return (
    <>
      {reloadError}
      <h1>{deck.name}</h1>
      <p className="muted">{deck.isSample ? 'Bộ mẫu' : 'Bộ riêng'} · {cards.length.toLocaleString('vi-VN')} thẻ</p>
      {deck.description && <p>{deck.description}</p>}
      <EnrollButton deck={deck} reload={reload} />
      {!deck.isSample && (
        <>
          <EditDeck deck={deck} cardCount={cards.length} reload={reload} />
          <AddCards deckId={deck.id} cards={cards} reload={reload} />
        </>
      )}
      <h2>Thẻ</h2>
      {!cards.length && <p className="muted">Chưa có thẻ nào.</p>}
      <ul className="list">
        {cards.map(card => <CardItem key={card.id} card={card} editable={!deck.isSample} reload={reload} />)}
      </ul>
    </>
  )
}

function EditDeck({ deck, cardCount, reload }: { deck: Deck; cardCount: number; reload(): void }) {
  const navigate = useNavigate()
  const [saved, setSaved] = useState(false)
  const { busy, error, run } = useAction()

  async function save(name: string, description: string) {
    setSaved(false)
    await updateDeck(deck.id, name, description)
    setSaved(true)
    reload()
  }

  const remove = () => run(async () => {
    const studied = await countProgress(deck.id)
    const lost = `${cardCount.toLocaleString('vi-VN')} thẻ và tiến độ của ${studied.toLocaleString('vi-VN')} thẻ`
    if (!window.confirm(`Xóa bộ “${deck.name}”? ${lost} sẽ mất, không khôi phục được.`)) return
    try {
      await deleteDeck(deck.id)
    } catch (e) {
      reload()
      throw e
    }
    navigate('/decks', { replace: true })
  })

  return (
    <>
      <details>
        <summary className="button">Sửa bộ từ</summary>
        <DeckForm deck={deck} submit="Lưu bộ từ" save={save} />
        {saved && <p className="message" role="status">Đã lưu.</p>}
      </details>
      <div className="actions">
        <button className="button danger" disabled={busy} onClick={remove}>Xóa bộ từ</button>
      </div>
      <Alert error={error} />
    </>
  )
}

type Save = (cards: NewCard[]) => Promise<void>

function AddCards({ deckId, cards, reload }: { deckId: string; cards: Card[]; reload(): void }) {
  const words = useMemo(() => cards.map(c => c.word), [cards])
  // Chờ danh sách mới sau mỗi lần lưu, kể cả lỗi (có thể đã lưu mà mất câu trả lời): tránh thêm trùng, sai thứ tự.
  const [savedOn, setSavedOn] = useState<Card[]>()
  const blocked = savedOn === cards

  const save: Save = async added => {
    try {
      // shortcut: xóa thẻ rồi thêm thì thẻ mới có thể xen vào thẻ cũ; cần vị trí lớn nhất từ getDeck để sửa.
      await addCards(deckId, added, cards.length)
    } finally {
      setSavedOn(cards)
      reload()
    }
  }

  return (
    <>
      <h2>Thêm thẻ</h2>
      <AddCard words={words} blocked={blocked} save={save} />
      <PasteList words={words} blocked={blocked} save={save} />
    </>
  )
}

function AddCard({ words, blocked, save }: { words: string[]; blocked: boolean; save: Save }) {
  const [added, setAdded] = useState<string>()
  const [form, setForm] = useState(0)
  const known = useMemo(() => new Set(words.map(normalizeWord)), [words])

  return (
    <details>
      <summary className="button">Thêm một thẻ</summary>
      <CardForm key={form} submit="Thêm thẻ" blocked={blocked} known={known} autoFocus={form > 0} save={async card => {
        setAdded(undefined)
        await save([card])
        setAdded(card.word.trim())
        setForm(n => n + 1)
      }} />
      {added && <p className="message" role="status">Đã thêm “{added}”.</p>}
    </details>
  )
}

function CardForm({ card, submit, blocked, known, autoFocus, save, cancel }: {
  card?: Card; submit: string; blocked?: boolean; known?: Set<string>; autoFocus?: boolean
  save(card: NewCard): Promise<void>; cancel?(): void
}) {
  const [value, setValue] = useState<NewCard>(
    { word: card?.word ?? '', meaning: card?.meaning ?? '', ipa: card?.ipa ?? '', example: card?.example ?? '' })
  const { busy, error, setError, run } = useAction()

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    const reason = cardError(value)
    if (reason) return setError(reason)
    run(() => save(value))
  }

  const input = (name: keyof typeof LIMITS, label: string, lang?: string) => (
    <label className="field">
      {label}
      <input className="input" lang={lang} autoFocus={autoFocus && name === 'word'} autoCapitalize={name === 'word' ? 'none' : undefined}
        value={value[name]} onChange={e => setValue({ ...value, [name]: e.target.value })} />
    </label>
  )

  return (
    <form onSubmit={onSubmit}>
      {input('word', 'Từ', 'en')}
      {input('meaning', 'Nghĩa')}
      {input('ipa', 'Phiên âm')}
      {input('example', 'Câu ví dụ', 'en')}
      <Alert error={error} />
      {error && known?.has(normalizeWord(value.word)) && (
        <p className="message" role="status">Từ này đã có trong bộ. Kiểm tra danh sách trước khi lưu lại.</p>
      )}
      <div className="actions">
        <button className="button primary" disabled={busy || blocked}>{submit}</button>
        {cancel && <button type="button" className="button" disabled={busy} onClick={cancel}>Hủy</button>}
      </div>
    </form>
  )
}

// Chữ đang dán nằm trong component này, để mỗi phím gõ không vẽ lại cả danh sách thẻ.
function PasteList({ words, blocked, save }: { words: string[]; blocked: boolean; save: Save }) {
  const [text, setText] = useState('')
  const [added, setAdded] = useState<number>()
  const { busy, error, run } = useAction()
  const { cards, duplicates, errors } = useMemo(() => parseList(text, words), [text, words])

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    setAdded(undefined)
    run(async () => {
      await save(cards)
      setAdded(cards.length)
      if (!errors.length) setText('') // còn dòng lỗi thì giữ lại để sửa, thẻ đã lưu sẽ thành từ trùng
    })
  }

  return (
    <details>
      <summary className="button">Dán danh sách</summary>
      <form onSubmit={onSubmit}>
        <p className="muted" id="paste-help">
          Mỗi dòng một thẻ: từ | nghĩa | phiên âm | câu ví dụ, hoặc dán từ bảng tính. Chỉ từ và nghĩa là bắt buộc.
        </p>
        <label className="field">
          Danh sách từ
          <textarea className="input" rows={8} aria-describedby="paste-help" readOnly={busy}
            value={text} onChange={e => { setText(e.target.value); setAdded(undefined) }} />
        </label>
        {text.trim() && (
          <>
            <p>{`${cards.length.toLocaleString('vi-VN')} thẻ sẽ được thêm`}</p>
            {duplicates.length > 0 && <p className="muted">{`Bỏ qua ${duplicates.length.toLocaleString('vi-VN')} từ đã có`}</p>}
            {errors.length > 0 && (
              <ul className="message error">
                {errors.map(e => <li key={e.line}>{`Dòng ${e.line}: ${e.reason}`}</li>)}
              </ul>
            )}
          </>
        )}
        <Alert error={error} />
        <button className="button primary" disabled={busy || blocked || !cards.length}>Lưu</button>
      </form>
      {added !== undefined && <p className="message" role="status">{`Đã thêm ${added.toLocaleString('vi-VN')} thẻ.`}</p>}
    </details>
  )
}

function CardItem({ card, editable, reload }: { card: Card; editable: boolean; reload(): void }) {
  const [editing, setEditing] = useState<boolean>() // undefined: chưa mở lần nào, nên không giành tiêu điểm
  const { busy, error, run } = useAction()

  const remove = () => {
    if (!window.confirm(`Xóa thẻ “${card.word}”? 1 thẻ sẽ mất, cùng tiến độ của thẻ đó nếu bạn đã học.`)) return
    run(async () => {
      try {
        await deleteCard(card.id)
      } finally {
        reload()
      }
    })
  }

  if (editing) {
    return (
      <li>
        <CardForm card={card} submit="Lưu thẻ" autoFocus cancel={() => setEditing(false)} save={async next => {
          await updateCard(card.id, next)
          setEditing(false)
          reload()
        }} />
      </li>
    )
  }
  return (
    <li>
      <p><strong lang="en">{card.word}</strong> <span className="muted">{card.ipa}</span></p>
      <p>{card.meaning}</p>
      {card.example && <p className="muted" lang="en">{card.example}</p>}
      {editable && (
        <div className="actions">
          <button className="button" autoFocus={editing === false} aria-label={`Sửa thẻ ${card.word}`} onClick={() => setEditing(true)}>Sửa</button>
          <button className="button danger" disabled={busy} aria-label={`Xóa thẻ ${card.word}`} onClick={remove}>Xóa</button>
        </div>
      )}
      <Alert error={error} />
    </li>
  )
}
