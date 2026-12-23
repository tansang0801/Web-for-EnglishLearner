import { deleteAccount, type Learner, signOut } from '../store.ts'
import { Alert, useAction } from '../useLoad.tsx'

export function Account({ learner }: { learner: Learner }) {
  const { busy, error, run } = useAction()
  // Xong thì onLearnerChange đưa về trang giới thiệu, không cần chuyển trang ở đây.
  const remove = () => {
    if (!confirm('Xóa tài khoản sẽ mất toàn bộ bộ riêng và toàn bộ tiến độ học của bạn. Không thể khôi phục. Xóa?')) return
    run(deleteAccount)
  }
  return (
    <>
      <h1>Tài khoản</h1>
      <p>Đăng nhập bằng <strong>{learner.email}</strong></p>
      <Alert error={error} />
      <div className="actions">
        <button className="button" disabled={busy} onClick={() => run(signOut)}>Đăng xuất</button>
        <button className="button danger" disabled={busy} onClick={remove}>Xóa tài khoản</button>
      </div>
    </>
  )
}
