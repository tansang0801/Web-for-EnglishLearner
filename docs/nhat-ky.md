# Nhật ký

## 2026-12-23: Task 1, khung dự án

- Làm: tạo `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `.env.example`, `src/main.tsx`; cài gói theo kế hoạch.
- Kiểm tra: `npm run build`, `npm test`.
- Kết quả: `npm run build` ra `dist/index.html` (0.32 kB), không lỗi, không cảnh báo; `npm test` thoát 0 ("No test files found", do chưa có test).

## 2026-12-23: Task 2, chấm gõ từ và nhập danh sách

- Làm: thêm `src/answer.ts` (`checkAnswer`, `hint`), `src/importList.ts` (`normalizeWord`, `cardError`, `parseList`, `LIMITS`) và test tương ứng; viết test trước, thấy fail rồi mới viết code.
- Kiểm tra: `npx vitest run tests/answer.test.ts tests/importList.test.ts`, `npm test`, `npm run build`.
- Kết quả: trước khi có code, 2 file test fail vì thiếu module; sau đó 2 file, 7 test đều pass; build ra `dist/` không lỗi, không cảnh báo.

## 2026-12-23: Task 3, lịch ôn và buổi học

- Làm: thêm `src/schedule.ts` (`review`, `previewDue`, `formatInterval`; ts-fsrs 6.0.1, FSRS-6, `strengthDays` = `stability`), `src/session.ts` (`advance`, `localDay`) và test; bỏ `passWithNoTests`. Viết test trước, thấy fail vì thiếu module rồi mới viết code.
- Đã thử FSRS-7 (bản kế hoạch đầu) và bỏ: thẻ mới hẹn 1 phút / 860 phút (14,3 giờ) / 6879,9 phút (4,8 ngày) / 53,9 ngày, làm test "Nhớ = 10 phút" fail (14 pass, 1 fail), vì FSRS-7 mặc định `allowModelOverride: true` đè các bước học. Đổi kế hoạch sang FSRS-6.
- Kiểm tra: `npx vitest run tests/schedule.test.ts tests/session.test.ts`, `npm test`, `npm run build`.
- Kết quả (FSRS-6): thẻ mới hẹn 1 phút / 5,5 phút / 10 phút / 8 ngày; khả năng nhớ tại `strengthDays` là 0,9; `strengthDays` nằm trong 0,001 đến 36.500 ngày; JSON của `fsrs` dài 251 đến 273 ký tự. `npm test`: 4 file, 15 test đều pass; build không lỗi, không cảnh báo.

## 2026-12-23: Task 2, sửa nhập danh sách từ Excel

- Làm: `parseList` gỡ ô trong ngoặc kép có xuống dòng (giữ đúng số dòng báo lỗi), bỏ ô trống cuối dòng; `hint` chuẩn hóa NFC; siết test `cardError`.
- Kiểm tra: `npm test`, `npm run build`.
- Kết quả: trước khi sửa 4 test fail; sau khi sửa tất cả test pass, build không lỗi, không cảnh báo.

## 2026-12-23: Task 3, sửa sau review vòng 1

- Làm: `review` không còn đưa cho thư viện thời điểm sớm hơn lượt ôn cuối (hai thiết bị lệch giờ quanh 00:00 UTC làm `ts-fsrs` ném lỗi); `advance` với hàng đợi rỗng trả về rỗng; thêm test `previewDue` cho thẻ chưa có tiến độ.
- Kiểm tra: `npx vitest run tests/schedule.test.ts tests/session.test.ts`, `npm test`, `npm run build`.
- Kết quả: trước khi sửa 3 test fail (2 lỗi `elapsedDays must be finite and non-negative`, 1 hàng đợi có thẻ giả), 7 pass; sau khi sửa 10/10 test của Task 3 pass, `npm test` 4 file, 20 test pass, build không lỗi, không cảnh báo.

## 2026-12-23: Task 4, database

- Làm: thêm `supabase/migrations/20261223000000_init.sql` (5 bảng, quyền truy cập, giới hạn 50 bộ và 3.000 thẻ, 4 hàm), `tests/db.ts`, `tests/access.test.ts`, `tests/functions.test.ts`. Viết test trước, thấy fail vì chưa có migration rồi mới viết. Thêm ngoài kế hoạch: khóa theo người học khi kiểm giới hạn, và chỉ cho ghi `daily_stats` trong khoảng 1 ngày quanh ngày của database.
- Kiểm tra: `npx vitest run tests/access.test.ts tests/functions.test.ts`, `npm test`, `npm run build`; cố ý làm hỏng migration theo 25 cách rồi chạy lại test; chạy migration trên PostgreSQL 18 tạm trên máy để thử hai kết nối cùng lúc (PGlite chỉ có một kết nối).
- Kết quả: 26/26 test của Task 4 pass; `npm test` 6 file, 46 test pass; build không lỗi, không cảnh báo. Cả 25 cách làm hỏng đều bị test phát hiện. Trên PostgreSQL 18: 8 kết nối cùng lưu một lượt ôn thì đúng 1 được lưu; hai lệnh cùng thêm 2.000 thẻ thì lệnh sau bị chặn `limit_cards`.
- Dung lượng (PGlite, 10.000 dòng `card_progress`, `fsrs` từ `review()` sau 1 đến 6 lượt ôn, JSON trung bình 263 ký tự): **521 byte mỗi dòng** khi vừa thêm (bảng 432, index 85). Sau 5 lần sửa toàn bộ bảng, `vacuum` sau mỗi lần: 981 byte.
- Chưa kiểm: chưa chạy trên dự án Supabase thật.

## 2026-12-23: Task 2, sửa gộp nhầm dòng khi dán từ Excel

- Làm: `parseList` chỉ gỡ ngoặc kép khi là một ô thật (nội dung không chứa tab, sát tab, có xuống dòng bên trong); thêm test cho các ca không được gộp và ô nhiều dòng ở cột đầu/cuối.
- Kiểm tra: `npm test`, `npm run build`.
- Kết quả: trước khi sửa 1 test fail (cat/dog bị gộp); sau khi sửa tất cả pass, build không lỗi.

## 2026-12-23: Task 4, sửa sau review vòng 1

- Làm: giới hạn độ dài của tên bộ, từ, nghĩa giờ đo cả khoảng trắng (trước đó đo sau khi cắt nên lưu được hàng triệu dấu cách), và phải có ít nhất một ký tự nhìn thấy được, tính cả dấu cách không ngắt U+00A0. Sửa cùng đoạn SQL đó trong kế hoạch. Test quyền chỉ chấp nhận đúng lỗi bị từ chối quyền; thêm test cho mọi giới hạn độ dài.
- Kiểm tra: `npx vitest run tests/access.test.ts tests/functions.test.ts`, `npm test`, `npm run build`.
- Kết quả: trước khi sửa 6 test fail, 18 pass (`tests/access.test.ts`); sau khi sửa 36/36 test của Task 4 pass, build không lỗi, không cảnh báo.
- Đo trường hợp xấu nhất trong giới hạn (PGlite, 3.000 thẻ đầy ký tự 4 byte, `fsrs` gần 2.000 ký tự): một người học chiếm khoảng 25 MB. Người kiểm tra đo lại với `fsrs` khó nén hơn: khoảng **42 MB** (`cards` 15,9 MB, `card_progress` 25,8 MB), tức khoảng 12 tài khoản cố tình phá là đầy 500 MB.

## 2026-12-23: Task 5, kho dữ liệu, đăng nhập và khung web

- Làm: thêm `src/store.ts` (đăng nhập Google và mọi lệnh gọi Supabase), `src/useLoad.tsx`, `src/App.tsx`, `src/screens/Landing.tsx`, `src/styles.css`; sửa `src/main.tsx`. Test viết trước: `tests/store.test.ts`, `tests/app.test.tsx`.
- Thêm ngoài kế hoạch: `signInProblem()` cho trang giới thiệu biết vì sao chưa đăng nhập được (Google báo lỗi, hoặc mất mạng nên chưa làm mới được phiên) và dọn tham số lỗi khỏi URL. Để nguyên thì `supabase-js` coi lần đăng nhập sau cũng là lỗi.
- Kiểm tra: `npx vitest run tests/store.test.ts tests/app.test.tsx`, `npm test`, `npm run build`, chạy máy chủ dev với biến giả rồi gọi `/`, `/decks` và các file trong `src`; tính độ tương phản từ mã màu trong `styles.css`.
- Kết quả: trước khi có code cả hai file test fail vì thiếu module; sau đó 23/23 test pass. `npm test` 8 file, 81 test pass; build không lỗi, không cảnh báo (JS 480 kB, gzip 139 kB). Máy chủ dev trả 200 cho mọi đường dẫn đã gọi. Độ tương phản chữ thấp nhất: 5,82:1 (sáng), 6,46:1 (tối).
- Chưa kiểm: chưa có dự án Supabase nên chưa đăng nhập Google thật và chưa gọi database thật; chưa xem giao diện trên trình duyệt.

## 2026-12-23: Task 5, sửa sau review

- Làm: `StoreError` giữ lỗi gốc trong `cause`, `useLoad` ghi console với lỗi ngoài dự kiến; nội dung trống hoặc quá dài có câu báo riêng; `useLoad` giữ dữ liệu đang hiện khi tải lại bị lỗi và trả thêm `reloadError`; bấm Quay lại không bị kéo lên đầu trang; thêm khoảng cách dưới nút đăng nhập. Thêm test cho `deleteAccount`, `loadProgress`, `setEnrolled(false)`, `listDecks`.
- Kiểm tra: `npx vitest run tests/store.test.ts tests/app.test.tsx`, `npm test`, `npm run build`.
- Kết quả: trước khi sửa 6 test fail, 26 pass; sau khi sửa 32/32 test của Task 5 pass, `npm test` 8 file, 90 test pass, build không lỗi, không cảnh báo. Khoảng cách dưới nút chưa xem trên trình duyệt.

## 2026-12-23: Task 6, màn hình bộ từ

- Làm: thêm `src/screens/Decks.tsx` (bộ mẫu, bộ riêng, tạo bộ, học và ngừng học) và `src/screens/DeckDetail.tsx` (danh sách thẻ, thêm, sửa, xóa thẻ, dán danh sách, sửa và xóa bộ); thêm đường dẫn `/decks`, `/decks/:id`; thêm `useAction`, `Alert` vào `src/useLoad.tsx`; thêm 3 lớp CSS. Test viết trước: `tests/DeckDetail.test.tsx`; `tests/app.test.tsx` giả thêm `listDecks`.
- Thêm ngoài kế hoạch: sau mỗi lần lưu thẻ (kể cả lỗi) phải tải lại xong mới cho lưu tiếp; còn dòng lỗi thì giữ đoạn đã dán.
- Kiểm tra: `npx vitest run tests/DeckDetail.test.tsx`, `npm test`, `npm run build`.
- Kết quả: trước khi có code file test fail vì thiếu module; sau đó 16/16 pass. `npm test` 9 file, 106 test pass; build không lỗi, không cảnh báo (JS 495 kB, gzip 144 kB).
- Còn lại: vị trí thẻ mới lấy bằng số thẻ đang có, nên sau khi xóa thẻ, thẻ thêm sau có thể xen vào giữa thẻ cũ. Chưa xem giao diện trên trình duyệt; chưa chạy với Supabase thật.

## 2026-12-23: Task 6, sửa sau review vòng 1

- Làm: thẻ mới nối sau vị trí lớn nhất (`getDeck` trả thêm `position`); xem trước danh sách dán hiện từng cột của 20 thẻ đầu và tối đa 20 dòng lỗi, đọc theo `useDeferredValue` và khóa "Lưu" khi chưa kịp; hai ô thêm thẻ dùng chung cờ đang lưu; khóa chờ danh sách mới (`useListLock`, dùng cả khi tạo bộ) vẫn đúng khi một lần tải khác xong giữa chừng; chỉ nhắc "đã có trong bộ" khi lưu hỏng; báo kết quả sửa, xóa thẻ, xóa xong đưa tiêu điểm về mục "Thẻ"; thêm mã lỗi `not_enrolled`; thêm mũi tên đóng/mở cho nút dạng `summary`.
- Kiểm tra: `npx vitest run tests/DeckDetail.test.tsx tests/store.test.ts`, `npm test`, `npm run build`.
- Kết quả: trước khi sửa 14 test fail, 34 pass; sau khi sửa 48/48 pass. `npm test` 9 file, 115 test pass; build không lỗi, không cảnh báo (JS 496 kB, gzip 144 kB). Mũi tên và phần xem trước mới chưa xem trên trình duyệt.

## 2026-12-23: Task 7, màn hình học

- Làm: thêm `src/screens/Study.tsx` (lật thẻ, gõ từ, màn hình hết thẻ), `src/speech.ts` (phát âm mẫu, giọng trình duyệt), đường dẫn `/study/flip` và `/study/type`; thêm 3 lớp CSS. Test viết trước: `tests/Study.test.tsx`.
- Thêm ngoài kế hoạch: màn hình học tải riêng khi cần, vì gộp chung thì file JS chính là 534 kB và Vite cảnh báo vượt 500 kB.
- Kiểm tra: `npx vitest run tests/Study.test.tsx`, `npm test`, `npm run build`; cố ý làm hỏng code theo 7 cách rồi chạy lại test; chạy bản build bằng `vite preview`, tải file qua HTTP và chạy trong Node với jsdom, máy chủ dữ liệu giả.
- Kết quả: trước khi có code 21 test fail, 1 pass (đường dẫn lạ đã đúng sẵn); sau đó 22/22 pass. Cả 7 cách làm hỏng đều bị test phát hiện. `npm test` 10 file, 137 test pass; build không lỗi, không cảnh báo. Bản build chạy được `await` ở đầu `src/schedule.ts`: lật thẻ hiện 1 phút, 6 phút, 10 phút, 8 ngày, và gửi đúng một lượt ôn.
- Chưa kiểm: chưa xem trên trình duyệt thật, chưa nghe âm thanh thật (chưa có file MP3), chưa chạy với Supabase thật.

## 2026-12-23: Task 7, sửa sau review vòng 1

- Làm: thoát buổi học khi lượt ôn đang lưu mà lưu lỗi thì hiện hộp thoại báo; đồng hồ sai ngày thì "Thử lại" tính lại theo giờ đã chỉnh; gửi lại sau khi mất câu trả lời thì nhận ra lượt ôn của chính mình, không báo nhầm; lưu lượt ôn và tải tiến độ quá 15 giây thì báo mất mạng; dừng tiếng khi qua thẻ khác hoặc thoát; nhắc tắt bộ gõ được đọc lại ở lần sau; gõ sai hiện "Sai."; thẻ mới luôn nằm trong màn hình; bỏ khung quanh phần chữ nhận tiêu điểm. Sửa câu báo tương ứng trong kế hoạch.
- Kiểm tra: `npx vitest run tests/Study.test.tsx tests/store.test.ts`, `npm test`, `npm run build`; cố ý làm hỏng code theo 8 cách rồi chạy lại test.
- Kết quả: trước khi sửa 10 test fail, 46 pass; sau khi sửa 56/56 pass. Cả 8 cách làm hỏng đều bị test phát hiện. `npm test` 10 file, 148 test pass; build không lỗi, không cảnh báo. Vị trí cuộn, khung tiêu điểm và âm thanh chưa xem lại trên trình duyệt.

## 2026-12-23: Task 8, trang chính, tài khoản, nguồn âm thanh

- Làm: thêm `src/screens/Home.tsx` (chuỗi ngày, 5 mức có thanh CSS kèm số bằng chữ, thẻ đến hạn và thẻ mới, nút Lật thẻ và Gõ từ là link, danh sách bộ đang học), `Account.tsx` (email, đăng xuất, xóa tài khoản có hộp xác nhận), `AudioCredits.tsx` (đọc `/audio/credits.json`, chỉ link http/https, `rel="noreferrer"`); thêm đường dẫn `/`, `/account`, `/audio-credits` (cái cuối xem được cả khi chưa đăng nhập); thêm 4 lớp CSS cho thanh mức. Test viết trước: `tests/Home.test.tsx` (16 test, gồm trang chính, tài khoản, nguồn âm thanh).
- Kiểm tra: `npx vitest run tests/Home.test.tsx`, `npm test`, `npm run build`.
- Kết quả: trước khi có code file test fail vì thiếu module; sau đó 16/16 pass. `npm test` 11 file, 164 test pass; build không lỗi, không cảnh báo.
- Chưa kiểm: chưa xem giao diện trên trình duyệt (kể cả màn 375 px); `/audio/credits.json` chưa có (Task 9), nên trang nguồn âm thanh hiện lỗi tải kèm "Thử lại" cho tới lúc đó; chưa chạy với Supabase thật.

## 2026-12-23: Task 8, sửa sau review vòng 1

- Làm: dòng bộ đang học ghi "N thẻ cần học hôm nay"; ngừng học hết bộ vẫn hiện chuỗi và các mức nếu còn tiến độ; khóa dòng nguồn âm thanh theo vị trí; test chia cho 0 kiểm đúng `0%`, test ngày giả đồng hồ, thêm test `<App />` cho `/`, `/account`, `/audio-credits`; `Study.test.tsx` giả `homeSummary`.
- Kiểm tra: `npx vitest run tests/Home.test.tsx tests/app.test.tsx tests/Study.test.tsx`, `npm test`, `npm run build`; bỏ thử phần chống chia cho 0 và khóa trùng, test fail như mong đợi.
- Kết quả: 3 file trên pass; `npm test` 200 pass, 2 fail do việc dở của Task 9 (`samples.test.ts`, `scripts.test.ts`); build không lỗi.

## 2026-12-23: Task 9, bộ mẫu Giao tiếp cơ bản

- Làm: soạn 50 thẻ (`samples/`), người dùng duyệt nội dung và đồng ý tải; `scripts/fetch-audio.ts` (tải MP3 và ghi nguồn từ Wikimedia Commons), `scripts/load-samples.ts` (nạp bộ mẫu vào Supabase), phần kiểm chung `scripts/samples.ts`; sửa câu lệnh API Commons trong kế hoạch.
- Kiểm tra: `npm run audio` (2 lần), `npx vitest run tests/samples.test.ts tests/scripts.test.ts`, `npm test`, `npm run build`; kiểm file bằng ffmpeg.
- Kết quả: 50 file MP3, 759.150 byte (47 CC BY-SA 3.0, 3 phạm vi công cộng); lần chạy hai không tải thêm. Trước khi có âm thanh 1 test fail, 14 pass; sau đó 33/33 pass. `npm test` 13 file, 202 test pass; build không lỗi, không cảnh báo. File của "turn" dài 1,57 giây do khoảng lặng, không phải đọc lặp.
- Trình duyệt phát hết file "hello" qua nút Nghe, không lỗi; trang nguồn âm thanh hiện đúng.
- Chưa kiểm: chưa ai nghe các file; `load-samples` chưa chạy với Supabase thật.

## 2026-12-23: Task 9, sửa sau review vòng 1

- Làm: một id thẻ thuộc về một từ mãi mãi (`load-samples` thấy từ trong database khác từ trong file thì không ghi gì; `audio` thấy file MP3 của từ chưa có dòng ghi nguồn thì dừng, không tự xóa file); `credits.json` giữ cả dòng của thẻ đã bỏ; `load-samples` báo rõ bước bị lỗi; thiếu `.env.local` thì hiện câu báo thiếu biến của web; `engines` đổi thành Node `>=24.2.0`; kiểm giấy phép trong `credits.json`.
- Kiểm tra: `npx vitest run tests/samples.test.ts tests/scripts.test.ts`, `npm run audio`, `npm run load-samples`, `npm test`, `npm run build`.
- Kết quả: trước khi sửa 8 test fail, 33 pass; sau đó 41/41 pass. `npm run audio` không tải file nào, `public/audio` không đổi. `npm test` 13 file, 210 test pass; build không lỗi, không cảnh báo.
- Chưa kiểm: `load-samples` chưa chạy với Supabase thật. Bước `audio` không phát hiện được nếu đổi thẻ sang một từ đã có dòng ghi nguồn (ví dụ tráo từ giữa hai thẻ); `load-samples` chỉ bắt được khi thẻ đã có trong database.

## 2026-12-23: Sửa các điểm sau lần rà cuối

- Làm:
  - Âm thanh: tải sẵn file phát âm mẫu khi thẻ hiện ra và phát ngay trong lần bấm; file không tải được thì giọng trình duyệt đọc ngay trong lần bấm; bấm lúc đang tải thì phát thẳng từ đường dẫn; 4 giây chưa ra tiếng thì coi là hỏng, không còn cách nào khác thì báo "Chưa phát được âm thanh trên thiết bị này."
  - Trang chính và màn hình hết thẻ tự tải lại khi mở lại tab, nói rõ mỗi ngày tối đa 10 thẻ mới; đang trong buổi học thì không tải lại.
  - Hết phiên giữa chừng thì trang giới thiệu nói lý do một lần, kèm câu về lượt ôn nếu đang lưu dở; tự đăng xuất hoặc xóa tài khoản thì không báo.
  - Tên tab theo màn hình; giới hạn 15 giây cho trang chính, buổi học, danh sách bộ và từng trang thẻ của một bộ; sửa câu báo lúc thoát; thêm test hai thiết bị cùng ôn một thẻ; dọn CSS thừa, đuôi `.ts` và số phiên bản Node trong kế hoạch.
- Kiểm tra: `npx vitest run tests/Study.test.tsx tests/Home.test.tsx tests/app.test.tsx tests/store.test.ts`, `npm test`, `npm run build`; cố ý làm hỏng code theo 10 cách rồi chạy lại test.
- Kết quả: trước khi sửa 23 test fail, 82 pass (test hai thiết bị pass sẵn vì code đã đúng). Cả 10 cách làm hỏng đều bị test phát hiện. `npm test` 13 file, 229 test pass; build không lỗi, không cảnh báo.
- Chưa kiểm: chưa nghe trên iPhone hay Safari thật; chưa xem lại trên trình duyệt; chưa chạy với Supabase thật. Đăng xuất ở một tab thì tab khác đang mở hiện câu "Phiên đăng nhập đã hết", vì hai trường hợp không phân biệt được.

## 2026-12-23: Chia đều thẻ mới giữa các bộ

- Làm: theo quyết định của người dùng, `session_cards` lấy thẻ mới lần lượt mỗi bộ đang học một thẻ, bộ hết thẻ mới nhường chỗ cho bộ khác (trước đây lấy hết bộ chọn học trước). Thẻ đến hạn và hạn mức 10 thẻ mới mỗi ngày giữ nguyên. Sửa câu trên trang chính và màn hình hết thẻ, bản thiết kế và kế hoạch. Sửa thẳng file migration vì chưa nạp lên Supabase.
- Kiểm tra: `npx vitest run tests/functions.test.ts tests/Study.test.tsx tests/Home.test.tsx`, `npm test`, `npm run build`; đo trên PGlite với 3.000 thẻ trong 6 bộ, mỗi trường hợp gọi 21 lần.
- Kết quả: trước khi sửa 8 test fail, 70 pass; sau đó `npm test` 13 file, 233 test pass; build không lỗi, không cảnh báo. Thời gian giữa (chậm nhất): 3.000 thẻ mới, `session_cards` 9,9 ms (15,8), `home_summary` 11,8 ms (14,1); 1.500 thẻ mới và 1.500 thẻ chưa đến hạn, 13,2 ms (15,0) và 14,0 ms (16,2). SQL cũ ở trường hợp đầu: 7,7 ms và 9,6 ms.
- Chưa kiểm: chưa chạy và chưa đo trên Supabase thật. Mỗi lần mở buổi học lại chia từ bộ chọn học trước, nên ai học từng ít thẻ một rồi thoát thì bộ đó được nhiều hơn một chút.

## 2026-12-23: Task 10a, phần chuẩn bị đưa lên mạng không cần tài khoản

- Làm:
  - Sửa lỗi tự đăng xuất khi token sắp hoặc đã hết hạn mà trang giới thiệu vẫn nói "Phiên đăng nhập đã hết…".
  - `supabase/` từ `npx supabase init` (CLI 3.8.0). CLI này tạo `config.jsonc`, không phải `config.toml` như kế hoạch ghi; không hỏi và không ghi khóa nào.
  - `npm run backup` (`scripts/backup.ts`): dữ liệu của `public` và `auth`, bỏ phiên đăng nhập, mã dùng một lần và nhật ký đăng nhập; ghi qua file tạm; báo khi Docker Desktop chưa chạy.
  - `README.md` cho chủ dự án; sửa hai chỗ trong kế hoạch còn câu "Hôm nay không còn thẻ nào".
- Kiểm tra: `npx vitest run tests/store.test.ts`, `npx vitest run tests/scripts.test.ts`, `npm test`, `npm run build`; `npx supabase db dump --help` và `--dry-run`; `npm run backup` khi dự án chưa nối và Docker Desktop đang tắt.
- Kết quả: hai test đăng xuất (token còn 60 giây và đã hết hạn) fail trước khi sửa, pass sau khi sửa. `npm test` 13 file, 241 test pass; build không lỗi, không cảnh báo. `npm run backup` chạy thật báo lỗi đúng và không để lại file. Khi lỗi, CLI vẫn tạo file rỗng ở đường dẫn đích, nên cần file tạm.
- Chưa kiểm: chưa sao lưu, khôi phục, đưa lên mạng hay đăng nhập trên dịch vụ thật.

## 2026-12-24: Sửa sau lần rà phần chuẩn bị đưa lên mạng

- Làm:
  - README: lệnh tạo dự án Cloudflare Pages thiếu tên nên không chạy được; thêm tên dự án và `--production-branch main`, thêm `--project-name` ở lệnh đưa lên. Thêm lời dặn không chạy `npx supabase config push`, thêm link cài Docker Desktop.
  - `npm run backup`: tên file có cả giờ, mỗi lần chạy ra một file mới. Trước đây chạy lần hai trong ngày thì đè bản cũ, kể cả khi dữ liệu lúc đó đã hỏng.
- Kiểm tra: `npx vitest run tests/scripts.test.ts -t backup`, `npm test`, `npm run build`, `--help` của hai lệnh `wrangler pages`.
- Kết quả: test tên file fail trước khi sửa, pass sau khi sửa. `npm test` 13 file, 241 test pass; build không lỗi, không cảnh báo.
- Chưa kiểm: chưa chạy trên dịch vụ thật.

## 2026-12-24: Trang quyền riêng tư

- Lý do: Google đòi link trang chủ và chính sách quyền riêng tư mới cho ứng dụng đăng nhập sang In production.
- Làm: thêm trang `/privacy` (xem được khi chưa đăng nhập), link ở chân mọi trang; README thêm bước điền hai link và bấm Publish app.
- Kiểm tra: `npx vitest run tests/app.test.tsx`, `npm test`, `npm run build`; xem trên trình duyệt ở 375 px và máy tính, giao diện tối.
- Kết quả: 2 test fail trước khi làm, pass sau khi làm; `npm test` 13 file, 242 test pass; build không lỗi. Không tràn ngang, không lỗi console.
- Trên dịch vụ thật: dự án Supabase đã tạo, nhận cả hai khóa. Lúc kiểm tra, Supabase báo Google chưa bật và email còn bật.
- Chưa kiểm: đăng nhập Google thật; Google có nhận địa chỉ `pages.dev` hay không.

## 2026-12-24: Đưa database và bộ mẫu lên Supabase thật

- Cấu hình: Supabase Free, vùng Singapore (`ap-southeast-1`); Google bật, email và ẩn danh tắt.
- Chạy: `npx supabase link`, `npx supabase db push --remote --dry-run`, `npx supabase db push --remote`; `npm run load-samples` hai lần; gọi thử 5 bảng và 4 hàm khi chỉ có khóa publishable.
- Kết quả: migration `20261223000000_init.sql` đã có trên mạng. Sau hai lần nạp vẫn đúng 1 bộ, 50 thẻ, đủ 50 file MP3 tương ứng. Cả 14 lần gọi khi chưa đăng nhập (đọc và ghi 5 bảng, 4 hàm) đều bị từ chối, mã 42501.
- Lỗi gặp: Google báo `invalid_client` vì Client ID dán vào Supabase thiếu dấu `-` ở giữa.
- Chưa kiểm: đăng nhập Google thật, quyền giữa hai người học trên Supabase thật.

## 2026-12-24: Kiểm tra trước khi đưa web lên Cloudflare

- Cấu hình: dự án Cloudflare Pages tên `newvocab`, địa chỉ `https://newvocab.pages.dev` (`hoc-tu-vung.pages.dev` là web của người khác). README và kế hoạch đã đổi theo.
- Kết quả: Google nhận Client ID, hết lỗi `invalid_client`. Supabase chỉ chuyển hướng về `newvocab.pages.dev` và `localhost:5173`, địa chỉ lạ bị đưa về Site URL. Bản build 66 file, 1.351.469 byte, đủ 50 MP3, không chứa khóa bí mật.
- Chưa kiểm: đăng nhập Google tới cùng; web chưa đưa lên.

