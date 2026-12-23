// Nạp bộ mẫu vào Supabase. Chạy: npm run load-samples. Chạy lại được nhiều lần, không xóa gì.
import { fileURLToPath } from 'node:url'
import { createClient } from '@supabase/supabase-js'
import { checkAudio, readDecks } from './samples.ts'

function must<T>({ data, error }: { data: T; error: { message: string } | null }): T {
  if (error) throw new Error(`Supabase báo lỗi: ${error.message}`)
  return data
}

/** Trả về các thẻ có trong database nhưng không còn trong file. */
export async function loadSamples(root: string, env: Record<string, string | undefined>) {
  const missing = ['VITE_SUPABASE_URL', 'SUPABASE_SECRET_KEY'].filter(name => !env[name])
  if (missing.length) throw new Error(`Thiếu biến ${missing.join(', ')}. Thêm vào file .env.local rồi chạy lại.`)
  const decks = readDecks(root)
  checkAudio(root, decks)

  const db = createClient(env.VITE_SUPABASE_URL!, env.SUPABASE_SECRET_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } })
  must(await db.from('decks').upsert(decks.map(({ id, name, description }) => ({ id, owner_id: null, name, description }))))
  must(await db.from('cards').upsert(decks.flatMap(deck => deck.cards.map(card => ({ ...card, deck_id: deck.id })))))

  const extra: { id: string; word: string }[] = []
  for (const deck of decks) {
    const known = new Set(deck.cards.map(card => card.id))
    // Đọc đến khi hết dòng: máy chủ có thể trả ít hơn số xin.
    for (let from = 0; ;) {
      const page = must(await db.from('cards').select('id, word').eq('deck_id', deck.id).order('id').range(from, from + 999))!
      if (!page.length) break
      extra.push(...page.filter(card => !known.has(card.id)))
      from += page.length
    }
  }
  return extra
}

if (import.meta.main) {
  try {
    const extra = await loadSamples(fileURLToPath(new URL('..', import.meta.url)), process.env)
    console.log('Đã nạp bộ mẫu.')
    if (extra.length) {
      console.log(`${extra.length} thẻ có trong database nhưng không có trong file (không xóa):`)
      for (const card of extra) console.log(`  ${card.id}  ${card.word}`)
    }
  } catch (error) {
    console.error((error as Error).message)
    process.exitCode = 1
  }
}
