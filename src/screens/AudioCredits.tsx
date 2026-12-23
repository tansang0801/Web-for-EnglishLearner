import { useLoad } from '../useLoad.tsx'

type Credit = { word: string; author: string; license: string; licenseUrl: string; source: string }

// Chỉ http(s) mới thành link: tệp credits.json không đáng tin tới mức cho chạy javascript:.
function Out({ href, children }: { href: string; children: string }) {
  return /^https?:\/\//i.test(href) ? <a href={href} rel="noreferrer">{children}</a> : <>{children}</>
}

const host = (url: string) => { try { return new URL(url).hostname } catch { return url } }

export function AudioCredits() {
  // Thiếu tệp thì máy chủ trả trang HTML: json() lỗi và rơi vào câu báo lỗi chung.
  const { data, view } = useLoad<Credit[]>(async () => {
    const credits = await (await fetch('/audio/credits.json')).json()
    if (!Array.isArray(credits)) throw new TypeError('credits.json không phải danh sách')
    return credits
  }, [])
  if (view) return view
  return (
    <>
      <h1>Nguồn âm thanh</h1>
      <p>Giấy phép yêu cầu ghi rõ người đọc và nguồn của từng file phát âm.</p>
      <ul className="list">
        {data!.map(c => (
          <li key={c.word}>
            <p><strong>{c.word}</strong> · {c.author}</p>
            <p className="muted"><Out href={c.licenseUrl}>{c.license}</Out> · <Out href={c.source}>{host(c.source)}</Out></p>
          </li>
        ))}
      </ul>
    </>
  )
}