## 2026-12-24: Đưa web lên Cloudflare Pages lần đầu

- Chạy: `npx wrangler pages deploy dist --project-name newvocab --branch main` (bản build từ mã nguồn ở `ad63263`), theo đồng ý của chủ dự án. Địa chỉ: https://newvocab.pages.dev
- Kết quả: 66 file lên đủ. Vài phút đầu một số lần gọi báo 522, sau đó 24/24 lần gọi đạt. `/`, `/privacy`, `/decks`, `/study/flip`, `/audio-credits`, `/audio/credits.json` và đường dẫn lạ đều trả 200; 50/50 MP3 giống hệt bản trên máy. Trang giới thiệu hiện đúng trên trình duyệt máy tính, không lỗi console.
- Đã xác nhận: Cloudflare Pages không trả từng đoạn file (gọi `Range: bytes=0-1` vẫn nhận 200 và cả file), nên cách tải sẵn cả file phát âm cho Safari là cần thiết.
- Chưa kiểm: đăng nhập Google tới cùng, học thật, iPhone thật, tài khoản thứ hai, xóa tài khoản, sao lưu.

## 2026-12-24: Giao diện mới

- Lý do: chủ dự án thấy web quá đơn giản, muốn tham khảo forumflashstudy.com. Thiết kế: `docs/superpowers/specs/2026-12-24-giao-dien-moi-design.md`.
- Làm: viết lại `src/styles.css`; trang giới thiệu có thẻ lật thử; trang chính có cây 6 mốc, lịch tuần, độ thuộc 5 màu; bộ từ dạng lưới bìa màu; buổi học có thẻ lật 3D, thanh tiến trình, mức nhớ có màu, màn hình xong có hoa giấy; điện thoại có thanh điều hướng dưới. Không thêm thư viện, không đổi database.
- Dữ liệu: `homeSummary` đọc thêm `daily_stats` của tuần này cho lịch tuần.
- Font: Baloo 2 và Nunito (giấy phép OFL) tải từ Google Fonts, đặt trong `public/fonts` cùng giấy phép; 4 file, 95.300 byte.
- Kiểm tra: `npm test`, `npm run build`; xem trên trình duyệt bằng dữ liệu giả ở 1280 px và 375 px. Đo tương phản và tràn ngang trên 9 trang (thêm mặt sau thẻ và kết quả gõ từ): nền tối ở 375 px, nền sáng ở 320 px.
- Kết quả: `npm test` 14 file, 247 test pass; build không lỗi. Không chữ nào dưới 4,5:1, không trang nào tràn ngang, không lỗi console.
- Chưa kiểm: lịch tuần với Supabase thật, iPhone và Safari thật, trình đọc màn hình. Chưa đưa lên `newvocab.pages.dev`.

