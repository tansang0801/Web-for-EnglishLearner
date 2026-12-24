import { useEffect, useState } from 'react'
import { signIn, signInProblem, StoreError } from '../store.ts'

export function Landing() {
  const [problem, setProblem] = useState<string | null>(null)
  const [flipped, setFlipped] = useState(false)

  useEffect(() => { signInProblem().then(setProblem) }, [])

  function start() {
    setProblem(null)
    signIn().catch(e => setProblem(e instanceof StoreError ? e.message : 'Có lỗi xảy ra. Thử lại.'))
  }

  return (
    <section className="hero landing">
      <div>
        <h1>Học từ tiếng Anh bằng thẻ, ôn lại đúng lúc sắp quên</h1>
        <p>
          Lật thẻ để nhớ nghĩa, hoặc gõ từ để nhớ mặt chữ. Từ nào bạn nhớ thì lâu mới gặp lại, từ nào quên thì gặp lại sớm.
          Học ngay với bộ mẫu có phát âm, hoặc tự tạo bộ riêng.
        </p>
        {problem && <p className="message error" role="alert">{problem}</p>}
        <button className="button primary" onClick={start}>Tiếp tục với Google</button>
        <p className="muted">Miễn phí. Tiến độ lưu theo tài khoản Google của bạn, nên học được trên cả điện thoại và máy tính.</p>
      </div>
      <figure className="stack" aria-label="Ví dụ một thẻ">
        <div className={flipped ? 'flashcard flipped' : 'flashcard'} data-word="achieve" aria-live="polite">
          <p className="word" lang="en">achieve</p>
          <p className="ipa">/əˈtʃiːv/</p>
          {flipped && <p className="meaning">đạt được</p>}
          {flipped && <p lang="en">She achieved her goal.</p>}
        </div>
        <button className="button" onClick={() => setFlipped(!flipped)}>{flipped ? 'Úp lại' : 'Lật thử'}</button>
      </figure>
    </section>
  )
}
