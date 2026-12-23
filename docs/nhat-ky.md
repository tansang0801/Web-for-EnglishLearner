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