## 2026-12-24: Giao diện mới, đợt hai

- Lý do: chủ dự án muốn tham khảo và thiết kế thêm. Đã xem trang lộ trình, chủ đề từ vựng, học liệu của forumflashstudy.com khi chưa đăng nhập. Thiết kế: mục "Đợt hai" trong `docs/superpowers/specs/2026-12-24-giao-dien-moi-design.md`.
- Làm: trang bộ từ có tiến độ, tìm không cần dấu, lọc theo độ thuộc, nút nghe từng thẻ; danh sách bộ hiện số thẻ; trang giới thiệu thêm lịch ôn mẫu, 6 mốc của cây, khối mời bắt đầu; học xong hiện số lượt ôn theo mức nhớ và cây; chọn nền Sáng, Tối, Theo máy. Không đổi database, không thêm thư viện.
- Số liệu: lịch ôn mẫu lấy từ `src/schedule.ts` khi lần nào cũng chọn Nhớ: 10 phút, 2 ngày, 11 ngày, 2 tháng, 5 tháng. Có test giữ cho khớp.
- Kiểm tra: `npm test`, `npm run build`; xem trên trình duyệt bằng dữ liệu giả; đo tương phản và tràn ngang trên 10 trang ở 320 px và 1100 px, cả hai nền. Gọi Supabase thật bằng khóa công khai, chưa đăng nhập, để thử cú pháp đọc kèm số thẻ và tiến độ.
- Kết quả: 9 test và 1 file test fail trước khi làm; sau đó `npm test` 14 file, 255 test pass; build không lỗi. Không chữ nào dưới 4,5:1, không tràn ngang, không lỗi console. Supabase nhận cú pháp rồi chặn vì chưa đăng nhập (42501), đúng như mong đợi.
- Chưa kiểm: số thẻ, tiến độ và lịch tuần khi đăng nhập thật; iPhone và Safari thật; trình đọc màn hình. Chưa đưa lên `newvocab.pages.dev`.

