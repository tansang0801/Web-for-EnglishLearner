import { useEffect, useRef, useSyncExternalStore } from 'react'
import type { SessionCard } from './session.ts'

// Có trình duyệt không có giọng đọc.
const synth = () => globalThis.speechSynthesis as SpeechSynthesis | undefined

// Chỉ chọn ngôn ngữ và để trình duyệt tự chọn giọng: trên máy Mac, giọng đầu danh sách là giọng đùa.
function englishLang(): string | undefined {
  const langs = (synth()?.getVoices() ?? []).map(v => v.lang.replace('_', '-')).filter(lang => /^en\b/i.test(lang))
  return langs.find(lang => lang === 'en-US') ?? langs[0]
}

// Tra từ cần đúng vùng: 'en-US', 'en-GB', 'vi'.
const hasVoice = (lang: string) => (synth()?.getVoices() ?? []).some(v => v.lang.replace('_', '-').toLowerCase().startsWith(lang.toLowerCase()))

// Danh sách giọng tải chậm. Safari cũ có speechSynthesis nhưng không nghe được sự kiện này.
function onVoicesChanged(changed: () => void) {
  synth()?.addEventListener?.('voiceschanged', changed)
  return () => synth()?.removeEventListener?.('voiceschanged', changed)
}

export const useHasEnglishVoice = (): boolean => useSyncExternalStore(onVoicesChanged, () => !!englishLang())

export const useHasVoice = (lang: string): boolean => useSyncExternalStore(onVoicesChanged, () => hasVoice(lang))

const START_MS = 4000 // quá chừng này mà chưa ra tiếng thì coi là hỏng
let playing: HTMLAudioElement | undefined
let turn = 0 // tăng mỗi lần dừng, để lần nghe cũ biết mình bị dừng chứ không phải hỏng

export function stopSpeaking(): void {
  turn++
  playing?.pause()
  playing = undefined
  synth()?.cancel()
}

function playFile(src: string): Promise<void> {
  playing = new Audio(src)
  return Promise.race([playing.play(), new Promise<never>((_resolve, reject) => {
    setTimeout(() => reject(new Error('File không bắt đầu phát')), START_MS)
  })])
}

function readAloud(text: string, lang = englishLang()): Promise<void> {
  if (!lang) return Promise.reject(new Error('Không có giọng đọc'))
  // Đọc từng câu: một số giọng của Chrome tự tắt giữa chừng với đoạn dài.
  const sentences = text.split(/(?<=[.!?]["”]?)\s+/)
  return new Promise((resolve, reject) => {
    // iPhone có thể bỏ qua lệnh đọc mà không báo sự kiện nào.
    const timer = setTimeout(() => reject(new Error('Giọng đọc không bắt đầu')), START_MS)
    sentences.forEach((sentence, i) => {
      const speech = new SpeechSynthesisUtterance(sentence)
      speech.lang = lang
      speech.onstart = () => clearTimeout(timer)
      if (i === sentences.length - 1) speech.onend = () => resolve()
      speech.onerror = ({ error }) => reject(new Error(error))
      speechSynthesis.speak(speech)
    })
  })
}

// Ném lỗi khi không phát được bằng cách nào. Không chờ gì trước lệnh phát đầu tiên: iPhone chỉ cho phát ngay trong lần bấm.
export async function speak(word: string, file: string | null, lang?: string): Promise<void> {
  stopSpeaking()
  const mine = turn
  try {
    await (file ? playFile(file).catch(() => {
      if (mine !== turn) return
      playing!.pause()
      return readAloud(word, lang)
    }) : readAloud(word, lang))
  } catch (e) {
    if (mine !== turn) return
    stopSpeaking()
    throw e
  }
}

// Tải sẵn cả file phát âm mẫu khi thẻ hiện ra: Safari có thể không phát thẳng từ Cloudflare Pages, vì ở đó không tải được từng đoạn.
export type Spoken = Pick<SessionCard, 'id' | 'word' | 'isSample'>
export function useSpeak({ id, word, isSample }: Spoken): () => Promise<void> {
  const path = `/audio/${id}.mp3`
  const file = useRef(isSample ? path : null) // chưa tải xong thì phát thẳng từ đường dẫn; null: dùng giọng trình duyệt

  useEffect(() => {
    if (!isSample) return stopSpeaking
    const leaving = new AbortController()
    let url: string | undefined
    async function load() {
      try {
        const response = await fetch(path, { signal: leaving.signal })
        // Thiếu file thì máy chủ trả trang HTML với mã 200.
        if (!response.ok || !response.headers.get('content-type')?.startsWith('audio/')) throw new Error('Không có file âm thanh')
        const blob = await response.blob()
        if (!leaving.signal.aborted) file.current = url = URL.createObjectURL(blob)
      } catch {
        if (!leaving.signal.aborted) file.current = null
      }
    }
    load()
    return () => {
      leaving.abort()
      stopSpeaking() // không để tiếng của thẻ này đọc lên ở thẻ sau
      if (url) URL.revokeObjectURL(url)
      file.current = path
    }
  }, [])

  return () => speak(word, file.current)
}
