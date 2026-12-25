# Giọng Heart cho câu và bài đọc: kế hoạch

**Spec:** `docs/superpowers/specs/2026-12-25-giong-doc-heart-design.md`. Làm tuần tự trong một phiên, chưa commit, chưa đưa lên mạng.

**Ràng buộc:** miễn phí; `kokoro-js` 1.2.1; giọng `af_heart`, fp32; không đổi database; tên theo `GLOSSARY.md` (bản đọc sẵn = `narration`).

**Cần để ý:** (1) iPhone chỉ cho phát ngay trong lần bấm, nên mã băm phải tính đồng bộ; (2) câu đã sửa không được phát bản cũ; (3) thiếu file trả trang HTML mã 200, phải lùi về giọng trình duyệt; (4) câu bộ riêng không được gọi tới `/narration`; (5) qua thẻ khác thì tiếng phải dừng.

- [ ] **1. Phát bản đọc sẵn.** `src/narration.ts`: `narrationPath(text: string): string`, `clozeSentence(card): string` (dùng lại trong `ladder.ts`). `speech.ts`: `Spoken` thêm `narrated?: boolean`. `Study.tsx`, `Reading.tsx` truyền `narrated`. Test trước trong `tests/Study.test.tsx`, `tests/Reading.test.tsx`.
- [ ] **2. Lệnh tạo.** `narrationTexts(root)` trong `scripts/samples.ts`; `scripts/make-narration.ts` (`npm run narration`): chỉ tạo file còn thiếu, ghi qua file tạm, xóa file thừa. Test trước trong `tests/samples.test.ts`: mỗi chữ có file trên 1 KB, không file thừa.
- [ ] **3. Tạo toàn bộ, rà từ hai cách đọc** (in phiên âm máy của các câu có từ đó, đối chiếu loại từ).
- [ ] **4. Kiểm và ghi:** `npm test`, `npm run build`, phát thử trên trình duyệt; `AudioCredits.tsx`, `README.md`, `GLOSSARY.md`, `docs/nhat-ky.md`.
