# Nhật ký

## 2026-12-23: Task 1, khung dự án

- Làm: tạo `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `.env.example`, `src/main.tsx`; cài gói theo kế hoạch.
- Kiểm tra: `npm run build`, `npm test`.
- Kết quả: `npm run build` ra `dist/index.html` (0.32 kB), không lỗi, không cảnh báo; `npm test` thoát 0 ("No test files found", do chưa có test).

## 2026-12-23: Task 2, chấm gõ từ và nhập danh sách

- Làm: thêm `src/answer.ts` (`checkAnswer`, `hint`), `src/importList.ts` (`normalizeWord`, `cardError`, `parseList`, `LIMITS`) và test tương ứng; viết test trước, thấy fail rồi mới viết code.
- Kiểm tra: `npx vitest run tests/answer.test.ts tests/importList.test.ts`, `npm test`, `npm run build`.
- Kết quả: trước khi có code, 2 file test fail vì thiếu module; sau đó 2 file, 7 test đều pass; build ra `dist/` không lỗi, không cảnh báo.
