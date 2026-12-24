# Thiết kế: Giao diện mới

- Ngày: 2026-12-24
- Trạng thái: **đã duyệt** (2026-12-24)
- Bổ sung cho [bản thiết kế đầu](2026-12-23-web-tu-vung-design.md). Chỗ nào khác nhau thì theo file này.

## Mục đích

Người dùng thấy web quá đơn giản và muốn web "xịn" hơn, tham khảo forumflashstudy.com. Mục tiêu là mở web lên thì muốn học.

**Giữ nguyên:** lịch ôn, database, đăng nhập, chi phí 0đ. **Không làm:** ngữ pháp, chấm IELTS, công cụ khác của trang tham khảo. Không chép tranh, logo hay nội dung của họ.

## Các phương án

| Phương án | Đánh đổi |
|---|---|
| **1. Viết lại CSS, sửa các màn hình hiện có (chọn)** | Không thêm thư viện, giữ được mọi hành vi đã có test |
| 2. Thư viện giao diện (Tailwind, shadcn) | Viết lại nhiều hơn, dễ ra vẻ mặc định |
| 3. Chỉ đổi màu và font | Nhanh, nhưng web vẫn trống |

## Phong cách

- Mực tím trên giấy ô ly. Khối lớn màu tím đậm; vàng nghệ cho chuỗi ngày và điểm nhấn; xanh lá cho cây.
- Tiêu đề và nút: Baloo 2. Chữ thường: Nunito. Phiên âm: chữ của máy, vì hai font trên thiếu ký hiệu IPA. Font đặt cùng web, không gọi Google lúc chạy.
- Có sáng và tối theo máy. Tương phản chữ tối thiểu 4,5:1. Tắt chuyển động khi máy bật giảm chuyển động.

## Màn hình

- **Khung:** rộng tối đa 68rem; trang nhiều chữ và buổi học hẹp hơn. Điện thoại có thanh điều hướng dưới màn hình.
- **Giới thiệu:** khối tím, bên cạnh là chồng thẻ bấm lật thử được.
- **Trang chính:** khối "hôm nay" có hai nút học và cây; chuỗi ngày kèm lịch tuần; độ thuộc 5 màu; bộ đang học dạng lưới bìa màu.
- **Bộ từ:** lưới bìa màu. Màu bìa suy từ mã bộ, nên giống nhau ở mọi màn hình.
- **Buổi học:** thẻ lớn lật 3D, thanh tiến trình, bốn mức nhớ có màu riêng, màn hình xong có hoa giấy.

## Cây

Cộng mức độ thuộc của mọi thẻ đã học (thẻ mức 3 góp 3). Các mốc: 0 hạt giống, 1 nảy mầm, 50 ra lá, 100 tỏa tán, 175 ra hoa, 250 kết trái. 250 là 50 thẻ đều đạt mức 5, tức thuộc bền cả bộ mẫu. Cộng dồn chứ không lấy trung bình, để thêm thẻ mới không làm cây nhỏ lại. Thẻ bị quên thì mức giảm và cây có thể nhỏ lại.

## Lịch tuần

Đọc `daily_stats` từ thứ Hai của tuần này, đã có quyền chỉ đọc dữ liệu của mình. Không cần migration.

## Đợt hai

- Trạng thái: **đã duyệt** (2026-12-24), sau khi xem thêm trang lộ trình, chủ đề và học liệu của forumflashstudy.com.
- **Trang bộ từ:** số thẻ đã học trên tổng số, thanh chia theo độ thuộc; tìm theo từ hoặc nghĩa (không cần gõ dấu); lọc theo độ thuộc; mỗi thẻ có độ thuộc và nút nghe. Thẻ không khớp chỉ bị ẩn chứ không gỡ khỏi trang, để không mất chữ đang sửa.
- **Danh sách bộ từ:** hiện số thẻ.
- **Trang giới thiệu:** thêm cách web hẹn ôn lại, 6 mốc của cây, khối mời bắt đầu. Các khoảng thời gian trong ví dụ là số thật của lịch ôn, có test giữ cho khớp.
- **Học xong:** số lượt ôn theo mức nhớ và cây hiện tại. Không tải được cây thì bỏ qua, vì buổi học đã lưu xong.
- **Tài khoản:** nền Sáng, Tối hoặc Theo máy, lưu trên từng thiết bị.
- **Phương án dữ liệu:** đọc kèm `card_progress` khi tải thẻ (chọn, một lần gọi, quyền chỉ đọc của mình đã có) thay vì thêm hàm SQL (phải thêm migration).
- **Không làm:** khóa bài bắt học tuần tự, học liệu, thi vượt cấp. Nghe viết và trắc nghiệm để bàn riêng.