## 2026-12-24: Giao diện đợt ba và luyện thêm

- Lý do: chủ dự án muốn web đẹp hơn, tham khảo thêm web học online. Đã đọc trang giới thiệu của Quizlet, MochiMochi và bài so sánh có Drops; chưa dùng thử bên trong. Thiết kế: mục "Đợt ba" trong `docs/superpowers/specs/2026-12-24-giao-dien-moi-design.md`.
- Làm: trang chính có cây trong khung cảnh ngày/đêm, số thẻ đến hạn trong 7 ngày, lượt ôn tiếp theo và nút Luyện thêm khi hết thẻ; trang Luyện thêm với Ghép cặp và Trắc nghiệm (xem hoặc nghe từ); bìa bộ từ có hoa văn theo mã bộ; phần sửa, xóa bộ chuyển xuống cuối trang; buổi học có phím tắt Space và 1–4, thẻ mới trượt vào. Không đổi database, không thêm thư viện. Luyện thêm không ghi lượt ôn.
- Dữ liệu: `homeSummary` đọc thêm `card_progress` của các bộ đang học, đến hạn trong 7 ngày (tối đa 1.000 thẻ).
- Kiểm tra: `npm test`, `npm run build`; xem trên trình duyệt bằng dữ liệu giả; đo tương phản và tràn ngang trên 8 trang và màn hình kết quả, ở 320 px và 1100 px, cả hai nền. Gọi Supabase thật bằng khóa công khai, chưa đăng nhập, để thử cú pháp truy vấn mới.
- Kết quả: `npm test` 16 file, 272 test pass; build không lỗi. Không chữ nào dưới 4,5:1, không lỗi console. Lần đo đầu thấy thẻ trượt ngang làm trang 320 px rộng ra 347 px; đổi sang trượt dọc thì hết. Supabase nhận cú pháp rồi chặn vì chưa đăng nhập (42501), đúng như mong đợi.
- Chưa kiểm: đăng nhập thật, số thẻ 7 ngày với dữ liệu thật, nghe từ trên iPhone và Safari thật, trình đọc màn hình. Chưa đưa lên `newvocab.pages.dev`.

