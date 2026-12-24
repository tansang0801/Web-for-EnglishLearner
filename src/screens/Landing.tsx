import { useEffect, useState } from 'react'
import { Meadow } from '../Meadow.tsx'
import { PlantPicture, STAGES } from '../Plant.tsx'
import { signIn, signInProblem, StoreError } from '../store.ts'

// Lịch ôn thật của một thẻ mà lần nào cũng chọn Nhớ; test so lại với schedule.ts.
export const EXAMPLE_INTERVALS = ['10 phút', '2 ngày', '11 ngày', '2 tháng', '5 tháng']

export function Landing() {
  const [problem, setProblem] = useState<string | null>(null)
  const [flipped, setFlipped] = useState(false)

  useEffect(() => { signInProblem().then(setProblem) }, [])

  function start() {
    setProblem(null)
    signIn().catch(e => {
      setProblem(e instanceof StoreError ? e.message : 'Có lỗi xảy ra. Thử lại.')
      document.documentElement.scrollTop = 0 // câu báo nằm ở đầu trang, còn nút thứ hai ở cuối
    })
  }

  return (
    <>
      <Meadow />
      <section className="garden" data-meadow-end>
        <h1>Mỗi từ bạn nhớ, cây lớn thêm</h1>
        <p>
          Lật thẻ để nhớ nghĩa, hoặc gõ từ để nhớ mặt chữ. Từ nào bạn nhớ thì lâu mới gặp lại, từ nào quên thì gặp lại sớm.
          Học ngay với bộ mẫu có phát âm, hoặc tự tạo bộ riêng.
        </p>
        {problem && <p className="message error" role="alert">{problem}</p>}
        <button className="button primary" onClick={start}>Tiếp tục với Google</button>
        <p className="small">Miễn phí. Tiến độ lưu theo tài khoản Google của bạn, nên học được trên cả điện thoại và máy tính.</p>
        <span data-horizon />
        <ol className="stages">
          {STAGES.map(([, name], stage) => <li key={name}><PlantPicture stage={stage} />{name}</li>)}
        </ol>
        <p className="small">Cây kết trái khi bạn có 50 thẻ đều đạt độ thuộc cao nhất.</p>
      </section>

      <section className="explain">
        <h2>Lật thử một thẻ</h2>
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

      <section className="explain">
        <h2>Càng nhớ, càng lâu mới phải ôn lại</h2>
        <p>Đây là lịch ôn của một thẻ mà lần nào bạn cũng chọn Nhớ. Nếu chọn Quên, thẻ sẽ quay lại sớm hơn.</p>
        <ol className="intervals">
          {EXAMPLE_INTERVALS.map(interval => <li key={interval}>{interval}</li>)}
        </ol>
      </section>

      <section className="explain closing">
        <h2>Bắt đầu với 1.050 từ theo 11 chủ đề</h2>
        <button className="button primary" onClick={start}>Đăng nhập và học ngay</button>
      </section>
    </>
  )
}
