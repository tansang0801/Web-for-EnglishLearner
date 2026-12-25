# Kế hoạch: Loại từ, Học theo bậc và Đọc hiểu

**Spec:** `docs/superpowers/specs/2026-12-25-hoc-theo-bac-doc-hieu-design.md`. Làm trong một phiên, test trước cho logic.

**Ràng buộc:** không thêm thư viện; dữ liệu cũ không mất; chưa đăng web, chưa đụng database thật; commit khi người dùng yêu cầu.

## Việc 1: Cột mới
- `supabase/migrations/20261225000000_word_class.sql`: `cards.word_class`, `cards.cloze_example`; grant `word_class` cho `authenticated`; `session_cards` trả thêm hai trường; hàm `choices(p_ids uuid[]) returns json` (mỗi id tối đa 8 `{word, meaning}` cùng bộ, cùng loại từ xếp trước, security invoker).
- `tests/db.ts` chạy cả hai migration. Test trong `tests/functions.test.ts`, `tests/access.test.ts`: `choices` không trả thẻ người khác; người học không ghi được `cloze_example`.
- `importList.ts`: `NewCard.word_class`, cột thứ 5. `samples.ts`: hai cột mới. `store.ts`: chọn, cắt khoảng trắng, `choices()`.

## Việc 2: Học theo bậc
- `src/ladder.ts`: `exercise(card, options, canListen)`, `blank(sentence, word): string[] | null`, `choiceRating(progress, correct, now): Rating`. Test `tests/ladder.test.ts` viết trước, gồm ca thẻ đang học chọn đúng ra `good`.
- `Study.tsx`: `mode: 'ladder'`, component bài chọn và bài nghe câu; `speech.ts` đọc được cả câu; `App.tsx` thêm `/study/ladder`; `Home.tsx` đặt làm nút chính.
- Hiện loại từ ở thẻ lật, gõ từ, `DeckDetail` (thêm ô nhập).

## Việc 3: Dữ liệu
- Thêm `word_class`, `cloze_example` cho 11 file `samples/*.tsv`. `tests/samples.test.ts`: đủ cả hai, loại từ thuộc danh sách cố định, câu luyện khác ví dụ, chứa nguyên từ, không có "a/an" ngay trước.

## Việc 4: Đọc hiểu
- `src/reading.json`: `{ id, deckId, title, text, questions: { q, options[4], why }[] }`, đáp án đúng đứng đầu. Trong `text`, từ cần học đánh dấu `[dạng trong bài|từ của thẻ]`.
- `tests/reading.test.ts`: 22 bài, 2 mỗi bộ, 80–130 từ, từ đánh dấu có trong bộ, 4 câu, đáp án không trùng.
- `src/screens/Reading.tsx`: danh sách `/reading` và bài `/reading/:id`; liên kết ở thanh điều hướng và trang bộ mẫu.

## Việc 5: Kiểm và ghi lại
`npm test`, `npm run build`, xem trên trình duyệt với dữ liệu giả ở màn rộng và 375px; cập nhật GLOSSARY, README (thứ tự cập nhật), `docs/nhat-ky.md`.

## Dễ sai, phải có test
Thẻ đang học lần đầu bị kẹt; câu chứa từ hai lần (che cả hai); từ có dấu gạch hoặc khoảng trắng; bộ riêng dưới 4 thẻ; bộ riêng không có câu ví dụ.
