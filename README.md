# Web học từ vựng

Web giúp người Việt học từ vựng tiếng Anh bằng thẻ và lịch ôn ngắt quãng: ai nhớ tốt thẻ nào thì lâu hơn mới gặp lại thẻ đó. Người học đăng nhập bằng Google, học bộ mẫu hoặc tự tạo bộ riêng, học bằng cách lật thẻ hoặc gõ từ. Thuật ngữ dùng trong dự án ghi ở [GLOSSARY.md](GLOSSARY.md).

Gồm ba phần, đều dùng gói miễn phí:

- Web tĩnh (React + Vite), đặt trên Cloudflare Pages.
- Database và đăng nhập trên Supabase. Cấu trúc database ở `supabase/migrations/`.
- File phát âm mẫu ở `public/audio/`, đi cùng web.
- Từ điển ở `public/dict/`, đi cùng web.

**Chưa thử trên dịch vụ thật** (tính tới 2026-12-23): nạp bộ mẫu, đăng nhập Google, đưa lên mạng, sao lưu và khôi phục. Các lệnh dưới đây lấy từ `--help` và tài liệu của Supabase, Cloudflare. Gặp khác thì tin màn hình thật.

Mọi lệnh chạy trong PowerShell, ở thư mục dự án.

## Chạy trên máy

Cần Node.js 24.2 trở lên.

```powershell
npm ci
npm run dev
```

Mở http://localhost:5173. Kiểm code trước khi đưa lên mạng:

```powershell
npm test
npm run build
```

## File `.env.local`

File này chứa địa chỉ và khóa của dự án Supabase, không được commit. Nếu chưa có thì tạo từ file mẫu (lệnh không ghi đè file đang có):

```powershell
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
```

| Tên biến | Lấy ở đâu | Bí mật? |
|---|---|---|
| `VITE_SUPABASE_URL` | hộp thoại **Connect** của dự án Supabase | Không |
| `VITE_SUPABASE_KEY` | khóa `sb_publishable_…`, trang **Settings > API Keys** | Không, nó nằm trong web |
| `SUPABASE_SECRET_KEY` | khóa `sb_secret_…`, cùng trang | **Có.** Ai có khóa này đọc và sửa được mọi dữ liệu |

Biến bắt đầu bằng `VITE_` được đóng gói vào web, ai cũng xem được. Đừng bao giờ dán khóa `sb_secret_…` vào biến `VITE_`, đừng gửi nó cho ai.

## Cài lần đầu

1. Tạo dự án Supabase gói Free, rồi điền `.env.local` như trên. Nhớ mật khẩu database đã đặt.
2. Trong Google Cloud, tạo OAuth client loại **Web application** ([hướng dẫn](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)). Đối tượng người dùng chọn **External**, chỉ xin quyền `openid`, email, profile. Ở **Authorized redirect URIs** dán địa chỉ callback mà Supabase hiện ở trang cấu hình Google.
3. Trong Supabase, dán Client ID và Client Secret vào nhà cung cấp Google, bật đăng nhập Google, **tắt** đăng nhập bằng email.
4. Đưa cấu trúc database lên. Lệnh thứ ba chỉ xem trước, chưa đổi gì:

```powershell
npx supabase login
npx supabase link
npx supabase db push --remote --dry-run
npx supabase db push --remote
```

5. Nạp bộ mẫu (mục dưới).
6. Tạo dự án Cloudflare Pages. `newvocab` là tên dự án, cũng là phần đầu của địa chỉ web; tên đã có người dùng thì Cloudflare thêm vài ký tự vào địa chỉ:

```powershell
npx wrangler login
npx wrangler pages project create newvocab --production-branch main
```

