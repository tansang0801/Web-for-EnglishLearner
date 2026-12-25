import { type FormEvent, type KeyboardEvent, useEffect, useId, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { type Entry, type Group, type Hint, type Lang, type Recording, recordings, search, type Sense, suggest } from '../dict.ts'
import { Icon } from '../Icon.tsx'
import { speak, stopSpeaking, useHasEnglishVoice, useHasVoice } from '../speech.ts'
import { Alert, focus, useLoad } from '../useLoad.tsx'

const WAYS: Record<Lang, string> = { en: 'Anh → Việt', vi: 'Việt → Anh' }
const other = (lang: Lang): Lang => lang === 'en' ? 'vi' : 'en'
const address = (from: Lang, q: string) => `/lookup?${new URLSearchParams({ from, q })}`

export function Lookup() {
  const [params, setParams] = useSearchParams()
  const from: Lang = params.get('from') === 'vi' ? 'vi' : 'en'
  const q = (params.get('q') ?? '').slice(0, 100)
  return (
    <>
      <h1>Tra từ</h1>
      <fieldset className="chips">
        <legend className="hidden">Chiều tra</legend>
        {(['en', 'vi'] as const).map(lang => (
          <label key={lang}>
            <input type="radio" name="from" checked={lang === from} onChange={() => setParams({ from: lang })} />
            {WAYS[lang]}
          </label>
        ))}
      </fieldset>
      {/* key: bấm Quay lại hay bấm một từ thì ô gõ theo từ mới */}
      <SearchBox key={`${from} ${q}`} from={from} q={q} go={word => setParams({ from, q: word })} />
      {q.trim() ? <Result from={from} q={q} /> : (
        <p className="muted">
          {from === 'en' ? 'Gõ một từ hay cụm từ tiếng Anh, dạng nào cũng được: “went”, “give up”.' : 'Gõ một từ tiếng Việt, có dấu hay không dấu đều được.'}
        </p>
      )}
    </>
  )
}

function SearchBox({ from, q, go }: { from: Lang; q: string; go(word: string): void }) {
  const [text, setText] = useState(q)
  const [found, setFound] = useState<{ text: string; hints: Hint[] }>()
  const [active, setActive] = useState(-1)
  const [open, setOpen] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const hints = open && text.trim() ? found?.hints ?? [] : []

  useEffect(() => {
    if (!open || !text.trim()) return
    let current = true
    // Gõ nhanh thì chỉ tìm cho chữ cuối. Lỗi mạng để lúc bấm Tra mới báo.
    const timer = setTimeout(() => suggest(from, text).then(
      hints => { if (current) { setFound({ text, hints }); setActive(-1) } },
      () => { if (current) setFound(undefined) },
    ), 80)
    return () => { current = false; clearTimeout(timer) }
  }, [text, open])

  function choose(word: string) {
    setOpen(false)
    if (word.trim()) go(word.trim())
    else input.current?.focus()
  }
  function submit(event: FormEvent) {
    event.preventDefault()
    choose(hints[active]?.[0] ?? text)
  }
  function press(event: KeyboardEvent) {
    if (event.key === 'Escape' && hints.length) {
      event.preventDefault() // ô tìm kiếm tự xóa chữ khi bấm Esc
      setOpen(false)
    }
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    event.preventDefault()
    setOpen(true)
    // -1 là đang ở ô gõ
    if (hints.length) setActive((active + 1 + step + hints.length + 1) % (hints.length + 1) - 1)
  }

  return (
    <form className="search-box" role="search" onSubmit={submit}>
      <input
        ref={input} className="input" type="search" value={text} maxLength={100} lang={from}
        aria-label={from === 'en' ? 'Từ tiếng Anh' : 'Từ tiếng Việt'} placeholder={from === 'en' ? 'Từ tiếng Anh' : 'Từ tiếng Việt'}
        autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="search" autoFocus={!q}
        role="combobox" aria-autocomplete="list" aria-expanded={!!hints.length} aria-controls="hints"
        aria-activedescendant={hints[active] ? `hint-${active}` : undefined}
        onChange={e => { setText(e.target.value); setOpen(true); setActive(-1) }} onKeyDown={press} onBlur={() => setOpen(false)}
      />
      <button className="button primary"><Icon name="lookup" />Tra</button>
      <ul id="hints" role="listbox" aria-label="Gợi ý" hidden={!hints.length}>
        {hints.map(([word, gist], i) => (
          // onMouseDown: giữ tiêu điểm ở ô gõ, để danh sách không đóng trước khi bấm xong
          <li key={word} id={`hint-${i}`} role="option" aria-selected={i === active} onMouseDown={e => e.preventDefault()} onClick={() => choose(word)}>
            <strong lang={from}>{word}</strong> <span className="muted" lang={other(from)}>{gist}</span>
          </li>
        ))}
      </ul>
    </form>
  )
}

function Result({ from, q }: { from: Lang; q: string }) {
  const { data, view } = useLoad(() => search(from, q), [from, q])
  if (!data) return view
  const { lang, entries, base, also, near } = data
  const word = q.trim()
  const targets = new Set(entries.map(e => e.w))
  const nearby = near.length > 0 && (
    <ul className="list">
      {near.map(([w, gist]) => <li key={w}><Link to={address(lang, w)} lang={lang}>{w}</Link> <span className="muted" lang={other(lang)}>{gist}</span></li>)}
    </ul>
  )
  return (
    <section className="result" aria-label="Kết quả" tabIndex={-1} ref={focus}>
      {lang !== from && <p className="message">“{word}” là từ tiếng {lang === 'en' ? 'Anh' : 'Việt'}, nên đây là kết quả {WAYS[lang]}.</p>}
      {base && <p className="message">Không có mục riêng cho “{word}”. Đây là “{base}”.</p>}
      {also && <p className="message">“{word}” còn có thể là một dạng của <Link to={address(lang, also)} lang={lang}>{also}</Link>.</p>}
      {entries.map(entry => entry.x
        ? <p className="message" key={entry.w}><span lang={lang}>“{entry.w}”</span>: xem {targets.has(entry.x) ? <span lang={lang}>“{entry.x}”</span> : <Link to={address(lang, entry.x)} lang={lang}>{entry.x}</Link>}.</p>
        : <EntryView key={entry.w} entry={entry} lang={lang} />)}
      {!entries.length && (nearby
        ? <><h2>Bạn muốn tra từ nào?</h2>{nearby}</>
        : <p className="message">Không tìm thấy “{word}”. Kiểm tra lại chính tả, hoặc thử một từ ngắn hơn.</p>)}
      {entries.length > 0 && nearby && <><h2>Từ khác dấu</h2>{nearby}</>}
    </section>
  )
}

function EntryView({ entry: { w, i, r, g, s, h, p, o }, lang }: { entry: Entry; lang: Lang }) {
  const to = other(lang)
  const [files, setFiles] = useState<Recordings>({})
  useEffect(() => {
    if (lang !== 'en') return
    let current = true
    // Không hỏi được thì vẫn còn giọng của trình duyệt.
    recordings(w).then(found => { if (current) setFiles(found) }, () => {})
    return () => { current = false }
  }, [])
  const credits = [files.us, files.uk].filter(file => !!file)
  return (
    <article className="entry">
      <h2 className="word" lang={lang}>{w}</h2>
      {i && <p><span className="ipa">/{i}/</span> <span className="muted">Anh–Anh</span></p>}
      {lang === 'en' ? <ListenEnglish word={w} files={files} /> : <ListenVietnamese word={w} />}
      {o && <p className="muted">Cụm từ trong mục <Link to={address(lang, o)} lang={lang}>{o}</Link></p>}
      {r && (
        <p className="equivalents">
          <span className="hidden">Từ tương ứng: </span>
          {r.map((word, n) => <span key={word}>{n > 0 && ', '}<Link to={address(to, word)} lang={to}>{word}</Link></span>)}
        </p>
      )}
      {g && <Groups groups={g} lang={lang} />}
      {h && (
        <details>
          <summary className="button">Nghĩa trong bộ Hồ Ngọc Đức</summary>
          <Groups groups={h} lang={lang} />
        </details>
      )}
      {p && (
        <details>
          <summary className="button">Cụm từ và thành ngữ ({p.length})</summary>
          <dl>{p.map(([phrase, senses], n) => <div key={n}><dt lang={lang}>{phrase}</dt><dd><Senses senses={senses} lang={lang} /></dd></div>)}</dl>
        </details>
      )}
      {/* Đóng sẵn cho gọn, nhưng không bỏ: giấy phép CC BY-SA buộc ghi tên người đọc. */}
      {(g || credits.length > 0) && (
        <details className="muted source">
          <summary>Nguồn</summary>
          {g && <p>Nghĩa: {s ? 'Wiktionary' : 'bộ Hồ Ngọc Đức'}</p>}
          {credits.length > 0 && (
            <p>Người đọc: {credits.map((c, i) => <span key={c.source}>{i > 0 && '; '}<a href={c.source} rel="noreferrer">{c.author}</a> ({c.license})</span>)}</p>
          )}
        </details>
      )}
    </article>
  )
}

// Mỗi lần một loại từ, để mục dài như "go" không thành một cột dài hàng chục màn hình.
function Groups({ groups, lang }: { groups: Group[]; lang: Lang }) {
  const [at, setAt] = useState(0)
  const id = useId()
  const [name, senses] = groups[at]!
  return (
    <>
      {groups.length > 1 && (
        <fieldset className="chips">
          <legend className="hidden">Loại từ</legend>
          {groups.map(([name], i) => (
            <label key={i}>
              <input type="radio" name={id} checked={i === at} onChange={() => setAt(i)} />
              {name.split(/[,(]/)[0]!.trim() || 'Nghĩa khác'}
            </label>
          ))}
        </fieldset>
      )}
      <section key={at}>
        {name && <h3>{name}</h3>}
        <Senses senses={senses} lang={lang} />
      </section>
    </>
  )
}

const SENSES = 5
const EXAMPLES = 1

function Senses({ senses, lang }: { senses: Sense[]; lang: Lang }) {
  const items = (list: Sense[]) => list.map(([meaning, examples], i) => (
    <li key={i}>
      <Meaning text={meaning} lang={lang} />
      <Examples examples={examples.slice(0, EXAMPLES)} lang={lang} />
      {examples.length > EXAMPLES && (
        <details>
          <summary>Thêm {examples.length - EXAMPLES} ví dụ</summary>
          <Examples examples={examples.slice(EXAMPLES)} lang={lang} />
        </details>
      )}
    </li>
  ))
  return (
    <>
      <ol className="senses">{items(senses.slice(0, SENSES))}</ol>
      {senses.length > SENSES && (
        <details>
          <summary>Thêm {senses.length - SENSES} nghĩa</summary>
          <ol className="senses" start={SENSES + 1}>{items(senses.slice(SENSES))}</ol>
        </details>
      )}
    </>
  )
}

// "(xem) being", "như cảm ơn": nghĩa nằm ở mục khác, bấm để tới.
function Meaning({ text, lang }: { text: string; lang: Lang }) {
  const [, lead, word] = text.match(/^(\(?xem\)?|như) ([^,;()]+)$/i) ?? []
  return word ? <span>{lead} <Link to={address(lang, word)} lang={lang}>{word}</Link></span> : <span lang={other(lang)}>{text}</span>
}

const Examples = ({ examples, lang }: { examples: Sense[1]; lang: Lang }) => examples.length ? (
  <ul>{examples.map(([text, translation], i) => <li key={i}><span lang={lang}>{text}</span> <span className="muted" lang={other(lang)}>{translation}</span></li>)}</ul>
) : null

type Voice = { label: string; file?: string; lang?: string }

function ListenButtons({ word, voices }: { word: string; voices: Voice[] }) {
  const [failed, setFailed] = useState(false)
  useEffect(() => stopSpeaking, [])
  if (!voices.length) return null
  return (
    <>
      <p className="listen">
        {voices.map(({ label, file, lang }) => (
          <button key={label} className="button" aria-label={`${label}: ${word}`} onClick={() => {
            setFailed(false)
            speak(word, file ?? null, lang).catch(() => setFailed(true))
          }}><Icon name="speaker" />{label}</button>
        ))}
      </p>
      <Alert error={failed ? 'Chưa phát được âm thanh trên thiết bị này.' : undefined} />
    </>
  )
}

const ListenVietnamese = ({ word }: { word: string }) => <ListenButtons word={word} voices={useHasVoice('vi') ? [{ label: 'Nghe', lang: 'vi-VN' }] : []} />

type Recordings = { us?: Recording; uk?: Recording }

function ListenEnglish({ word, files }: { word: string; files: Recordings }) {
  const us = useHasVoice('en-US'), uk = useHasVoice('en-GB'), any = useHasEnglishVoice()
  const voices: Voice[] = []
  if (files.us || us) voices.push({ label: 'Anh–Mỹ', file: files.us?.file, lang: us ? 'en-US' : undefined })
  if (files.uk || uk) voices.push({ label: 'Anh–Anh', file: files.uk?.file, lang: uk ? 'en-GB' : undefined })
  if (!voices.length && any) voices.push({ label: 'Nghe' })
  return <ListenButtons word={word} voices={voices} />
}
