import { useState } from 'react'
import { Icon } from './Icon.tsx'
import { type Spoken, useHasEnglishVoice, useSpeak } from './speech.ts'
import { Alert } from './useLoad.tsx'

// hidden: chưa hiện nút nhưng đã tải sẵn file. compact: chỉ có hình, tên nút kèm từ để phân biệt trong danh sách.
export function Listen({ card, hidden, compact }: { card: Spoken; hidden?: boolean; compact?: boolean }) {
  const hasVoice = useHasEnglishVoice()
  const [failed, setFailed] = useState(false)
  const speak = useSpeak(card)
  if (hidden || (!card.isSample && !hasVoice)) return null

  function listen() {
    setFailed(false)
    speak().catch(() => setFailed(true))
  }

  return (
    <>
      <p className="listen">
        <button className="button" aria-label={compact ? `Nghe ${card.word}` : undefined} onClick={listen}><Icon name="speaker" />{!compact && 'Nghe'}</button>
      </p>
      <Alert error={failed ? 'Chưa phát được âm thanh trên thiết bị này.' : undefined} />
    </>
  )
}
