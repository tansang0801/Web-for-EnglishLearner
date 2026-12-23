import { useSyncExternalStore } from 'react'

// Có trình duyệt không có giọng đọc.
const synth = () => globalThis.speechSynthesis as SpeechSynthesis | undefined

// Chỉ chọn ngôn ngữ và để trình duyệt tự chọn giọng: trên máy Mac, giọng đầu danh sách là giọng đùa.
function englishLang(): string | undefined {
  const langs = (synth()?.getVoices() ?? []).map(v => v.lang.replace('_', '-')).filter(lang => /^en\b/i.test(lang))
  return langs.find(lang => lang === 'en-US') ?? langs[0]
}

// Danh sách giọng tải chậm. Safari cũ có speechSynthesis nhưng không nghe được sự kiện này.
function onVoicesChanged(changed: () => void) {
  synth()?.addEventListener?.('voiceschanged', changed)
  return () => synth()?.removeEventListener?.('voiceschanged', changed)
}

export const useHasEnglishVoice = (): boolean => useSyncExternalStore(onVoicesChanged, () => !!englishLang())

let playing: HTMLAudioElement | undefined

export function stopSpeaking(): void {
  playing?.pause()
  playing = undefined
  synth()?.cancel()
}

// Ném lỗi khi không phát được bằng cách nào.
export async function speak(card: { id: string; word: string; isSample: boolean }): Promise<void> {
  stopSpeaking()
  if (card.isSample) {
    const audio = playing = new Audio(`/audio/${card.id}.mp3`)
    try {
      return await audio.play()
    } catch {
      if (playing !== audio) return // đã bị dừng, không phải hỏng
    }
  }
  const lang = englishLang()
  if (!lang) throw new Error('Không có giọng tiếng Anh')
  await new Promise<void>((resolve, reject) => {
    const speech = new SpeechSynthesisUtterance(card.word)
    speech.lang = lang
    speech.onend = () => resolve()
    speech.onerror = ({ error }) => error === 'canceled' || error === 'interrupted' ? resolve() : reject(new Error(error))
    speechSynthesis.speak(speech)
  })
}
