// Sao lưu phần dữ liệu của database trên Supabase. Chạy: npm run backup
// Cần làm trước: npx supabase login, npx supabase link, mở Docker Desktop.
import { spawnSync } from 'node:child_process'
import { mkdirSync, renameSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

// Phiên đăng nhập, mã dùng một lần và nhật ký đăng nhập: khôi phục không cần, lộ file thì nguy hiểm.
const SKIP = ['sessions', 'refresh_tokens', 'mfa_amr_claims', 'one_time_tokens', 'flow_state', 'audit_log_entries']
  .map(table => `auth.${table}`)

const shell = (command: string, cwd: string) =>
  spawnSync(command, { cwd, shell: true, stdio: command === 'docker info' ? 'ignore' : 'inherit' }).status === 0

export function backup(root: string, run = shell): string {
  // YYYY-MM-DD-hhmmss theo giờ máy: có cả giờ để bản sau không đè bản tốt trước đó.
  const file = `backups/${new Date().toLocaleString('sv-SE').replace(' ', '-').replaceAll(':', '')}.sql`
  const part = `${file}.part`
  mkdirSync(join(root, 'backups'), { recursive: true })
  // Ghi ra file tạm: lệnh hỏng vẫn để lại file rỗng hoặc dở, không được trông như bản sao lưu tốt.
  try {
    // auth giữ tài khoản người học: các bảng trong public trỏ tới auth.users.
    if (!run(`npx supabase db dump --remote --data-only --schema public,auth -x ${SKIP} -f ${part}`, root)) {
      throw new Error(run('docker info', root)
        ? 'Chưa sao lưu được. Xem lỗi ở trên; nếu chưa đăng nhập hoặc chưa nối dự án thì chạy npx supabase login và npx supabase link.'
        : 'Chưa sao lưu được vì Docker Desktop chưa chạy (hoặc chưa cài). Mở Docker Desktop, đợi nó khởi động xong rồi chạy lại.')
    }
    renameSync(join(root, part), join(root, file))
  } finally {
    rmSync(join(root, part), { force: true })
  }
  return file
}

if (import.meta.main) {
  try {
    console.log(`Đã sao lưu vào ${backup(fileURLToPath(new URL('..', import.meta.url)))}. File có email của người học, giữ kín.`)
  } catch (error) {
    console.error((error as Error).message)
    process.exitCode = 1
  }
}
