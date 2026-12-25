// Tạo bản đọc sẵn (giọng AI Kokoro) cho câu và bài đọc còn thiếu. Chạy: npm run narration (máy cần có ffmpeg).
// Thêm --fixed để tạo lại những file có câu nằm trong pronunciations.ts.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs'
import { basename, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { KokoroTTS, TextSplitterStream } from 'kokoro-js'
import { narrationPath, splitSentences } from '../src/narration.ts'
import { FIXES } from './pronunciations.ts'
import { narrationTexts, readDecks } from './samples.ts'

// Đổi giọng hay cách nén thì xóa public/narration rồi chạy lại: tên file chỉ đi theo chữ.
const VOICE = 'af_heart'
const TRIM = 'silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05,areverse'
// Từ hay bị đọc sai. Câu mới có các từ này thì in phiên âm ra để người soạn dò.
const WATCH = /\b(use|uses|close|live|lives|read|tear|tears|wind|bow|lead|row|wound|bass)\b/i

const root = fileURLToPath(new URL('..', import.meta.url))
const dir = join(root, 'public/narration')
mkdirSync(dir, { recursive: true })
const wanted = new Map(narrationTexts(readDecks(root)).map(text => [basename(narrationPath(text)), text]))
const redo = process.argv.includes('--fixed')
const todo = [...wanted].filter(([name, text]) => !existsSync(join(dir, name)) || (redo && splitSentences(text).some(s => s in FIXES)))

if (todo.length) {
  const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'fp32', device: 'cpu' })

  async function say(sentence: string) {
    const input = new TextSplitterStream()
    input.push(sentence)
    input.close()
    const clips: Float32Array[] = []
    const fix = FIXES[sentence]
    let heard = ''
    let fixed = false
    for await (const { phonemes, audio } of tts.stream(input, { voice: VOICE })) {
      heard += phonemes
      let clip = audio
      if (fix && phonemes.includes(fix[0])) {
        const { input_ids } = tts.tokenizer(phonemes.replaceAll(fix[0], fix[1]), { truncation: true })
        clip = await tts.generate_from_ids(input_ids, { voice: VOICE })
        fixed = true
      }
      clips.push(clip.audio as Float32Array)
    }
    if (fix && !fixed) throw new Error(`Không thấy "${fix[0]}" để sửa trong: ${sentence} → ${heard}`)
    if (!fix && WATCH.test(sentence)) console.log(`Dò phát âm: ${sentence} → ${heard}`)
    return clips
  }

  const RATE = 24000 // tần số của Kokoro
  for (const [i, [name, text]] of todo.entries()) {
    const parts: Float32Array[] = []
    for (const sentence of splitSentences(text)) {
      if (parts.length) parts.push(new Float32Array(RATE / 4)) // nghỉ giữa các câu
      parts.push(...await say(sentence))
    }
    // Ghi qua file tạm để đứt giữa chừng không để lại file dở.
    const file = join(dir, name)
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', 'pipe:0',
      '-af', `${TRIM},${TRIM},loudnorm=I=-18:TP=-1.5`, '-ar', String(RATE), '-b:a', '64k', '-f', 'mp3', `${file}.part`],
    { input: Buffer.concat(parts.map(part => Buffer.from(part.buffer, part.byteOffset, part.byteLength))) })
    renameSync(`${file}.part`, file)
    if ((i + 1) % 100 === 0) console.log(`${i + 1}/${todo.length}`)
  }
}

// Xóa sau cùng, để tạo lỗi giữa chừng thì bản cũ vẫn còn. Câu đã sửa hay đã bỏ thì file cũ không ai gọi nữa.
const extra = readdirSync(dir).filter(name => !wanted.has(name))
for (const name of extra) rmSync(join(dir, name))
console.log(`Tạo ${todo.length} file, giữ ${wanted.size - todo.length} file, xóa ${extra.length} file thừa.`)
