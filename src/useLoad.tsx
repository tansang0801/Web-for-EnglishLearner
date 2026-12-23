import { type ReactNode, useEffect, useMemo, useState } from 'react'
import { StoreError } from './store.ts'

type Result<T> = { key: object; data?: T; error?: unknown }

export function useLoad<T>(load: () => Promise<T>, deps: unknown[]): { data?: T; view: ReactNode | null; reload(): void } {
  const key = useMemo(() => ({}), deps) // đổi khi deps đổi, để dữ liệu của deps cũ không lọt vào lần vẽ nào
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<Result<T>>()

  useEffect(() => {
    let current = true
    load().then(
      data => { if (current) setResult({ key, data }) },
      error => { if (current) setResult({ key, error }) },
    )
    return () => { current = false }
  }, [key, attempt])

  // Giữ dữ liệu đang hiện trong lúc tải lại, để không mất chỗ đang cuộn và ô đang gõ.
  function reload() {
    setResult(r => r && 'error' in r ? undefined : r)
    setAttempt(n => n + 1)
  }

  const now = result?.key === key ? result : undefined
  if (!now) return { view: <Loading />, reload }
  if (!('error' in now)) return { data: now.data, view: null, reload }
  return {
    view: (
      <div className="message error" role="alert">
        <p>{now.error instanceof StoreError ? now.error.message : 'Có lỗi xảy ra. Thử lại, hoặc tải lại trang.'}</p>
        <button className="button" onClick={reload}>Thử lại</button>
      </div>
    ),
    reload,
  }
}

export const Loading = () => <p className="message" role="status">Đang tải…</p>
