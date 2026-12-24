import { type FormEvent, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { createDeck, type Deck, listDecks, setEnrolled, StoreError } from '../store.ts'
import { Alert, useAction, useListLock, useLoad } from '../useLoad.tsx'

export function Decks() {
  const { data, view, reloadError, reload } = useLoad(listDecks, [])
  if (view) return view
  const decks = data!
  return (
    <>
      <h1>Bộ từ</h1>
      {reloadError}
      <NewDeck decks={decks} reload={reload} />
      <h2>Bộ mẫu</h2>
      <DeckList decks={decks.filter(d => d.isSample)} empty="Chưa có bộ mẫu nào." reload={reload} />
      <h2>Bộ riêng</h2>
      <DeckList decks={decks.filter(d => !d.isSample)} empty="Bạn chưa có bộ riêng nào." reload={reload} />
    </>
  )
}

function DeckList({ decks, empty, reload }: { decks: Deck[]; empty: string; reload(): void }) {
  if (!decks.length) return <p className="muted">{empty}</p>
  return (
    <ul className="decks">
      {decks.map(deck => (
        <li key={deck.id}>
          <DeckCover deck={deck} />
          <h3><Link id={`deck-${deck.id}`} to={`/decks/${deck.id}`}>{deck.name}</Link></h3>
          <p className="muted">{deck.cardCount.toLocaleString('vi-VN')} thẻ</p>
          {deck.description && <p>{deck.description}</p>}
          <EnrollButton deck={deck} reload={reload} describedBy={`deck-${deck.id}`} />
        </li>
      ))}
    </ul>
  )
}

// Màu và hoa văn suy từ mã bộ, nên một bộ có cùng bìa ở mọi màn hình.
export function DeckCover({ deck }: { deck: { id: string; name: string } }) {
  const digits = [...deck.id.replaceAll('-', '')].map(c => parseInt(c, 16) || 0)
  const digit = (i: number) => digits[i % digits.length]
  return (
    <span className={`cover cover-${digits[0] % 5}`} data-letter={[...deck.name][0]?.toLocaleUpperCase('vi')} aria-hidden="true">
      <svg viewBox="0 0 320 160" preserveAspectRatio="xMidYMid slice">
        {Array.from({ length: 7 }, (_, i) => {
          const [kind, x, y, size] = [0, 1, 2, 3].map(n => digit(i * 4 + n + 1))
          const r = 10 + size * 1.6
          // Chia bề ngang cho bảy hình để không dồn vào một chỗ.
          return (
            <g key={i} className={kind % 2 ? 'ring' : undefined} transform={`translate(${i * 46 + x * 3} ${y * 10}) rotate(${size * 24})`}>
              {kind % 3 === 0 ? <circle r={r} /> : kind % 3 === 1 ? <rect x={-r} y={-r} width={2 * r} height={2 * r} rx={r / 3} />
                : <path d={`M0 ${-r}Q${r * 1.3} 0 0 ${r}Q${-r * 1.3} 0 0 ${-r}Z`} />}
            </g>
          )
        })}
      </svg>
    </span>
  )
}

export function EnrollButton({ deck, reload, describedBy }: { deck: Deck; reload(): void; describedBy?: string }) {
  const { busy, error, run } = useAction()
  const toggle = () => run(async () => {
    try {
      await setEnrolled(deck.id, !deck.enrolled)
    } finally {
      reload()
    }
  })
  return (
    <>
      <div className="actions">
        <button className={deck.enrolled ? 'button' : 'button primary'} disabled={busy} aria-describedby={describedBy} onClick={toggle}>
          {deck.enrolled ? 'Ngừng học' : 'Học bộ này'}
        </button>
        {deck.enrolled && <span className="muted">Ngừng học vẫn giữ tiến độ.</span>}
      </div>
      <Alert error={error} />
    </>
  )
}

function NewDeck({ decks, reload }: { decks: Deck[]; reload(): void }) {
  const navigate = useNavigate()
  const { locked, lock } = useListLock(decks) // lỗi thì chờ danh sách mới rồi mới cho tạo tiếp
  const [created, setCreated] = useState<string>()
  const [form, setForm] = useState(0)

  async function save(name: string, description: string) {
    setCreated(undefined)
    try {
      navigate(`/decks/${await createDeck(name, description)}`)
    } catch (e) {
      lock()
      reload()
      // Bộ từ đã có, chỉ chưa chọn học được: xóa ô để không tạo bộ thứ hai.
      if (!(e instanceof StoreError && e.code === 'not_enrolled')) throw e
      setCreated(e.message)
      setForm(n => n + 1)
    }
  }

  return (
    <details>
      <summary className="button">Tạo bộ từ</summary>
      <Alert error={created} />
      <DeckForm key={form} submit="Tạo" blocked={locked} save={save} />
    </details>
  )
}

export function DeckForm({ deck, submit, blocked, save }: {
  deck?: Deck; submit: string; blocked?: boolean; save(name: string, description: string): Promise<void>
}) {
  const [name, setName] = useState(deck?.name ?? '')
  const [description, setDescription] = useState(deck?.description ?? '')
  const { busy, error, setError, run } = useAction()

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!name.trim()) return setError('Thiếu tên bộ từ')
    run(() => save(name, description))
  }

  return (
    <form onSubmit={onSubmit}>
      <label className="field">
        Tên bộ từ
        <input className="input" maxLength={100} value={name} onChange={e => setName(e.target.value)} />
      </label>
      <label className="field">
        Mô tả
        <input className="input" maxLength={500} value={description} onChange={e => setDescription(e.target.value)} />
      </label>
      <Alert error={error} />
      <button className="button primary" disabled={busy || blocked}>{submit}</button>
    </form>
  )
}