## 2026-12-24: Thêm 1.000 từ mẫu theo 10 lĩnh vực

- Lý do: chủ dự án muốn thêm khoảng 1.000 từ, chia đều các lĩnh vực; chọn cách làm bộ mẫu có phát âm.
- Làm: 10 bộ mới, mỗi bộ 100 thẻ (ăn uống; gia đình và nhà cửa; sức khỏe và cơ thể; công việc và kinh doanh; học tập; công nghệ; du lịch và giao thông; thiên nhiên và động vật; thể thao và giải trí; mua sắm và quần áo). Thêm vào `samples/*.tsv` và `samples/decks.json`; trang giới thiệu đổi thành "1.050 từ theo 11 chủ đề". Không đổi database, không thêm thư viện.
- Dữ liệu: nghĩa và câu ví dụ do Claude soạn nháp. Phiên âm đổi từ CMUdict (135.166 dòng) sang IPA; so với 50 thẻ cũ thì 42 thẻ trùng hệt, phần lệch là dấu trọng âm phụ (sau đó bỏ) và biến thể Mỹ chấp nhận được. Script chuyển đổi nằm ở thư mục tạm, không lưu vào dự án.
- Phát âm: thêm 1.000 file MP3 từ Wikimedia Commons (`File:En-us-<từ>.ogg`), tổng 1.050 file, khoảng 20 MB. Giấy phép cả 1.050 file: 958 CC BY-SA 3.0, 36 CC BY-SA 4.0, 1 CC BY 3.0, 7 CC0, 48 công cộng.
- Cách tải: `npm run audio` bị Wikimedia chặn (HTTP 429) sau 12 file mới. Chạy lại bằng bản bọc quanh `fetchAudio`, nghỉ 2 giây giữa các file và chờ lại khi lỗi mạng hoặc 429; tốc độ thực khoảng 4 file/phút. Lượt cuối: tải 583, bỏ qua 467 file đã có.
- Kiểm tra: `npm test`, `npm run build`; đếm file MP3, không file nào dưới 1 KB, không còn file `.part`. Test mới trong `tests/samples.test.ts` fail trước khi thêm dữ liệu; test nạp bộ mẫu thật trong `tests/scripts.test.ts` đổi số mong đợi từ 50 thẻ, 1 bộ thành 1.050 thẻ, 11 bộ.
- Kết quả: `npm test` 16 file, 272 test pass; build không lỗi.
- Chưa kiểm: nghĩa, phiên âm, câu ví dụ chưa được người duyệt; chưa nghe thử bản ghi; chưa xem giao diện 11 bộ trên trình duyệt; chưa nạp vào Supabase (`npm run load-samples`), chưa đưa lên `newvocab.pages.dev`.

## 2026-12-24: Đưa giao diện đợt ba và 10 bộ mẫu mới lên mạng

- Làm: `npm run build`, `npx wrangler pages deploy dist --project-name newvocab --branch main`, rồi `npm run load-samples`. Đưa web trước để file phát âm có sẵn khi thẻ mới xuất hiện.
- Cấu hình: chạy từ máy, nhánh `ban-dau`, thay đổi chưa commit. Không có migration mới.
- Kết quả: tải lên 1.013 file (60 file đã có sẵn), bản triển khai `https://9d87cee9.newvocab.pages.dev`; `load-samples` báo đã nạp, không liệt kê thẻ thừa.
- Kiểm tra: đọc Supabase thật thấy 11 bộ mẫu, 1.050 thẻ (bộ cũ 50, mỗi bộ mới 100); `newvocab.pages.dev` trả 200, `credits.json` có 1.050 dòng, 3 file MP3 của bộ mới trả 200 `audio/mpeg`, gói JavaScript có chữ "1.050".
- Chưa kiểm: đăng nhập thật rồi xem và học bộ mới, nghe phát âm trên trình duyệt và iPhone.

## 2026-12-24: Thêm liên hệ vào chân trang

- Làm: thêm link Facebook và email liên hệ vào chân trang (`src/App.tsx`), theo yêu cầu của chủ dự án; đưa lên `newvocab.pages.dev`.
- Kiểm tra: `npm test` 16 file, 272 test pass; build không lỗi; gói JavaScript trên bản thật có cả hai địa chỉ.
- Chưa kiểm: xem chân trang trên trình duyệt và điện thoại.

## 2026-12-24: Chân trang dùng biểu tượng Facebook và Instagram

- Làm: theo yêu cầu của chủ dự án, hai link liên hệ ở chân trang đổi từ chữ sang hình; bỏ email, thay bằng Instagram. Không thêm thư viện. Đưa lên `newvocab.pages.dev` (`https://874331ee.newvocab.pages.dev`).
- Kiểm tra: `npm test` 16 file, 272 test pass; build không lỗi; xem chân trang trên máy ở màn hình rộng; gói JavaScript trên bản thật có Facebook, Instagram và không còn email.
- Chưa kiểm: bấm thử hai link, điện thoại.

## 2026-12-24: Giao diện Vườn cây và cài đặt nền theo giờ

