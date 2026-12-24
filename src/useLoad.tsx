import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { StoreError } from './store.ts'

type Result<T> = { key: object; loaded?: { data: T }; failed?: string }
function explain(error: unknown): string {
  if (!(error instanceof StoreError) || error.unexpected) console.error(error)
  return error instanceof StoreError ? error.message : 'Có lỗi xảy ra. Thử lại, hoặc tải lại trang.'
}

type Load<T> = {
  data?: T
  view: ReactNode | null // hiện thay cho màn hình khi chưa có dữ liệu: đang tải, hoặc lỗi
  reloadError: ReactNode | null // hiện kèm dữ liệu cũ khi tải lại bị lỗi
  reload(): void
}

export function useLoad<T>(load: () => Promise<T>, deps: unknown[]): Load<T> {
  const key = useMemo(() => ({}), deps) // đổi khi deps đổi, để dữ liệu của deps cũ không lọt vào lần vẽ nào
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<Result<T>>()

  useEffect(() => {
    let current = true
    load().then(
      data => { if (current) setResult({ key, loaded: { data } }) },
      error => {
        if (!current) return
        const failed = explain(error)
        setResult(r => ({ key, loaded: r?.key === key ? r.loaded : undefined, failed }))
      },
    )
    return () => { current = false }
  }, [key, attempt])

  // Giữ dữ liệu đang hiện, để không mất chỗ đang cuộn và ô đang gõ.
  function reload() {
    setResult(r => r && { ...r, failed: undefined })
    setAttempt(n => n + 1)
  }

  const { loaded, failed } = result?.key === key ? result : {}
  const problem = failed ? (
    <div className="message error" role="alert">
      <p>{failed}</p>
      <button className="button" onClick={reload}>Thử lại</button>
    </div>
  ) : null
  if (loaded) return { data: loaded.data, view: null, reloadError: problem, reload }
  return { view: problem ?? <Loading />, reloadError: null, reload }
}

// Tab để qua đêm còn hiện dữ liệu của ngày cũ: mở lại thì tải lại.
export function useReloadOnReturn(reload: () => void) {
  useEffect(() => {
    const changed = () => { if (document.visibilityState === 'visible') reload() }
    document.addEventListener('visibilitychange', changed)
    return () => document.removeEventListener('visibilitychange', changed)
  })
}

export const Loading = () => <p className="message" role="status">Đang tải…</p>

// Một thao tác ghi: khóa nút trong lúc chạy, giữ câu báo lỗi nếu hỏng.
export function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError(undefined)
    try {
      await action()
    } catch (e) {
      setError(explain(e))
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, setError, run }
}

// Dùng làm ref: đưa tiêu điểm tới phần vừa hiện ra mà không kéo trang.
export const focus = (element: HTMLElement | null) => element?.focus({ preventScroll: true })

export const Alert = ({ error }: { error?: string }) =>
  error ? <p className="message error" role="alert">{error}</p> : null

// Sau khi lưu, khóa tới khi có danh sách mới hơn. Ghi theo danh sách mới nhất, vì một lần tải khác có thể xong trong lúc đang lưu.
export function useListLock(list: object) {
  const latest = useRef(list)
  useEffect(() => { latest.current = list })
  const [lockedOn, setLockedOn] = useState<object>()
  return { locked: lockedOn === list, lock: () => setLockedOn(latest.current) }
}
