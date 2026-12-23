import { type ReactNode, useEffect, useMemo, useState } from 'react'
import { StoreError } from './store.ts'

type Result<T> = { key: object; loaded?: { data: T }; failed?: { error: unknown } }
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
        if (!(error instanceof StoreError) || error.unexpected) console.error(error)
        setResult(r => ({ key, loaded: r?.key === key ? r.loaded : undefined, failed: { error } }))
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
      <p>{failed.error instanceof StoreError ? failed.error.message : 'Có lỗi xảy ra. Thử lại, hoặc tải lại trang.'}</p>
      <button className="button" onClick={reload}>Thử lại</button>
    </div>
  ) : null
  if (loaded) return { data: loaded.data, view: null, reloadError: problem, reload }
  return { view: problem ?? <Loading />, reloadError: null, reload }
}

export const Loading = () => <p className="message" role="status">Đang tải…</p>
