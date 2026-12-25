import { Component, lazy, type ReactNode, Suspense, useEffect, useState } from 'react'
import { BrowserRouter, Link, NavLink, Route, Routes, useLocation, useNavigationType } from 'react-router'
import { Icon } from './Icon.tsx'
import { Account } from './screens/Account.tsx'
import { AudioCredits } from './screens/AudioCredits.tsx'
import { DictCredits } from './screens/DictCredits.tsx'
import { DeckDetail } from './screens/DeckDetail.tsx'
import { Decks } from './screens/Decks.tsx'
import { Home } from './screens/Home.tsx'
import { Landing } from './screens/Landing.tsx'
import { Match, Practice, Quiz } from './screens/Practice.tsx'
import { Privacy } from './screens/Privacy.tsx'
import { type Learner, onLearnerChange, StoreError } from './store.ts'
import { Loading } from './useLoad.tsx'

// Tải riêng: chỉ lúc học mới cần thư viện tính lịch ôn.
const Study = lazy(async () => ({ default: (await import('./screens/Study.tsx')).Study }))
// Tải riêng cùng các bài đọc.
const ReadingList = lazy(async () => ({ default: (await import('./screens/Reading.tsx')).ReadingList }))
const ReadingPage = lazy(async () => ({ default: (await import('./screens/Reading.tsx')).ReadingPage }))
// Tải riêng: phần tra từ điển.
const Lookup = lazy(async () => ({ default: (await import('./screens/Lookup.tsx')).Lookup }))

export function App() {
  return <ErrorBoundary><BrowserRouter><Shell /></BrowserRouter></ErrorBoundary>
}

const titled = (name: string, screen: ReactNode) => <><title>{`${name} · Học từ vựng`}</title>{screen}</>
const narrow = (name: string, screen: ReactNode) => titled(name, <div className="narrow">{screen}</div>)
const later = (name: string, screen: ReactNode) => narrow(name, <Suspense fallback={<Loading />}>{screen}</Suspense>)
const study = (name: string, mode: 'flip' | 'type' | 'ladder') =>
  narrow(name, <Suspense fallback={<Loading />}><Study mode={mode} /></Suspense>)

function Shell() {
  const [learner, setLearner] = useState<Learner | null>() // undefined: chưa biết đã đăng nhập hay chưa
  const { pathname } = useLocation()
  const navigation = useNavigationType()

  useEffect(() => onLearnerChange(setLearner), [])
  // POP là Quay lại hoặc Tiến: để trình duyệt tự giữ chỗ đang cuộn.
  useEffect(() => { if (navigation !== 'POP') document.documentElement.scrollTop = 0 }, [pathname])

  return (
    <>
      <header>
        <Link className="brand" to="/"><img src="/favicon.svg" alt="" width="32" height="32" />Học từ vựng</Link>
        {learner && (
          <nav aria-label="Chính">
            <NavLink to="/" end><Icon name="home" />Trang chính</NavLink>
            <NavLink to="/decks"><Icon name="decks" />Bộ từ</NavLink>
            <NavLink to="/reading"><Icon name="reading" />Đọc hiểu</NavLink>
            <NavLink to="/lookup"><Icon name="lookup" />Tra từ</NavLink>
            <NavLink to="/account"><Icon name="account" />Tài khoản</NavLink>
          </nav>
        )}
      </header>
      <main>
        {/* key: đổi người học thì mọi màn hình tải lại từ đầu */}
        <Routes key={learner?.id}>
          {/* Màn hình xem được khi chưa đăng nhập đặt ở đây. */}
          <Route path="/audio-credits" element={narrow('Nguồn âm thanh', <AudioCredits />)} />
          <Route path="/dict-credits" element={narrow('Nguồn từ điển', <DictCredits />)} />
          <Route path="/privacy" element={narrow('Quyền riêng tư', <Privacy />)} />
          {learner ? (
            <>
              {/* Màn hình cần đăng nhập đặt ở đây. */}
              <Route path="/" element={titled('Trang chính', <Home />)} />
              <Route path="/account" element={narrow('Tài khoản', <Account learner={learner} />)} />
              <Route path="/decks" element={titled('Bộ từ', <Decks />)} />
              <Route path="/decks/:id" element={<DeckDetail />} />
              <Route path="/practice" element={titled('Luyện thêm', <Practice />)} />
              <Route path="/decks/:id/match" element={narrow('Ghép cặp', <Match />)} />
              <Route path="/decks/:id/quiz" element={narrow('Trắc nghiệm', <Quiz />)} />
              <Route path="/reading" element={later('Đọc hiểu', <ReadingList />)} />
              <Route path="/reading/:id" element={later('Đọc hiểu', <ReadingPage />)} />
              <Route path="/lookup" element={titled('Tra từ', <div className="lookup"><Suspense fallback={<Loading />}><Lookup /></Suspense></div>)} />
              <Route path="/study/ladder" element={study('Học theo bậc', 'ladder')} />
              <Route path="/study/flip" element={study('Lật thẻ', 'flip')} />
              <Route path="/study/type" element={study('Gõ từ', 'type')} />
              <Route path="*" element={narrow('Không tìm thấy trang', <NotFound />)} />
            </>
          ) : (
            <Route path="*" element={learner === null ? <Landing /> : <Loading />} />
          )}
        </Routes>
      </main>
      <footer>
        <Link to="/privacy">Quyền riêng tư</Link>
        <Link to="/audio-credits">Nguồn âm thanh</Link>
        <Link to="/dict-credits">Nguồn từ điển</Link>
        <a href="https://www.facebook.com/thuynguyen216" rel="noreferrer" aria-label="Facebook" title="Facebook"><Icon name="facebook" /></a>
        <a href="https://www.instagram.com/itzz_narty/" rel="noreferrer" aria-label="Instagram" title="Instagram"><Icon name="instagram" /></a>
      </footer>
    </>
  )
}

const NotFound = () => (
  <>
    <h1>Không tìm thấy trang</h1>
    <p>Đường dẫn này không có trong web. <Link to="/">Về trang chính</Link></p>
  </>
)

class ErrorBoundary extends Component<{ children: ReactNode }, { error?: unknown }> {
  state: { error?: unknown } = {}
  static getDerivedStateFromError = (error: unknown) => ({ error })

  render() {
    if (!('error' in this.state)) return this.props.children
    const { error } = this.state
    return (
      <main>
        <h1>Có lỗi xảy ra</h1>
        <p className="message error" role="alert">
          {error instanceof StoreError ? error.message : 'Tải lại trang để tiếp tục. Những lượt ôn đã lưu không bị mất.'}
        </p>
        <button className="button primary" onClick={() => location.reload()}>Tải lại trang</button>
      </main>
    )
  }
}