7. Đưa web lên (mục "Đưa web lên lại").
8. Trong Supabase, thêm `https://<tên-dự-án>.pages.dev/**` và `http://localhost:5173/**` vào danh sách địa chỉ được chuyển hướng ([hướng dẫn](https://supabase.com/docs/guides/auth/redirect-urls)), đặt Site URL là địa chỉ `pages.dev`.
9. Trong Google Auth Platform, mục **Branding**: trang chủ là `https://<tên-dự-án>.pages.dev`, chính sách quyền riêng tư là `https://<tên-dự-án>.pages.dev/privacy`. Rồi vào **Audience**, bấm **Publish app**. Trước bước này ứng dụng ở trạng thái Testing; theo [tài liệu Google](https://support.google.com/cloud/answer/15549945) (xem ngày 2026-12-24), chỉ xin ba quyền trên thì người ngoài danh sách thử vẫn đăng nhập được.

Web đổi cách lưu hay dùng dữ liệu người học thì sửa cả trang `src/screens/Privacy.tsx`.

Kiểu tải thẳng lên Cloudflare này sau không đổi sang tự động theo GitHub được; muốn đổi phải tạo dự án mới, địa chỉ web sẽ khác.

## Nạp bộ mẫu

```powershell
npm run load-samples
```

Kết quả mong đợi: 11 bộ, 1.050 thẻ. Chạy lại nhiều lần được, lệnh không xóa gì.

## Sửa bộ mẫu

Bộ mẫu nằm ở `samples/decks.json` (danh sách bộ) và mỗi bộ một file `.tsv` trong `samples/` (mỗi dòng một thẻ, 7 cột cách nhau bằng **tab**: `id`, `word`, `meaning`, `ipa`, `example`, `word_class`, `cloze_example`).

`cloze_example` là câu luyện cho bài điền từ: khác câu ví dụ, chứa đúng nguyên dạng của từ, không đặt "a/an" ngay trước từ. Bài đọc hiểu nằm ở `src/reading.json`; từ cần học viết là `[dạng trong bài|từ của thẻ]`, đáp án đúng đứng đầu (web tự trộn).

**Một id thẻ thuộc về một từ mãi mãi**, vì tiến độ của người học và file MP3 đi theo id.

- Sửa nghĩa, phiên âm, ví dụ: giữ nguyên id.
- Đổi sang từ khác (kể cả sửa chính tả của từ; chỉ đổi viết hoa hay khoảng trắng thì không tính): cấp id mới. Lệnh tạo id:

```powershell
[guid]::NewGuid().ToString()
```

- Thẻ mới: từ đó phải có bản ghi `En-us-<từ>.ogg` trên Wikimedia Commons.
- Bỏ một thẻ khỏi file: database vẫn giữ thẻ đó; `load-samples` chỉ liệt kê ra.
- Bỏ **cả một bộ** khỏi `decks.json`: **không có lệnh nào báo**, bộ vẫn còn trong database. Muốn xóa thì xóa trong Table Editor của Supabase; xóa thẻ hay bộ là mất luôn tiến độ của người học trên đó.
- `tests/samples.test.ts` đang đòi đúng 11 bộ: bộ đầu 50 thẻ, 10 bộ sau mỗi bộ 100 thẻ, không từ nào lặp giữa các bộ. Đổi số lượng thì sửa số trong test và mô tả trong `decks.json`.

Sau khi sửa:

```powershell
npm run audio
npm run narration
npm test
npm run load-samples
```

Có thẻ mới hay sửa câu, bài đọc thì đưa web lên lại, vì file MP3 đi cùng web.

## Đưa web lên lại

```powershell
npm run build
npx wrangler pages deploy dist --project-name newvocab --branch main
```

- `build` đóng gói hai biến `VITE_` trong `.env.local` vào web, nên phải build trên máy có file đó.
- Giữ `--branch main`: thiếu nó, Wrangler lấy tên nhánh git đang đứng và bản đưa lên có thể chỉ là bản xem thử.
- Có file migration mới thì chạy `npx supabase db push --remote` (xem trước bằng `--dry-run`) **trước** khi đưa web lên, vì web mới đọc cột mới.
- **Đừng chạy `npx supabase config push`:** nó thay cấu hình đăng nhập trên mạng (địa chỉ web, đăng nhập bằng email) bằng giá trị mặc định trong `supabase/config.jsonc`.

## Sao lưu

Gói Free không được coi là có sao lưu tự động, nên tự làm định kỳ.

Cần: mở **Docker Desktop** ([tải và cài](https://docs.docker.com/desktop/setup/install/windows-install/) nếu chưa có) và đợi nó chạy xong; đã `npx supabase login` và `npx supabase link`.

```powershell
npm run backup
```

File ra ở `backups/<năm-tháng-ngày-giờ>.sql`. Mỗi lần chạy ra một file mới, không đè bản cũ; lệnh hỏng thì không tạo file.

- File chứa **dữ liệu** của hai phần: `public` (bộ từ, thẻ, bộ đang học, tiến độ, thống kê) và `auth` (tài khoản người học, cần vì các bảng kia trỏ tới tài khoản). Phiên đăng nhập và nhật ký đăng nhập bị bỏ ra.
- File **không** chứa cấu trúc database (đã có trong `supabase/migrations/`), cấu hình Google, khóa, hay file MP3 (đã có trong dự án). Vậy giữ cả file sao lưu lẫn mã nguồn.
- File có email của người học. Không commit, không gửi đi; `backups/` đã nằm trong `.gitignore`. Nên chép thêm một bản sang chỗ khác ngoài máy này.

## Khôi phục vào dự án mới

Dùng khi dự án cũ mất hẳn. Dự án chỉ bị tạm dừng thì xem mục dưới, không cần làm việc này.

1. Tạo dự án Supabase mới, còn trống. **Đừng** nạp bộ mẫu, file sao lưu đã có sẵn bộ mẫu (nạp trước thì khôi phục báo trùng).
2. Nối và tạo cấu trúc:

```powershell
npx supabase link
npx supabase db push --remote
```

3. Trong hộp thoại **Connect**, chép chuỗi kết nối kiểu **Session pooler**, bỏ phần `:[YOUR-PASSWORD]` để mật khẩu không lưu vào lịch sử lệnh. Mở Docker Desktop rồi chạy (đổi tên file và chuỗi kết nối), gõ mật khẩu database khi được hỏi:

```powershell
docker run --rm -it -v "${PWD}\backups:/backups" postgres:17 psql --single-transaction --variable ON_ERROR_STOP=1 --file /backups/2026-12-23-200000.sql --dbname "CHUOI_KET_NOI"
```

Lỗi giữa chừng thì không có gì được ghi.

4. Làm lại các bước 2, 3, 8 của "Cài lần đầu" cho dự án mới (địa chỉ callback đã đổi), sửa `.env.local`, rồi đưa web lên lại. Người học phải đăng nhập lại.

## Khi Supabase tạm dừng dự án

Theo [tài liệu của Supabase](https://supabase.com/docs/guides/platform/free-project-pausing) (xem ngày 2026-12-23): dự án Free **ít hoạt động trong 7 ngày** sẽ bị tạm dừng; thường vài yêu cầu tới database mỗi ngày là đủ để không bị dừng. Supabase gửi email cảnh báo trước khoảng một tuần và email nữa khi đã dừng.

Khôi phục: mở [trang quản lý](https://supabase.com/dashboard), chọn tổ chức, chọn dự án đang dừng, bấm **Resume project**. Dữ liệu và cấu hình trở lại như cũ. Làm được trong **1 năm** kể từ lúc dừng.

## Giới hạn của gói miễn phí

- Database: **500 MB**. Dự án mới đã dùng sẵn khoảng 40–60 MB.
- Mỗi người học tối đa 50 bộ riêng và 3.000 thẻ tự tạo. Một tài khoản cố tình nhồi đầy mọi giới hạn chiếm khoảng **42 MB** (đo trên PGlite, chưa đo trên Supabase), tức khoảng **12 tài khoản** như vậy là vượt 500 MB, hoặc sớm hơn nếu tính phần đã dùng sẵn.
- Sửa đi sửa lại nhiều dòng (ôn nhiều lần) cũng làm file database phình ra cho tới khi Postgres tự dọn.
- Xem dung lượng: trang [Database Reports](https://supabase.com/dashboard/project/_/observability/database). Vượt hạn mức lâu, Supabase có thể chặn yêu cầu (lỗi 402); đĩa đầy 95% thì database chuyển sang chỉ đọc ([chi tiết](https://supabase.com/docs/guides/platform/database-size)). Gói miễn phí có thể thay đổi.

## Bản đọc sẵn (giọng AI)

Câu luyện của bộ mẫu và các bài đọc do giọng AI đọc sẵn, file ở `public/narration/`. Dùng mô hình [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0), giọng `af_heart`, qua gói `kokoro-js`; chạy trên máy của bạn, không tốn phí.

Sửa câu trong `samples/*.tsv` hay sửa bài đọc thì chạy:

```powershell
npm run narration
```

- Cần `ffmpeg` trong PATH. Lần chạy đầu tải mô hình khoảng 326 MB.
- Lệnh chỉ tạo file cho chữ mới và xóa file không còn dùng. Tên file đi theo chữ được đọc, nên câu đã sửa không phát nhầm bản cũ.
- Giọng máy hay đọc sai từ một mặt chữ hai cách đọc (*use*, *close*, *live*, *read*, *tear*…). Lệnh in ra phiên âm của câu mới có các từ đó; sai thì thêm vào `scripts/pronunciations.ts` rồi chạy `npm run narration -- --fixed`.
- Đổi giọng hay cách nén trong `scripts/make-narration.ts` thì xóa `public/narration` rồi chạy lại.
- `npm audit` có cảnh báo ở các thư viện mà `kokoro-js` kéo theo. Chúng chỉ chạy trên máy lúc tạo giọng, không nằm trong web (`npm audit --omit=dev`).

## Từ điển

Dữ liệu tra từ đã có sẵn trong `public/dict/`, chỉ cần tạo lại khi đổi nguồn, sửa `scripts/build-dict.ts` hoặc sửa bộ mẫu. Chuẩn bị một thư mục gồm:

- `AnhViet/` và `VietAnh/`: giải nén `VietAnh.zip` ở [OVDP, thư mục Stardict/English](https://sourceforge.net/projects/ovdp/files/Stardict/English/).
- `kaikki.org-dictionary-Vietnamese.jsonl`: tải ở [kaikki.org](https://kaikki.org/dictionary/Vietnamese/).

```powershell
npm run dict -- D:\du-lieu-tu-dien
npm test
```

Bộ Hồ Ngọc Đức theo giấy phép GPL, Wiktionary theo CC BY-SA 4.0. Đừng bỏ trang **Nguồn từ điển** hay file `public/dict/GPL-3.0.txt`. Tải bản Wiktionary mới thì sửa ngày trích trong `src/screens/DictCredits.tsx`.

## Phát âm mẫu và giấy phép

1.050 file MP3 là giọng người thật lấy từ Wikimedia Commons: 958 file theo giấy phép CC BY-SA 3.0, 36 file CC BY-SA 4.0, 1 file CC BY 3.0, 7 file CC0 và 48 file thuộc phạm vi công cộng. Người đọc, giấy phép và đường dẫn gốc của từng file ghi trong `public/audio/credits.json` và hiện ở trang **Nguồn âm thanh** của web.

Giấy phép CC BY-SA yêu cầu ghi công, nên đừng bỏ trang đó hay file `credits.json`. Nếu cắt, ghép hay chỉnh file âm thanh thì bản đã chỉnh phải giữ cùng giấy phép và ghi rõ là đã sửa.