- Làm: theo bản thiết kế `docs/superpowers/specs/2026-12-24-giao-dien-vuon-cay-design.md` (mẫu B đã được chủ dự án chọn): đồng cỏ canvas ở trang chính, trang giới thiệu, học và học xong, có gió, mây, mặt trời, sao và chim; cảnh đổi theo giờ (sáng, hoàng hôn, đêm); cây bỏ chậu; đổi màu toàn web. Trang Tài khoản: nền Theo giờ (mặc định, thay Theo máy), Sáng, Hoàng hôn, Tối; chỉnh giờ đổi cảnh; bật tắt gió, mây và chim. Không thêm thư viện, không đổi database, font giữ nguyên.
- Cấu hình: giờ mặc định 05:00, 16:00, 18:30; lưu trên thiết bị (`theme`, `hours`, `effects`). Nhánh `ban-dau`, nền là commit `26d246f`, phần mới chưa commit.
- Kiểm tra: `npm test`, `npm run build`; xem trên trình duyệt với dữ liệu giả (không đăng nhập) các màn giới thiệu, trang chính, lật thẻ, gõ từ, học xong, trắc nghiệm, bộ từ, tài khoản, ở màn rộng và một phần ở 375px.
- Kết quả: 17 file, 281 test pass (trước khi làm: 16 file, 272); build không lỗi (JS chính 246,07 kB, gzip 76,71; trước: 245,80 và 76,77). Trang chính, giới thiệu, tài khoản ở 375px không tràn ngang; không thấy lỗi console; cỏ chuyển động khi bật và đứng yên khi tắt.
- Chưa kiểm: đăng nhập thật; điện thoại thật (độ mượt, pin); Safari; chế độ giảm chuyển động của máy trên trình duyệt. Chưa đưa lên `newvocab.pages.dev`.

## 2026-12-24: Đổi font sang Inter Tight

- Làm: theo mẫu B đã chọn, thay Baloo 2 và Nunito bằng Inter Tight (giấy phép OFL) cho cả tiêu đề và chữ thường; xóa 4 file font và 2 file giấy phép cũ.
- Cấu hình: tải `inter-tight-latin.woff2` (44.872 byte), `inter-tight-vietnamese.woff2` (10.480 byte) từ `fonts.gstatic.com` (Inter Tight v9, độ đậm 400–800) và `OFL-intertight.txt` (4.383 byte) từ GitHub `google/fonts`. Nhánh `ban-dau`, chưa commit.
- Kết quả: `npm test` 17 file, 281 test pass; build không lỗi (CSS 22,59 kB, gzip 5,91). Font mới: 2 file, 55.352 byte; trước đó 4 file, 95.300 byte.
- Kiểm tra: trên trình duyệt với dữ liệu giả, hai file font trả 200; xem trang giới thiệu và trang chính ở màn rộng, trang chính và bộ từ ở 375px (không tràn ngang).
- Chưa kiểm: các màn còn lại sau khi đổi font; điện thoại thật; Safari. Chưa đưa lên `newvocab.pages.dev`.

## 2026-12-24: Đưa giao diện Vườn cây lên mạng

- Làm: `npm run build`, rồi `npx wrangler pages deploy dist --project-name newvocab --branch main`. Không đổi database, không chạy `load-samples`.
- Cấu hình: commit `af8b94d` trên nhánh `ban-dau`, chưa push.
- Kết quả: tải lên 9 file (1.061 file đã có sẵn), bản triển khai `https://4f65d982.newvocab.pages.dev`.
- Kiểm tra: `npm test` 17 file, 281 test pass; build không lỗi. `newvocab.pages.dev` trả 200 với gói `index-COOTtHQO.js` và `index-BeJylpPx.css` mới; hai file font và `credits.json` trả 200. Mở bằng Chrome đang đăng nhập: trang chính (dữ liệu thật) và trang tài khoản hiện giao diện mới, không có lỗi console.
- Chưa kiểm: học thử một buổi trên bản thật, điện thoại thật, Safari.

## 2026-12-25: Loại từ, Học theo bậc, Đọc hiểu

