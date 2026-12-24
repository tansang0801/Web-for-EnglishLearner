# Kế hoạch: Luyện thêm và trang chính mới

**Thiết kế:** mục "Đợt ba" trong `docs/superpowers/specs/2026-12-24-giao-dien-moi-design.md`. Làm trực tiếp trong một phiên, test trước cho logic.

**Ràng buộc:** không thêm thư viện, không migration, không gọi `saveReview` khi luyện thêm. `ts-fsrs` chỉ được tải ở buổi học.

1. **Lịch 7 ngày** (`src/session.ts`, `src/store.ts`): `homeSummary` trả thêm `upcoming: Date[]` (thẻ của bộ đang học, đến hạn sau lúc này và trước hết ngày thứ 7). `forecast(due, upcoming, now)` trả 7 số; `nextReview(upcoming)` trả `{ at, count }`. Chuyển `formatInterval` sang `session.ts` để trang chính không kéo theo `ts-fsrs`.
2. **Trang chính** (`Home.tsx`, `Scene.tsx`): khung cảnh, biểu đồ 7 ngày, lượt ôn tiếp theo, nút Luyện thêm.
3. **Luyện thêm** (`src/practice.ts`, `src/screens/Practice.tsx`): `pickCards(cards, count)`, `makeQuiz(cards)`; đường dẫn `/practice`, `/decks/:id/match`, `/decks/:id/quiz`.
4. **Trang bộ từ và bìa** (`DeckDetail.tsx`, `Decks.tsx`), **phím tắt** (`Study.tsx`).
5. Test, build, xem trên trình duyệt, ghi nhật ký.

**Dễ sai, phải có test:** hai thẻ trùng nghĩa hoặc trùng từ (không được thành hai đáp án đúng); bộ dưới 4 thẻ; thẻ đến hạn qua nửa đêm theo giờ máy; phím 1–4 khi chưa lật hoặc đang lưu; Space khi nút đang có tiêu điểm (không lật hai lần).
