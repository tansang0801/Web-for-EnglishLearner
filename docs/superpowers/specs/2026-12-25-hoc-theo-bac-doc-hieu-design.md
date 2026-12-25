# Thiết kế: Loại từ, Học theo bậc và Đọc hiểu

- Ngày: 2026-12-25
- Trạng thái: **đã duyệt** (2026-12-25)
- Bổ sung cho [thiết kế bản đầu](2026-12-23-web-tu-vung-design.md), thay dòng "không làm trắc nghiệm, điền từ vào câu" ở đó. Thuật ngữ: [GLOSSARY.md](../../../GLOSSARY.md).

## Mục đích

**[Bạn]** Bộ từ có loại từ; thêm bài nghe, chọn từ phù hợp, đọc hiểu; học có ngữ cảnh để tăng đọc hiểu, "thấm nhuần" chứ không chỉ thuộc nghĩa.

Không làm: AI chạy lúc học (phải miễn phí), file ghi âm cho câu hay đoạn văn, bảng xếp hạng, người học tự tạo bài đọc.

## Cách đã cân nhắc

| Cách | Được | Mất |
|---|---|---|
| **Bài khó dần theo độ thuộc, tính vào lịch ôn (chọn)** | Người học nào cũng gặp đủ dạng bài, đúng lúc | Đụng vào buổi học |
| Để hết bài mới vào Luyện thêm | Ít việc, không đụng lịch ôn | Dễ bị bỏ qua |

## Loại từ và câu luyện

- Thẻ thêm **loại từ** (`word_class`, tối đa 30 ký tự, được trống) và **câu luyện** (`cloze_example`, chỉ bộ mẫu).
- Bộ mẫu: mọi thẻ có cả hai. Câu luyện khác câu ví dụ, chứa đúng nguyên dạng của từ, và không đặt "a/an" ngay trước từ (lộ đáp án).
- Bộ riêng: ô "Loại từ" khi thêm, sửa; dán danh sách nhận thêm cột thứ 5.
- Loại từ hiện ở thẻ lật, gõ từ, danh sách thẻ, câu trả lời của bài chọn.

## Học theo bậc

Cách học thứ ba trong buổi học, là nút chính ở trang chính. Lật thẻ và Gõ từ giữ nguyên.

| Độ thuộc | Bài | Khi không làm được thì |
|---|---|---|
| Thẻ mới | Lật thẻ | |
| 1 | Nghe từ, chọn nghĩa | Không có giọng: chọn từ theo nghĩa |
| 2 | Nghe từ, chọn từ | Không có giọng: chọn từ theo nghĩa |
| 3 | Chọn từ điền vào câu | Câu không chứa đúng từ: gõ từ |
| 4, 5 | Nghe câu, gõ từ còn thiếu | Không có giọng: đọc câu rồi gõ; không có câu chứa từ: gõ từ |

- Bài chọn có 4 đáp án, lấy từ thẻ cùng bộ, ưu tiên cùng loại từ. Không đủ 3 đáp án nhiễu khác từ và khác nghĩa thì gõ từ.
- Câu dùng câu luyện; thẻ không có thì dùng câu ví dụ.
- Câu đọc bằng giọng của trình duyệt. Từ của bộ mẫu vẫn dùng file phát âm.
- **Mức nhớ:** sai hoặc "Không nhớ" là Quên. Gõ đúng là Nhớ. Chọn đúng là Khó (có thể đoán trúng 1/4), **trừ** khi Khó chỉ hẹn lại trong 20 phút (thẻ còn đang học lần đầu) thì tính Nhớ. Không có ngoại lệ này thì thẻ kẹt mãi: đo ngày 2026-12-25 với `ts-fsrs`, Khó liên tiếp ở trạng thái đang học không bao giờ thoát. Với quy tắc này, sau lần Nhớ đầu, chọn đúng liên tục hẹn 2, 8, 19, 36, 57 ngày.

## Đọc hiểu

- **Bài đọc** 80–130 từ, dùng khoảng 8 từ của một bộ mẫu, 4 câu hỏi: ý chính, chi tiết, suy luận, nghĩa của từ trong ngữ cảnh. Câu hỏi và đáp án bằng tiếng Anh.
- 2 bài mỗi bộ mẫu, tổng 22 bài.
- Thêm 2026-12-25: bài theo **chủ đề** (`src/topics.json`), dùng từ chưa có thẻ, mang sẵn loại từ và nghĩa. Đầu tiên: Time (40 từ, 4 bài), Work (20 từ, 2 bài).
- Từ trong bài được đánh dấu, chạm vào xem loại từ và nghĩa. Có nút nghe cả bài; chọn "Nghe trước" thì giấu chữ để làm nghe hiểu.
- Trả lời xong 4 câu mới chấm, hiện câu đúng và giải thích ngắn tiếng Việt.
- Không đổi tiến độ (giống Luyện thêm).
- Bài đọc là file trong dự án, build cùng web, không vào database. Mở từ trang "Đọc hiểu" và trang bộ mẫu.

## Lỗi và khả năng tiếp cận

- Không tải được đáp án nhiễu: báo lỗi và thử lại như khi tải buổi học.
- Mọi bài dùng được bằng bàn phím; kết quả đọc bằng `role="status"`.

## Việc bạn phải làm khi đưa lên mạng (đúng thứ tự)

1. `npx supabase db push --remote` (thêm cột; web cũ vẫn chạy).
2. `npm run load-samples`.
3. Build và đăng web. Đăng web trước bước 1 thì trang bộ từ bị lỗi.