- Làm: thêm cột `word_class`, `cloze_example` (migration `20261225000000_word_class.sql`); loại từ và câu luyện cho 1.050 thẻ; cách học theo bậc; 22 bài đọc hiểu; trang `/reading`. Thiết kế: `docs/superpowers/specs/2026-12-25-hoc-theo-bac-doc-hieu-design.md`.
- Đổi so với phương án đã duyệt: chọn đúng tính Nhớ (không phải Khó) khi thẻ còn đang học lần đầu, vì đo với `ts-fsrs` thì Khó liên tiếp ở trạng thái đó giữ thẻ mãi trong vòng vài phút.
- Kết quả: `npm test` 21 file, 338 test pass; `npm run build` không lỗi.
- Kiểm tra: trên trình duyệt với dữ liệu giả: trang chính, các bậc (lật, nghe chọn nghĩa, nghe chọn từ, điền câu, nghe câu gõ từ), đọc hiểu (chạm từ, chấm bài), ở màn rộng và 375px. Sửa một lỗi thấy được khi xem: ô nghĩa của từ nằm khuất dưới đoạn văn trên điện thoại.
- Nội dung loại từ, câu luyện và bài đọc do Claude soạn nháp, **chưa được người duyệt**.
- Đưa lên mạng (người dùng tự chạy, 2026-12-25): `supabase db push --remote` áp dụng `20261225000000_word_class.sql`; `npm run load-samples` báo "Đã nạp bộ mẫu."; `npm run build` và `wrangler pages deploy` thành công (https://93912796.newvocab.pages.dev).
- Kiểm sau khi đăng: `newvocab.pages.dev` trả về đúng bản build mới (trang chính, `/reading`, các file JS); hàm `choices` có trên database thật và từ chối người chưa đăng nhập (401, mã 42501).
- Chưa kiểm: chưa đăng nhập thử các bài tập trên web thật; chưa nghe thử giọng đọc câu và đoạn; chưa thử điện thoại thật, Safari.

## 2026-12-25: Đo lý do web hơi lag

- Làm: đo trên `newvocab.pages.dev` bằng Chrome đang đăng nhập (màn 1707×898, tỉ lệ 1,5, màn hình 120 Hz, 16 luồng CPU). Chỉ đo, không sửa code, không đổi dữ liệu.
- Kết quả: tải trang FCP 268 ms, một tác vụ dài 54 ms; chuyển trang 3 đến 524 ms; trang chính đứng yên 120 khung/giây. Đồng cỏ chỉ vẽ 24 đến 26 khung/giây, khoảng cách lúc 4 lúc 5 khung màn hình (33 ms và 42 ms) nên giật; `/decks`, `/reading` không có cỏ, cuộn đạt 121 khung/giây.
- Nguyên nhân: `src/meadow.ts` bỏ qua khung khi `dt < 1/30`; trên màn 120 Hz, 4 khung hơi ngắn hơn 1/30 giây nên phải đợi khung thứ 5.
- Chưa rõ: hai lần khựng 311 ms và 1.009 ms trong lúc đo cuộn trang chính, ba lượt đo sau đó không lặp lại.
- Chưa kiểm: điện thoại, máy chạy pin, màn Học.

## 2026-12-25: Sửa đồng cỏ giật

- Làm: `src/meadow.ts` đổi ngưỡng bỏ khung từ `dt < 1/30` sang `dt < 1/60 - 0.002`; thêm `tests/meadow.test.ts`.
- Cấu hình: nhánh `ban-dau`, nền là commit `2ec19cb`, phần mới chưa commit.
- Kết quả: test mới trước khi sửa đếm 30 khung/giây ở màn 60 Hz và 27 ở màn 120 Hz, sau khi sửa đạt 60; `npm test` 22 file, 340 test pass; `npm run build` không lỗi.
- Đo trên máy (`localhost:5173`, Chrome, màn 120 Hz): cỏ 60,2 khung/giây, 300 khoảng đều đúng 2 khung màn hình (trước: 25,8, lúc 4 lúc 5); màn hình vẫn 120,2 khung/giây.
- Theo phép tính, màn 144 Hz vẽ khoảng 48 khung/giây, nhịp đều; chưa đo.
- Chưa kiểm: điện thoại, pin, màn Học. Chưa đưa lên `newvocab.pages.dev`.

## 2026-12-25: Đưa bản sửa đồng cỏ giật lên mạng

- Làm: commit `e7e951a` trên nhánh `ban-dau` (chưa push); `npm run build`, rồi `npx wrangler pages deploy dist --project-name newvocab --branch main`. Không đổi database.
- Kết quả: tải lên 4 file (1.068 file đã có sẵn), bản triển khai `https://e94414fc.newvocab.pages.dev`; `npm test` 22 file, 340 test pass; build không lỗi.
- Kiểm trên `newvocab.pages.dev` (Chrome, màn 120 Hz): trang dùng gói `index-ByG6BFKH.js`; cỏ 60,2 khung/giây, 300 khoảng đều đúng 2 khung màn hình; màn hình 120,2 khung/giây.
- Chưa kiểm: điện thoại, pin, màn Học.

## 2026-12-25: Thêm bài đọc theo chủ đề Time và Work

- Làm: 6 bài đọc từ danh sách từ chủ đề trong sách (ảnh người dùng gửi): Time 40 từ trong 4 bài, Work 20 từ trong 2 bài (`src/topics.json`). Trang `/reading` thêm mục theo chủ đề. Không thêm thẻ, file phát âm hay đổi database.
- Cấu hình: nhánh `ban-dau`, nền là commit `976fafd`, phần mới chưa commit.
- Kết quả: `npm test` 22 file, 349 test pass; `npm run build` không lỗi.
- Kiểm tra: xem bài `time-1` qua trang tạm (không đăng nhập) ở 375px: chạm từ hiện loại từ và nghĩa, không tràn ngang, không lỗi console.
- Nội dung bài, câu hỏi và nghĩa do Claude soạn nháp, **chưa được người duyệt**; chưa đối chiếu với phần định nghĩa trong sách (trang 227, 228).
- Chưa kiểm: 5 bài còn lại trên trình duyệt, giọng đọc, điện thoại thật. Chưa đưa lên `newvocab.pages.dev`.

## 2026-12-25: Đưa bài đọc theo chủ đề lên mạng

- Làm: commit `534a7c0` trên nhánh `ban-dau` (chưa push); `npm run build`, rồi `npx wrangler pages deploy dist --project-name newvocab --branch main`. Không đổi database.
- Kết quả: tải lên 3 file (1.069 file đã có sẵn), bản triển khai `https://f7f1a6a8.newvocab.pages.dev`; `npm test` 22 file, 349 test pass; build không lỗi.
- Kiểm trên `newvocab.pages.dev` (Chrome đang đăng nhập): `/reading` có mục "Thời gian (Time)" và "Công việc (Work)"; mở bài `time-1`, chạm "antique" hiện nghĩa; không có lỗi console.
- Thấy khi kiểm: dấu chấm sau một từ gạch chân có thể bị xuống đầu dòng (ví dụ sau "lifetime"); chưa sửa.
- Chưa kiểm: 5 bài còn lại, giọng đọc, điện thoại thật, Safari.

## 2026-12-25: Sửa dấu câu bị rớt dòng trong bài đọc

- Nguyên nhân: từ gạch chân là `<button>`, trình duyệt cho xuống dòng sát trước và sau button dù không có dấu cách.
- Làm: `src/screens/Reading.tsx` gói từ cùng dấu câu dính liền vào `<span class="nobreak">`.
- Đo (6 bài theo chủ đề, bề rộng 280–700px cách 7px, 915 chỗ dính liền): trước khi sửa 15 chỗ bị tách, sau khi sửa 0, không tràn ngang.
- Kết quả: `npm test` 22 file, 350 test pass; build không lỗi.
- Chưa kiểm: 22 bài của bộ mẫu chưa đo riêng (dùng chung đoạn hiển thị), điện thoại thật, Safari. Chưa commit, chưa đưa lên `newvocab.pages.dev`.

## 2026-12-25: Đưa bản sửa dấu câu lên mạng

- Làm: commit `cb690ca` trên nhánh `ban-dau` (chưa push); `npm run build`, rồi `npx wrangler pages deploy dist --project-name newvocab --branch main`. Không đổi database.
- Kết quả: tải lên 4 file (1.068 file đã có sẵn), bản triển khai `https://680a7b66.newvocab.pages.dev`.
- Kiểm trên `newvocab.pages.dev` (bài `basic-1`, Chrome đang đăng nhập): 183 chỗ dính liền ở bề rộng 280–700px, 0 chỗ bị tách; không có lỗi console.
- Chưa kiểm: điện thoại thật, Safari.

## 2026-12-25: Loại từ hiện dạng viết tắt

- Yêu cầu: hiện (n), (v), (a) thay cho "danh từ", "động từ", "tính từ".
- Làm: `src/WordClass.tsx` đổi lúc hiển thị (n, v, a, adv, prep, int, n phr, n pl; chữ lạ người học tự gõ giữ nguyên); rê chuột thấy tên đầy đủ, trình đọc màn hình đọc tên đầy đủ. Bỏ viền tròn, dùng chữ nghiêng màu nhạt (`src/styles.css`). Thẻ lật để loại từ cùng dòng với phiên âm (`src/screens/Study.tsx`). Không đổi dữ liệu, database, file mẫu.
- Kiểm tra: trên bản tách riêng khỏi phần chọn giọng đọc đang làm dở, `npm test` 23 file, 363 test pass; `tsc --noEmit` không lỗi. Xem trên trình duyệt với dữ liệu giả ở 375px: thẻ lật (hai mặt), gõ từ, danh sách thẻ (nền tối), bài đọc `time-1` (nền sáng); không tràn ngang, không lỗi console.
- Chưa kiểm: trình đọc màn hình thật, điện thoại thật, Safari.

## 2026-12-25: Đưa loại từ viết tắt lên mạng

- Làm: commit `04de7d6` trên nhánh `ban-dau` (chưa push); build từ đúng commit này trong worktree tạm (không kèm phần chọn giọng đọc đang làm dở), rồi `npx wrangler pages deploy dist --project-name newvocab --branch main`. Không đổi database.
- Kết quả: tải lên 16 file (1.056 file đã có sẵn), bản triển khai `https://7f8d75d1.newvocab.pages.dev`.
- Kiểm trên `newvocab.pages.dev` (Chrome đang đăng nhập): bài `time-1` chạm 6 từ, bộ "Giao tiếp cơ bản" 50 thẻ đều hiện dạng viết tắt; không có lỗi console.
- Chưa kiểm: điện thoại thật, Safari.

## 2026-12-25: Chọn giọng đọc dễ nghe hơn

- Lý do: chủ dự án thấy giọng đọc khó nghe. Trên máy đó Chrome mặc định "Microsoft David", và web chỉ đặt ngôn ngữ nên giọng này đọc.
- Làm: `src/speech.ts` ưu tiên lần lượt giọng Natural tiếng Anh-Mỹ, "Google US English", "Samantha"; không có thì để trình duyệt chọn như cũ. Phát âm mẫu (MP3) không đổi. Thêm 4 test vào `tests/Study.test.tsx` (3 ca fail trước khi sửa).
- Kết quả: `npm test` 23 file, 366 test pass (gồm cả các thay đổi đang làm dở khác trong thư mục); `npm run build` không lỗi.
- Chưa kiểm: nghe thật trên web, Edge, iPhone, Safari. Chưa commit, chưa đưa lên `newvocab.pages.dev`.

## 2026-12-25: Tra giọng AI miễn phí (chưa làm thử)

- Lý do: chủ dự án muốn giọng đọc hay hơn hẳn, không chỉ đổi giọng trình duyệt.
- Tìm được: Kokoro-82M, giấy phép Apache 2.0, chạy được trên CPU; bản ONNX đầy đủ 326 MB, bản 8 bit 92,4 MB; dùng được qua `kokoro-js` 1.2.1 ([trang mô hình](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX)).
- Máy có sẵn: Node 24.18.0, ffmpeg, Ryzen 7 8845HS, 31 GB RAM.
- Chưa làm: chưa cài, chưa tải, chưa tạo hay nghe file nào.

## 2026-12-25: Tạo bản nghe thử giọng Kokoro

- Làm: cài `kokoro-js` 1.2.1 vào thư mục tạm ngoài dự án (411 MB `node_modules`), tải mô hình `onnx-community/Kokoro-82M-v1.0-ONNX` bản fp32 (`model.onnx`, 311 MiB); ba file giọng đi kèm gói npm.
- Cấu hình: giọng `af_heart`, `af_bella`, `am_michael`; chạy CPU (Ryzen 7 8845HS); cắt khoảng lặng hai đầu, `loudnorm I=-18 TP=-1.5`, MP3 24 kHz mono 64 kb/s. Đoạn dài đọc từng câu, nghỉ giữa câu.
- Nội dung thử: 4 từ (weather, comfortable, vegetable, schedule), 1 câu, đoạn bài `basic-1`. File ở `preview/giong-ai/`, trang so sánh `preview/nghe-thu-giong.html` (chưa đưa vào git).
- Kết quả đo: mỗi giọng tạo 44–48 giây âm thanh trong khoảng 12–13 giây (lần chạy đầu trước khi cắt lặng cũng tương tự). Từ đơn sau khi cắt dài 0,5–0,85 giây (bản ghi người thật 0,56–0,78 giây).
- Chưa kiểm: chưa ai nghe để đánh giá chất lượng và phát âm; chưa rà từ có hai cách đọc; chưa thay gì trong web.

## 2026-12-25: Giọng AI Heart cho câu và bài đọc của bộ mẫu

- Lý do: chủ dự án nghe thử và chọn Kokoro `af_heart`. Thiết kế và kế hoạch: `docs/superpowers/specs/2026-12-25-giong-doc-heart-design.md`, `docs/superpowers/plans/2026-12-25-giong-doc-heart.md`.
- Làm: `npm run narration` (`scripts/make-narration.ts`) tạo bản đọc sẵn vào `public/narration/`; web phát file cho câu bộ mẫu và bài đọc, bộ riêng vẫn dùng giọng trình duyệt. Từng từ giữ bản ghi người thật. Bài đọc và câu nghe được cả khi máy không có giọng tiếng Anh. Không tách câu sau "Mr.". Thêm devDependency `kokoro-js` 1.2.1.
- Cấu hình: `onnx-community/Kokoro-82M-v1.0-ONNX` fp32, CPU Ryzen 7 8845HS; cắt lặng hai đầu, `loudnorm I=-18 TP=-1.5`, MP3 24 kHz mono 64 kb/s, nghỉ 0,25 giây giữa các câu.
- Kết quả: 1.078 file, 33 MB. Tốc độ đọc giữa 18,7 chữ/giây, khoảng 13,9–23,9; không file nào dưới 1 KB.
- Phát âm: rà phiên âm máy của 79 câu có từ một mặt chữ hai cách đọc (và 12 câu lượt hai); 22 câu đọc sai (*use*, *close*, *live*, *read* quá khứ, *tear*), đã sửa bằng `scripts/pronunciations.ts` và tạo lại.
- Kiểm: `npm test` 23 file, 374 test pass; build không lỗi; `npm audit --omit=dev` 0 lỗ hổng (các gói chỉ dùng lúc tạo giọng có cảnh báo mức cao: `sharp`, `tar`). Bản build trên máy trả đúng `audio/mpeg` và giải mã được.
- Chưa kiểm: chưa ai nghe toàn bộ; chỉ rà các từ trong danh sách nên có thể còn từ đọc sai; chưa nghe trên web sau đăng nhập, Edge, iPhone, Safari. Chưa commit, chưa đưa lên `newvocab.pages.dev`.

## 2026-12-25: Đưa giọng Heart lên mạng

- Làm: `npm run build`, rồi `npx wrangler pages deploy dist --project-name newvocab --branch main`. Đưa từ thư mục chưa commit (chỉ có các thay đổi của phần giọng đọc). Không đổi database.
- Kết quả: tải lên 1.084 file (1.066 đã có sẵn), bản triển khai `https://d247c393.newvocab.pages.dev`; `npm test` 23 file, 374 test pass; build không lỗi.
- Kiểm trên `newvocab.pages.dev`: tải cả 1.078 file bản đọc sẵn, đúng loại `audio/*` và đúng cỡ; bài `basic-1` (Chrome đang đăng nhập) bấm "Nghe cả bài" phát được, tắt tiếng khi thử, không có lỗi.
- Chưa kiểm: "Nghe câu" trên trang thật (không học thử để khỏi đổi tiến độ), iPhone, Safari, Edge; chưa ai nghe hết các file.

## 2026-12-25: Thêm phần Tra từ Anh–Việt và Việt–Anh

- Yêu cầu: tra được cả hai chiều, chính xác, có phát âm. Thiết kế: `docs/superpowers/specs/2026-12-25-tra-tu-design.md`.
- Làm: trang `/lookup` (gợi ý khi gõ, gõ không dấu, dạng biến đổi, sai chính tả, nhầm chiều), trang `/dict-credits`, thêm mục trên thanh điều hướng, cập nhật trang Quyền riêng tư. Không thêm thư viện, không đổi database.
- Dữ liệu gốc: `VietAnh.zip` của OVDP (6.902.435 byte, bộ Hồ Ngọc Đức bản đóng gói 2008) và Wiktionary tiếng Anh, phần tiếng Việt, từ kaikki.org (83.424.329 byte, bản trích 2026-10-30). Không dùng `AnhViet.zip` bản 2009 vì phần chuyên ngành có mục sai.
- Kết quả `npm run dict`: Anh → Việt 123.504 mục từ, 274 mảnh, 19,5 MB; Việt → Anh 51.619 mục từ, 141 mảnh, 9,3 MB.
- Cấu hình: nhánh `tra-tu` (worktree `D:\web_vocab-tra-tu`), nền là commit `75fad64`.
- Kiểm tra: 25 file, 392 test pass (chạy thành hai phần); `npm run build` không lỗi. Test chạy trên dữ liệu thật: cả 1.050 từ của bộ mẫu đều tra được và có nghĩa; mọi đường dẫn "xem" đều tới nơi.
- Xem trên trình duyệt với phiên đăng nhập giả: 320px, 375px (nền tối), 1280px (nền sáng): không tràn ngang, không lỗi console. Bản ghi "run" trên Wikimedia phát được.
- Chưa kiểm: giọng tiếng Việt nghe có đúng không, điện thoại thật, Safari, trình đọc màn hình. Nghĩa lấy nguyên từ nguồn, **chưa có người duyệt**. Chưa đưa lên `newvocab.pages.dev`.

## 2026-12-25: Đưa phần Tra từ lên mạng

- Làm: gộp `ban-dau` (`5b4af23`, giọng Heart) vào `tra-tu`, xử lý xung đột ở `src/speech.ts` và tài liệu, rồi chuyển `ban-dau` tới `58c7bbf` (chưa push). `npm run build`, rồi `npx wrangler pages deploy dist --project-name newvocab --branch main`. Không đổi database.
- Khi ghép `src/speech.ts`: giọng Mỹ ưu tiên chỉ dùng cho `en-US`, để không đọc tiếng Việt hay Anh–Anh; thêm 1 test cho việc này.
- Kết quả: tải lên 427 file (2.143 đã có sẵn), bản triển khai `https://0e141daa.newvocab.pages.dev`; 25 file, 404 test pass (chạy thành hai phần); build không lỗi.
- Kiểm trên `newvocab.pages.dev`: 418 file trong `/dict` giống bản trên máy (3 file lệch ở lần tải song song đầu, tải lại hai lần đều khớp). Chrome đang đăng nhập: tra "achieve", "dep", "đẹp", "beautiful" đúng, không có lỗi console; bấm nghe thì giọng tiếng Việt chạy hết và bản ghi "beautiful" phát được (tắt tiếng khi thử).
- Chưa kiểm: chưa nghe bằng tai giọng tiếng Việt, điện thoại thật, Safari, trình đọc màn hình.

## 2026-12-25: Đưa mã chuyển đổi từ điển lên web

- Lý do: repo để riêng tư nên link mã nguồn ở trang Nguồn từ điển không mở được với người khác, trong khi bộ Hồ Ngọc Đức theo giấy phép GPL.
- Làm: trang `/dict-credits` cho tải `build-dict.ts` và `dict.ts`. Vite kèm thẳng hai file này mỗi lần build, không có bản chép tay. Đưa lên bằng `npx wrangler pages deploy dist --project-name newvocab --branch main`.
- Kết quả: tải lên 4 file (2.568 đã có sẵn), bản triển khai `https://822888ec.newvocab.pages.dev`; 25 file, 404 test pass; build không lỗi. Hai file trên `newvocab.pages.dev` giống hệt mã trong dự án.

## 2026-12-25: Ẩn dòng nguồn trong phần Tra từ

- Yêu cầu: ẩn dòng "Người đọc: …" và "Nghĩa: bộ Hồ Ngọc Đức".
- Làm: gom vào mục "Nguồn" đóng sẵn ở cuối mục từ. Không xóa hẳn vì giấy phép CC BY-SA buộc ghi tên người đọc. Bỏ câu "No machine-readable author provided…" của Commons, chỉ giữ tên. Commit trên `ban-dau`, đưa lên bằng `npx wrangler pages deploy dist --project-name newvocab --branch main`.
- Kết quả: tải lên 5 file (2.567 đã có sẵn), bản triển khai `https://c92dbeea.newvocab.pages.dev`; 25 file, 404 test pass; build không lỗi.
- Kiểm trên `newvocab.pages.dev` (Chrome đang đăng nhập): từ "teacher", mục Nguồn đóng sẵn, mở ra đủ nghĩa và người đọc, không có lỗi console.
- Chưa kiểm: điện thoại thật, Safari.
